


"""
CV+YOLO clasic — Flask Application (Feature-Complete)
Endpoints:
  GET  /                          Health check
  GET  /video_feed                MJPEG stream
  GET  /api/status                Full system status
  GET  /api/detections            Current detections
  GET  /api/history               Detection history (SQLite)
  GET  /api/history/stats         Detection stats/summary
  POST /api/settings              Update conf, iou, model, classes
  GET  /api/settings              Get current settings
  POST /api/screenshot            Capture and save a frame
  GET  /api/screenshots           List saved screenshots
  GET  /api/screenshots/<name>    Serve a screenshot
  POST /api/recording/start       Start video recording
  POST /api/recording/stop        Stop video recording
  GET  /api/recording/status      Recording status
  GET  /api/models                List available YOLO models
  GET  /api/classes               List all COCO classes
  GET  /api/events                SSE stream for alerts/events
"""

import sys, os, time, logging, threading, json, sqlite3, base64
from datetime import datetime
from pathlib import Path

import cv2
from flask import Flask, Response, jsonify, request, send_from_directory
from flask_cors import CORS

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import Config
from src.detection import YOLOEngine
from src.camera import CameraCapture

# ── Logging ──────────────────────────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s │ %(levelname)-7s │ %(name)s │ %(message)s",
    datefmt="%H:%M:%S",
)
logger = logging.getLogger("cv-yolo-clasic")

# ── Flask App ─────────────────────────────────────────────────────────────────
app = Flask(__name__)
CORS(app, origins=Config.CORS_ORIGINS)

# ── Directories ───────────────────────────────────────────────────────────────
SCREENSHOTS_DIR = Path("data/screenshots")
RECORDINGS_DIR  = Path("data/recordings")
DB_PATH         = Path("data/detections.db")
for d in [SCREENSHOTS_DIR, RECORDINGS_DIR, DB_PATH.parent]:
    d.mkdir(parents=True, exist_ok=True)

# ── State ─────────────────────────────────────────────────────────────────────
camera = CameraCapture(
    camera_index=Config.CAMERA_INDEX,
    width=Config.CAMERA_WIDTH,
    height=Config.CAMERA_HEIGHT,
    fps=Config.CAMERA_FPS,
)
engine = YOLOEngine(
    model_name=Config.MODEL_NAME,
    conf=Config.CONFIDENCE_THRESHOLD,
    iou=Config.IOU_THRESHOLD,
    max_det=Config.MAX_DETECTIONS,
)
START_TIME = time.time()

# Settings (mutable at runtime)
settings = {
    "model": Config.MODEL_NAME,
    "confidence": Config.CONFIDENCE_THRESHOLD,
    "iou": Config.IOU_THRESHOLD,
    "max_det": Config.MAX_DETECTIONS,
    "enabled_classes": None,   # None = all classes; list of ints = filter
    "show_grid": True,
    "show_crosshair": True,
    "show_hud_text": True,
}

# Recording state
recording_state = {
    "active": False,
    "writer": None,
    "path": None,
    "start_time": None,
    "frame_count": 0,
    "lock": threading.Lock(),
}

# Shared processed frame state
processed_state = {
    "jpeg": None,
    "annotated_frame": None,
    "frame_id": 0,
    "running": False,
    "thread": None,
    "lock": threading.Lock(),
}

# SSE event queue
_sse_clients: list = []
_sse_lock = threading.Lock()

# Available YOLO models (that can be downloaded on-demand)
AVAILABLE_MODELS = [
    "yolo11n.pt", "yolo11s.pt", "yolo11m.pt", "yolo11l.pt", "yolo11x.pt",
    "yolov8n.pt", "yolov8s.pt", "yolov8m.pt",
]

# ── Database ──────────────────────────────────────────────────────────────────
def init_db():
    conn = sqlite3.connect(str(DB_PATH))
    conn.execute("""
        CREATE TABLE IF NOT EXISTS detections (
            id        INTEGER PRIMARY KEY AUTOINCREMENT,
            ts        TEXT    NOT NULL,
            class_name TEXT   NOT NULL,
            confidence REAL   NOT NULL,
            x1 INTEGER, y1 INTEGER, x2 INTEGER, y2 INTEGER,
            model     TEXT
        )
    """)
    conn.commit()
    conn.close()

def save_detections_to_db(detections: list):
    if not detections:
        return
    ts = datetime.utcnow().isoformat()
    rows = [
        (ts, d["class_name"], d["confidence"],
         d["bbox"][0], d["bbox"][1], d["bbox"][2], d["bbox"][3],
         settings["model"])
        for d in detections
    ]
    try:
        conn = sqlite3.connect(str(DB_PATH))
        conn.executemany(
            "INSERT INTO detections(ts,class_name,confidence,x1,y1,x2,y2,model) VALUES(?,?,?,?,?,?,?,?)",
            rows
        )
        conn.commit()
        conn.close()
    except Exception as e:
        logger.error("DB write error: %s", e)

