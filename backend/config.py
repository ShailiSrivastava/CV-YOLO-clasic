"""
AGIES — Configuration Settings
"""

import os


class Config:
    """Base configuration."""

    # Flask
    DEBUG = os.getenv("FLASK_DEBUG", "True").lower() == "true"
    HOST = os.getenv("FLASK_HOST", "0.0.0.0")
    PORT = int(os.getenv("FLASK_PORT", 5000))

    # CORS
    CORS_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",")

    # Camera
    CAMERA_INDEX = int(os.getenv("CAMERA_INDEX", 0))
    CAMERA_WIDTH = int(os.getenv("CAMERA_WIDTH", 1280))
    CAMERA_HEIGHT = int(os.getenv("CAMERA_HEIGHT", 720))
    CAMERA_FPS = int(os.getenv("CAMERA_FPS", 30))

    # YOLO Model
    MODEL_NAME = os.getenv("YOLO_MODEL", "yolo11s.pt")
    CONFIDENCE_THRESHOLD = float(os.getenv("YOLO_CONF", 0.45))
    IOU_THRESHOLD = float(os.getenv("YOLO_IOU", 0.5))
    MAX_DETECTIONS = int(os.getenv("YOLO_MAX_DET", 50))

    # Streaming
    JPEG_QUALITY = int(os.getenv("JPEG_QUALITY", 80))
    STREAM_DELAY = float(os.getenv("STREAM_DELAY", 0.01))
