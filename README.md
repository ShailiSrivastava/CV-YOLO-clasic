# CV+YOLO clasic — Augmented Reality Vision System

> Real-time AI-powered object detection with a tactical HUD interface.

![Python](https://img.shields.io/badge/Python-3.14-blue)
![Next.js](https://img.shields.io/badge/Next.js-16.2-black)
![YOLO](https://img.shields.io/badge/YOLO-v11-green)
![Flask](https://img.shields.io/badge/Flask-3.1-red)

## Architecture

```
┌─────────────────────┐      HTTP/MJPEG       ┌──────────────────────┐
│     BACKEND          │ ◄──────────────────► │      FRONTEND         │
│  Flask + YOLO Engine │    REST API + Stream  │  Next.js Tactical HUD │
│  OpenCV Camera       │                      │  React Components     │
└─────────────────────┘                       └──────────────────────┘
```

| Component   | Stack                                    |
| :---------- | :--------------------------------------- |
| **Backend** | Python, Flask, OpenCV, Ultralytics YOLO  |
| **Frontend**| Next.js 16, React, TypeScript, TailwindCSS |
| **AI Model**| YOLOv11s (Ultralytics) — end-to-end NMS-free |

## Getting Started

### 1. Backend

```bash
cd backend
.\venv\Scripts\activate        # Windows
# source venv/bin/activate     # macOS/Linux

pip install -r requirements.txt
python app.py
```

Backend runs at: `http://localhost:5000`

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend runs at: `http://localhost:3000`

## API Endpoints

| Method | Endpoint           | Description                        |
| :----- | :----------------- | :--------------------------------- |
| GET    | `/`                | Health check                       |
| GET    | `/video_feed`      | MJPEG video stream with detections |
| GET    | `/api/status`      | System status and telemetry        |
| GET    | `/api/detections`  | Current detection results          |

## Project Structure

```
cv-yolo-clasic/
├── README.md
├── .gitignore
├── backend/
│   ├── app.py                  # Flask application entry point
│   ├── requirements.txt        # Python dependencies
│   ├── config.py               # Configuration settings
│   ├── .gitignore
│   ├── venv/                   # Python virtual environment
│   └── src/
│       ├── __init__.py
│       ├── detection/
│       │   ├── __init__.py
│       │   └── yolo_engine.py  # YOLO inference engine
│       ├── camera/
│       │   ├── __init__.py
│       │   └── capture.py      # Camera capture pipeline
│       └── utils/
│           ├── __init__.py
│           └── helpers.py      # Shared utilities
└── frontend/
    ├── package.json
    ├── next.config.ts
    ├── tsconfig.json
    ├── tailwind.config.ts
    ├── .gitignore
    ├── public/
    └── src/
        ├── app/
        │   ├── layout.tsx      # Root layout
        │   ├── page.tsx        # Tactical HUD dashboard
        │   └── globals.css     # Global styles
        └── components/
            ├── VideoFeed.tsx
            ├── TelemetryPanel.tsx
            ├── DetectionLog.tsx
            └── SystemStatus.tsx
```

## License

MIT