# ── SSE helpers ───────────────────────────────────────────────────────────────
def push_event(event_type: str, data: dict):
    msg = f"event: {event_type}\ndata: {json.dumps(data)}\n\n"
    with _sse_lock:
        for q in list(_sse_clients):
            try:
                q.append(msg)
            except Exception:
                pass

# ── Recording helpers ─────────────────────────────────────────────────────────
def _stop_recording_internal():
    with recording_state["lock"]:
        if recording_state["writer"]:
            recording_state["writer"].release()
            recording_state["writer"] = None
        recording_state["active"] = False
        path = recording_state["path"]
        recording_state["path"] = None
        recording_state["start_time"] = None
        recording_state["frame_count"] = 0
    if path:
        logger.info("Recording saved: %s", path)
        push_event("recording_stopped", {"path": str(path)})

# ── Frame generator ───────────────────────────────────────────────────────────
_db_save_interval = 2.0   # save detections to DB every 2 seconds
_last_db_save = 0.0
_prev_classes: set = set()

def _processing_loop():
    global _last_db_save, _prev_classes
    logger.info("Starting shared frame processor")
    while processed_state["running"]:
        frame = camera.read()
        if frame is None:
            time.sleep(0.05)
            continue

        # Apply class filter
        enabled = settings["enabled_classes"]
        detections = engine.detect(frame)
        if enabled is not None:
            detections = [d for d in detections if d["class_id"] in enabled]
            engine.last_detections = detections

        # Periodic DB save
        now = time.time()
        if now - _last_db_save >= _db_save_interval:
            threading.Thread(target=save_detections_to_db, args=(detections,), daemon=True).start()
            _last_db_save = now

        # SSE: alert on new class appearing
        cur_classes = {d["class_name"] for d in detections}
        new_classes  = cur_classes - _prev_classes
        for cls in new_classes:
            push_event("new_class", {"class": cls, "ts": datetime.utcnow().isoformat()})
        _prev_classes = cur_classes

        # Annotate
        annotated = engine.annotate_frame(frame, detections,
                                          show_grid=settings["show_grid"],
                                          show_crosshair=settings["show_crosshair"],
                                          show_hud=settings["show_hud_text"])

        # Write to recorder if active
        with recording_state["lock"]:
            if recording_state["active"] and recording_state["writer"]:
                try:
                    recording_state["writer"].write(annotated)
                    recording_state["frame_count"] += 1
                except Exception:
                    pass

        # Encode MJPEG
        params = [cv2.IMWRITE_JPEG_QUALITY, Config.JPEG_QUALITY]
        ret, buf = cv2.imencode(".jpg", annotated, params)
        if not ret:
            continue
        with processed_state["lock"]:
            processed_state["annotated_frame"] = annotated
            processed_state["jpeg"] = buf.tobytes()
            processed_state["frame_id"] += 1
        time.sleep(Config.STREAM_DELAY)
    logger.info("Shared frame processor stopped")


def start_processing():
    if processed_state["running"]:
        return
    processed_state["running"] = True
    processed_state["thread"] = threading.Thread(target=_processing_loop, daemon=True)
    processed_state["thread"].start()


def stop_processing():
    processed_state["running"] = False
    thread = processed_state["thread"]
    if thread is not None:
        thread.join(timeout=2.0)
    processed_state["thread"] = None


def generate_frames():
    last_frame_id = -1
    while True:
        with processed_state["lock"]:
            frame_id = processed_state["frame_id"]
            jpeg = processed_state["jpeg"]
        if jpeg is None:
            time.sleep(0.05)
            continue
        if frame_id == last_frame_id:
            time.sleep(0.01)
            continue
        last_frame_id = frame_id
        yield (b"--frame\r\nContent-Type: image/jpeg\r\n\r\n" + jpeg + b"\r\n")

# ── Routes ────────────────────────────────────────────────────────────────────

@app.route("/")
def index():
    return jsonify({
        "service": "CV+YOLO clasic",
        "status": "operational",
        "uptime_seconds": round(time.time() - START_TIME),
        "camera_active": camera.is_running,
        "version": "2.0",
    })

@app.route("/video_feed")
def video_feed():
    return Response(generate_frames(),
                    mimetype="multipart/x-mixed-replace; boundary=frame")

