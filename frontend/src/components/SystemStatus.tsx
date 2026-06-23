"use client";

interface SystemStatusProps {
  isBackendOnline: boolean;
  isCameraActive: boolean;
  modelName: string;
  classesAvailable: number;
  platform: string;
  pythonVersion: string;
}

export default function SystemStatus({
  isBackendOnline,
  isCameraActive,
  modelName,
  classesAvailable,
  platform: osPlatform,
  pythonVersion,
}: SystemStatusProps) {
  const systems = [
    {
      name: "Backend Server",
      status: isBackendOnline,
      detail: isBackendOnline ? "Flask 3.1 • Port 5000" : "Not running",
      icon: (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
          <rect x="3" y="4" width="18" height="5" rx="1.5" />
          <rect x="3" y="15" width="18" height="5" rx="1.5" />
          <circle cx="7" cy="6.5" r="1" fill="currentColor" />
          <circle cx="7" cy="17.5" r="1" fill="currentColor" />
        </svg>
      ),
    },
    {
      name: "Camera",
      status: isCameraActive,
      detail: isCameraActive ? "1280×720 @ 30fps" : "Disconnected",
      icon: (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
          <path d="M23 7l-7 5 7 5V7z" />
          <rect x="1" y="5" width="15" height="14" rx="2" />
        </svg>
      ),
    },
    {
      name: "AI Engine",
      status: isBackendOnline,
      detail: isBackendOnline ? `${modelName} • ${classesAvailable} classes` : "Idle",
      icon: (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
          <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
          <circle cx="12" cy="12" r="4" />
        </svg>
      ),
    },
    {
      name: "Runtime",
      status: isBackendOnline,
      detail: isBackendOnline ? `${osPlatform} • Py ${pythonVersion}` : "—",
      icon: (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
          <polyline points="4 17 10 11 4 5" />
          <line x1="12" y1="19" x2="20" y2="19" />
        </svg>
      ),
    },
  ];

  return (
    <div className="hud-panel animate-fade-in animate-delay-4">
      <div className="panel-header">
        <span
          className="dot"
          style={{
            background: "var(--accent-purple)",
            boxShadow: "0 0 10px var(--accent-purple)",
          }}
        />
        Systems
      </div>

      <div style={{ padding: 12, display: "flex", flexDirection: "column", gap: 6 }}>
        {systems.map((sys) => (
          <div
            key={sys.name}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              padding: "10px 12px",
              borderRadius: "var(--radius-sm)",
              background: "rgba(255, 255, 255, 0.012)",
              border: "1px solid var(--border-subtle)",
              transition: "all 0.25s ease",
            }}
          >
            <span
              style={{
                color: sys.status ? "var(--accent-cyan)" : "var(--text-muted)",
                opacity: sys.status ? 1 : 0.5,
                transition: "all 0.3s ease",
              }}
            >
              {sys.icon}
            </span>

            <div style={{ flex: 1, minWidth: 0 }}>
              <div
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: 10.5,
                  fontWeight: 600,
                  color: sys.status ? "var(--text-primary)" : "var(--text-secondary)",
                  letterSpacing: "0.04em",
                }}
              >
                {sys.name}
              </div>
              <div
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: 9,
                  color: sys.status ? "var(--text-secondary)" : "var(--text-muted)",
                  letterSpacing: "0.04em",
                  marginTop: 2,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {sys.detail}
              </div>
            </div>

            {/* Minimal status dot instead of bulky badge */}
            <div
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                background: sys.status ? "var(--accent-green)" : "var(--accent-red)",
                boxShadow: sys.status
                  ? "0 0 8px rgba(16, 255, 192, 0.4)"
                  : "0 0 6px rgba(239, 68, 68, 0.3)",
                flexShrink: 0,
                transition: "all 0.3s ease",
              }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
