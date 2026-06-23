"""
AGIES — Shared Utilities
"""

import platform
import psutil
import time
from datetime import datetime


def format_detections(detections: list[dict]) -> list[dict]:
    """
    Format raw detections for the API response.
    Adds timestamp and sorts by confidence descending.
    """
    timestamp = datetime.utcnow().isoformat() + "Z"

    formatted = []
    for det in sorted(detections, key=lambda d: d["confidence"], reverse=True):
        formatted.append({
            "id": det["id"],
            "label": det["class_name"],
            "confidence": det["confidence"],
            "bbox": {
                "x1": det["bbox"][0],
                "y1": det["bbox"][1],
                "x2": det["bbox"][2],
                "y2": det["bbox"][3],
            },
            "timestamp": timestamp,
        })

    return formatted


def get_system_info() -> dict:
    """Gather system telemetry data."""
    try:
        cpu_percent = psutil.cpu_percent(interval=0)
        memory = psutil.virtual_memory()
        mem_used_gb = round(memory.used / (1024 ** 3), 1)
        mem_total_gb = round(memory.total / (1024 ** 3), 1)
    except Exception:
        cpu_percent = 0
        mem_used_gb = 0
        mem_total_gb = 0

    return {
        "platform": platform.system(),
        "processor": platform.processor() or "Unknown",
        "python_version": platform.python_version(),
        "cpu_usage_percent": cpu_percent,
        "memory_used_gb": mem_used_gb,
        "memory_total_gb": mem_total_gb,
        "uptime_seconds": round(time.time()),
    }