@app.route("/api/status")
def api_status():
    try:
        from src.utils import get_system_info
        sys_info = get_system_info()
    except Exception:
        sys_info = {}
    return jsonify({
        "service": "CV+YOLO clasic",
        "status": "operational",
        "uptime_seconds": round(time.time() - START_TIME),
        "camera": camera.get_info(),
        "engine": engine.get_stats(),
        "system": sys_info,
        "recording": {
            "active": recording_state["active"],
            "elapsed": (round(time.time() - recording_state["start_time"])
                        if recording_state["start_time"] else 0),
            "frames": recording_state["frame_count"],
        },
        "settings": {k: v for k, v in settings.items() if k != "enabled_classes"},
    })

@app.route("/api/detections")
def api_detections():
    from src.utils import format_detections
    enabled = settings["enabled_classes"]
    dets = engine.last_detections
    if enabled is not None:
        dets = [d for d in dets if d["class_id"] in enabled]
    return jsonify({
        "count": len(dets),
        "inference_ms": engine.inference_time_ms,
        "detections": format_detections(dets),
    })

# ── Settings ──────────────────────────────────────────────────────────────────
@app.route("/api/settings", methods=["GET"])
def get_settings():
    return jsonify({**settings,
                    "enabled_classes": settings["enabled_classes"]})

@app.route("/api/settings", methods=["POST"])
def update_settings():
    data = request.get_json(force=True)

    if "confidence" in data:
        val = float(data["confidence"])
        settings["confidence"] = max(0.1, min(0.95, val))
        engine.conf = settings["confidence"]

    if "iou" in data:
        val = float(data["iou"])
        settings["iou"] = max(0.1, min(0.95, val))
        engine.iou = settings["iou"]

    if "max_det" in data:
        settings["max_det"] = int(data["max_det"])
        engine.max_det = settings["max_det"]

    if "enabled_classes" in data:
        ec = data["enabled_classes"]
        settings["enabled_classes"] = [int(c) for c in ec] if ec is not None else None

    if "show_grid" in data:
        settings["show_grid"] = bool(data["show_grid"])
    if "show_crosshair" in data:
        settings["show_crosshair"] = bool(data["show_crosshair"])
    if "show_hud_text" in data:
        settings["show_hud_text"] = bool(data["show_hud_text"])

    if "model" in data and data["model"] in AVAILABLE_MODELS:
        new_model = data["model"]
        if new_model != settings["model"]:
            def _reload():
                try:
                    engine.load_model(new_model)
                    settings["model"] = new_model
                    push_event("model_loaded", {"model": new_model})
                    logger.info("Model switched to %s", new_model)
                except Exception as ex:
                    logger.error("Model switch failed: %s", ex)
                    push_event("model_error", {"error": str(ex)})
            threading.Thread(target=_reload, daemon=True).start()

    push_event("settings_updated", settings)
    return jsonify({"ok": True, "settings": settings})

# ── Models ────────────────────────────────────────────────────────────────────
@app.route("/api/models")
def api_models():
    loaded = [m for m in AVAILABLE_MODELS if Path(m).exists()]
    return jsonify({"models": AVAILABLE_MODELS, "loaded": loaded, "current": settings["model"]})

# ── Classes ───────────────────────────────────────────────────────────────────
@app.route("/api/classes")
def api_classes():
    classes = [{"id": k, "name": v} for k, v in engine.class_names.items()]
    return jsonify({"classes": classes, "enabled": settings["enabled_classes"]})

# ── Screenshot ────────────────────────────────────────────────────────────────
@app.route("/api/screenshot", methods=["POST"])
def api_screenshot():
    with processed_state["lock"]:
        annotated = None if processed_state["annotated_frame"] is None else processed_state["annotated_frame"].copy()
    if annotated is None:
        return jsonify({"error": "No processed frame available"}), 503
    fname = f"screenshot_{datetime.now().strftime('%Y%m%d_%H%M%S')}.jpg"
    fpath = SCREENSHOTS_DIR / fname
    cv2.imwrite(str(fpath), annotated, [cv2.IMWRITE_JPEG_QUALITY, 92])

    # Return base64 preview too
    _, buf = cv2.imencode(".jpg", annotated, [cv2.IMWRITE_JPEG_QUALITY, 75])
    b64 = base64.b64encode(buf).decode()

    push_event("screenshot_taken", {"file": fname})
    return jsonify({"ok": True, "file": fname, "preview": b64})

@app.route("/api/screenshots")
def api_screenshots():
    files = sorted(SCREENSHOTS_DIR.glob("*.jpg"), key=lambda f: f.stat().st_mtime, reverse=True)
    return jsonify([
        {"name": f.name, "size": f.stat().st_size,
         "ts": datetime.fromtimestamp(f.stat().st_mtime).isoformat()}
        for f in files[:50]
    ])

