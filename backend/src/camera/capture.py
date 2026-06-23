"""
AGIES — Camera Capture Pipeline
Thread-safe camera capture using OpenCV.
"""

import threading
import time
import logging
import cv2
import numpy as np

logger = logging.getLogger(__name__)


class CameraCapture:
    """Thread-safe camera capture with buffering."""

    def __init__(self, camera_index: int = 0, width: int = 1280,
                 height: int = 720, fps: int = 30):
        self.camera_index = camera_index
        self.width = width
        self.height = height
        self.fps = fps

        self._cap = None
        self._frame = None
        self._lock = threading.Lock()
        self._running = False
        self._thread = None
        self._frame_count = 0
        self._start_time = 0.0
        self._actual_fps = 0.0

    def start(self) -> bool:
        """Initialize the camera and start the capture thread."""
        logger.info("Opening camera %d at %dx%d @ %dfps",
                    self.camera_index, self.width, self.height, self.fps)

        # Use DirectShow on Windows to target the built-in laptop camera
        # Index 0 = built-in webcam, avoids external USB cameras
        import platform
        if platform.system() == "Windows":
            self._cap = cv2.VideoCapture(self.camera_index, cv2.CAP_DSHOW)
            logger.info("Using DirectShow backend (Windows built-in camera)")
        else:
            self._cap = cv2.VideoCapture(self.camera_index)

        if not self._cap.isOpened():
            logger.error("Failed to open camera %d", self.camera_index)
            return False

        self._cap.set(cv2.CAP_PROP_FRAME_WIDTH, self.width)
        self._cap.set(cv2.CAP_PROP_FRAME_HEIGHT, self.height)
        self._cap.set(cv2.CAP_PROP_FPS, self.fps)

        # Read actual resolution
        actual_w = int(self._cap.get(cv2.CAP_PROP_FRAME_WIDTH))
        actual_h = int(self._cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
        logger.info("Camera opened — actual resolution: %dx%d", actual_w, actual_h)

        self._running = True
        self._start_time = time.time()
        self._frame_count = 0
        self._thread = threading.Thread(target=self._capture_loop, daemon=True)
        self._thread.start()

        return True

    def _capture_loop(self):
        """Continuously reads frames from the camera."""
        while self._running:
            ret, frame = self._cap.read()
            if ret:
                with self._lock:
                    self._frame = frame
                    self._frame_count += 1

                    elapsed = time.time() - self._start_time
                    if elapsed > 0:
                        self._actual_fps = self._frame_count / elapsed

                    # Reset counter periodically to keep FPS calculation recent
                    if self._frame_count > 300:
                        self._start_time = time.time()
                        self._frame_count = 0
            else:
                logger.warning("Camera read failed, retrying...")
                time.sleep(0.1)

    def read(self) -> np.ndarray | None:
        """Get the latest frame (thread-safe)."""
        with self._lock:
            return self._frame.copy() if self._frame is not None else None

    def stop(self):
        """Release the camera and stop the capture thread."""
        self._running = False
        if self._thread is not None:
            self._thread.join(timeout=2.0)
        if self._cap is not None:
            self._cap.release()
        logger.info("Camera released")

    @property
    def is_running(self) -> bool:
        return self._running

    @property
    def actual_fps(self) -> float:
        with self._lock:
            return round(self._actual_fps, 1)

    def get_info(self) -> dict:
        """Return camera information."""
        return {
            "camera_index": self.camera_index,
            "resolution": f"{self.width}x{self.height}",
            "target_fps": self.fps,
            "actual_fps": self.actual_fps,
            "is_running": self.is_running,
        }
