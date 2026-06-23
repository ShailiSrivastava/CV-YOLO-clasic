"""
AGIES — YOLO Detection Engine
"""

import time, logging
import numpy as np
import cv2
from ultralytics import YOLO

logger = logging.getLogger(__name__)


class YOLOEngine:
    def __init__(self, model_name="yolo11s.pt", conf=0.45, iou=0.5, max_det=50):
        self.model_name = model_name
        self.conf = conf
        self.iou = iou
        self.max_det = max_det
        self.model = None
        self.class_names = {}
        self.inference_time_ms = 0.0
        self.last_detections = []
        self._lock = __import__("threading").Lock()
        self._load_model(model_name)

    def _load_model(self, name: str):
        logger.info("Loading YOLO model: %s", name)
        self.model = YOLO(name)
        self.class_names = self.model.names
        self.model_name = name
        logger.info("Model ready — %d classes", len(self.class_names))

    def load_model(self, name: str):
        """Hot-swap model at runtime (thread-safe)."""
        with self._lock:
            self._load_model(name)

    def detect(self, frame: np.ndarray) -> list[dict]:
        t0 = time.perf_counter()
        with self._lock:
            results = self.model.predict(
                source=frame, conf=self.conf, iou=self.iou,
                max_det=self.max_det, verbose=False)
        self.inference_time_ms = round((time.perf_counter() - t0) * 1000, 1)

        detections = []
        if results and results[0].boxes is not None:
            for i, box in enumerate(results[0].boxes):
                cls_id = int(box.cls[0])
                detections.append({
                    "id": i,
                    "class_name": self.class_names.get(cls_id, f"cls_{cls_id}"),
                    "class_id": cls_id,
                    "confidence": round(float(box.conf[0]), 3),
                    "bbox": [int(c) for c in box.xyxy[0].tolist()],
                })
        self.last_detections = detections
        return detections

    def annotate_frame(self, frame: np.ndarray, detections: list[dict],
                       show_grid=True, show_crosshair=True, show_hud=True) -> np.ndarray:
        out = frame.copy()
        h, w = out.shape[:2]

        # Grid overlay
        if show_grid:
            gc = (35, 38, 45)
            for gx in range(0, w, 80):
                cv2.line(out, (gx, 0), (gx, h), gc, 1)
            for gy in range(0, h, 80):
                cv2.line(out, (0, gy), (w, gy), gc, 1)

        for det in detections:
            x1, y1, x2, y2 = det["bbox"]
            conf = det["confidence"]

            # Confidence-based color
            if conf >= 0.8:
                color = (0, 255, 180)
            elif conf >= 0.6:
                color = (0, 210, 100)
            elif conf >= 0.45:
                color = (0, 165, 255)
            else:
                color = (0, 70, 255)

            # Corner brackets
            bl = min(28, (x2 - x1) // 4, (y2 - y1) // 4)
            tk = 2
            pts = [
                ((x1, y1), (x1+bl, y1), (x1, y1+bl)),
                ((x2, y1), (x2-bl, y1), (x2, y1+bl)),
                ((x1, y2), (x1+bl, y2), (x1, y2-bl)),
                ((x2, y2), (x2-bl, y2), (x2, y2-bl)),
            ]
            for corner, p1, p2 in pts:
                cv2.line(out, corner, p1, color, tk)
                cv2.line(out, corner, p2, color, tk)

            # Transparent fill
            ov = out.copy()
            cv2.rectangle(ov, (x1, y1), (x2, y2), color, -1)
            cv2.addWeighted(ov, 0.07, out, 0.93, 0, out)

            # Label
            label = f"{det['class_name']} {conf:.0%}"
            font, fs = cv2.FONT_HERSHEY_SIMPLEX, 0.48
            (tw, th), _ = cv2.getTextSize(label, font, fs, 1)
            cv2.rectangle(out, (x1, y1 - th - 10), (x1 + tw + 8, y1), color, -1)
            cv2.putText(out, label, (x1+4, y1-5), font, fs, (0,0,0), 1, cv2.LINE_AA)

        # Crosshair
        if show_crosshair:
            cx, cy = w // 2, h // 2
            cc = (0, 190, 200)
            cv2.line(out, (cx-20, cy), (cx-8, cy), cc, 1)
            cv2.line(out, (cx+8,  cy), (cx+20, cy), cc, 1)
            cv2.line(out, (cx, cy-20), (cx, cy-8), cc, 1)
            cv2.line(out, (cx, cy+8),  (cx, cy+20), cc, 1)
            cv2.circle(out, (cx, cy), 4, cc, 1)

        # HUD text
        if show_hud:
            ic = (0, 190, 200)
            cv2.putText(out, "AGIES", (14, 28), cv2.FONT_HERSHEY_SIMPLEX,
                        0.58, ic, 1, cv2.LINE_AA)
            cv2.putText(out, f"INFER: {self.inference_time_ms:.0f}ms", (14, 50),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.42, ic, 1, cv2.LINE_AA)
            cv2.putText(out, f"TARGETS: {len(detections)}", (14, 68),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.42, ic, 1, cv2.LINE_AA)

        return out

    def get_stats(self) -> dict:
        return {
            "model": self.model_name,
            "inference_ms": self.inference_time_ms,
            "num_detections": len(self.last_detections),
            "confidence_threshold": self.conf,
            "iou_threshold": self.iou,
            "classes_available": len(self.class_names),
        }