@app.route("/api/screenshots/<path:name>")
def serve_screenshot(name):
    filename = Path(name).name
    if filename != name or not filename.lower().endswith(".jpg"):
        return jsonify({"error": "invalid filename"}), 400
    path = SCREENSHOTS_DIR / filename
    if not path.exists():
        return jsonify({"error": "not found"}), 404
    return send_from_directory(str(SCREENSHOTS_DIR.resolve()), filename, mimetype="image/jpeg")

# ── Recording ─────────────────────────────────────────────────────────────────
@app.route("/api/recording/start", methods=["POST"])
def start_recording():
    with recording_state["lock"]:
        if recording_state["active"]:
            return jsonify({"error": "Already recording"}), 400
        fname = f"rec_{datetime.now().strftime('%Y%m%d_%H%M%S')}.mp4"
        fpath = RECORDINGS_DIR / fname
        w, h = int(camera.width), int(camera.height)
        fourcc = cv2.VideoWriter_fourcc(*"mp4v")
        writer = cv2.VideoWriter(str(fpath), fourcc, 20.0, (w, h))
        recording_state.update({
            "active": True, "writer": writer,
            "path": fpath, "start_time": time.time(),
            "frame_count": 0,
        })
    push_event("recording_started", {"file": fname})
    logger.info("Recording started: %s", fpath)
    return jsonify({"ok": True, "file": fname})

@app.route("/api/recording/stop", methods=["POST"])
def stop_recording():
    if not recording_state["active"]:
        return jsonify({"error": "Not recording"}), 400
    path = recording_state["path"]
    _stop_recording_internal()
    return jsonify({"ok": True, "file": path.name if path else None})

@app.route("/api/recording/status")
def recording_status():
    elapsed = 0
    if recording_state["start_time"]:
        elapsed = round(time.time() - recording_state["start_time"])
    return jsonify({
        "active": recording_state["active"],
        "elapsed_seconds": elapsed,
        "frame_count": recording_state["frame_count"],
        "file": recording_state["path"].name if recording_state["path"] else None,
    })

# ── Detection History ─────────────────────────────────────────────────────────
@app.route("/api/history")
def api_history():
    limit  = min(int(request.args.get("limit", 200)), 1000)
    cls    = request.args.get("class")
    conn   = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    if cls:
        rows = conn.execute(
            "SELECT * FROM detections WHERE class_name=? ORDER BY id DESC LIMIT ?",
            (cls, limit)).fetchall()
    else:
        rows = conn.execute(
            "SELECT * FROM detections ORDER BY id DESC LIMIT ?", (limit,)).fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])

@app.route("/api/history/stats")
def api_history_stats():
    conn = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    counts = conn.execute(
        "SELECT class_name, COUNT(*) as cnt FROM detections GROUP BY class_name ORDER BY cnt DESC"
    ).fetchall()
    total = conn.execute("SELECT COUNT(*) FROM detections").fetchone()[0]
    conn.close()
    return jsonify({
        "total_detections": total,
        "by_class": [{"class": r["class_name"], "count": r["cnt"]} for r in counts],
    })

# ── SSE Events ────────────────────────────────────────────────────────────────
@app.route("/api/events")
def api_events():
    client_queue: list = []
    with _sse_lock:
        _sse_clients.append(client_queue)

    def stream():
        yield "data: {\"type\":\"connected\"}\n\n"
        try:
            while True:
                if client_queue:
                    yield client_queue.pop(0)
                else:
                    yield ": heartbeat\n\n"
                time.sleep(0.5)
        except GeneratorExit:
            with _sse_lock:
                if client_queue in _sse_clients:
                    _sse_clients.remove(client_queue)

    return Response(stream(), mimetype="text/event-stream",
                    headers={"Cache-Control": "no-cache",
                             "X-Accel-Buffering": "no"})

# ── Entry point ───────────────────────────────────────────────────────────────
if __name__ == "__main__":
    init_db()
    logger.info("╔══════════════════════════════════════════╗")
    logger.info("║     CV+YOLO CLASIC — VISION SYSTEM       ║")
    logger.info("╚══════════════════════════════════════════╝")

    if not camera.start():
        logger.error("Camera failed — check connection.")
        sys.exit(1)
    start_processing()

    logger.info("Camera active  — index %d, DirectShow", Config.CAMERA_INDEX)
    logger.info("YOLO engine    — %s", Config.MODEL_NAME)
    logger.info("API server     — http://%s:%d", Config.HOST, Config.PORT)

    try:
        app.run(host=Config.HOST, port=Config.PORT,
                debug=False, threaded=True, use_reloader=False)
    finally:
        stop_processing()
        _stop_recording_internal()
        camera.stop()
        logger.info("Shutdown complete")
