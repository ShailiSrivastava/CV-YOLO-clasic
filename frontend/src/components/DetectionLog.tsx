"use client";

interface Detection {
  id: number;
  label: string;
  confidence: number;
  bbox: { x1: number; y1: number; x2: number; y2: number };
  timestamp: string;
}

interface DetectionLogProps {
  detections: Detection[];
  totalCount: number;
  inferenceMs: number;
  isOnline: boolean;
}

export default function DetectionLog({ detections, totalCount, inferenceMs, isOnline }: DetectionLogProps) {
  const getConfidenceColor = (conf: number): string => {
    if (conf >= 0.8) return "var(--accent-green)";
    if (conf >= 0.6) return "var(--accent-cyan)";
    if (conf >= 0.45) return "var(--accent-amber)";
    return "var(--accent-red)";
  };

  return (
    <div className="hud-panel animate-fade-in animate-delay-3" style={{ display: "flex", flexDirection: "column" }}>
      <div className="panel-header">
        <span
          className="dot"
          style={{
            background: isOnline ? "var(--accent-green)" : "var(--text-muted)",
            boxShadow: isOnline ? "0 0 10px var(--accent-green)" : "none",
          }}
        />
        Detections
        {isOnline && (
          <span style={{ marginLeft: "auto", fontFamily: "var(--font-mono)", fontSize: 9, color: "var(--text-secondary)" }}>
            {totalCount} target{totalCount !== 1 ? "s" : ""} • {inferenceMs}ms
          </span>
        )}
      </div>

      <div
        style={{
          padding: 14,
          flex: 1,
          overflowY: "auto",
          display: "flex",
          flexDirection: "column",
          gap: 6,
          maxHeight: 280,
        }}
      >
        {!isOnline ? (
          <EmptyState
            icon={
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="1.5" strokeLinecap="round">
                <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            }
            text="Waiting for backend"
            subtext="Detection feed inactive"
          />
        ) : detections.length === 0 ? (
          <EmptyState
            icon={
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="1.5" strokeLinecap="round">
                <circle cx="11" cy="11" r="8" />
                <path d="M21 21l-4.35-4.35" />
              </svg>
            }
            text="No targets detected"
            subtext="Scanning environment"
          />
        ) : (
          detections.map((det, idx) => (
            <div key={`${det.id}-${idx}`} className="detection-entry">
              <div
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  background: getConfidenceColor(det.confidence),
                  boxShadow: `0 0 6px ${getConfidenceColor(det.confidence)}`,
                  flexShrink: 0,
                }}
              />

              <span
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: 11.5,
                  fontWeight: 600,
                  color: "var(--text-primary)",
                  flex: 1,
                  textTransform: "capitalize",
                }}
              >
                {det.label}
              </span>

              <span
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: 10,
                  fontWeight: 600,
                  color: getConfidenceColor(det.confidence),
                  padding: "3px 10px",
                  borderRadius: 6,
                  background: `color-mix(in srgb, ${getConfidenceColor(det.confidence)} 8%, transparent)`,
                  letterSpacing: "0.04em",
                }}
              >
                {(det.confidence * 100).toFixed(0)}%
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function EmptyState({ icon, text, subtext }: { icon: React.ReactNode; text: string; subtext: string }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "28px 0",
        gap: 10,
      }}
    >
      {icon}
      <div style={{ textAlign: "center" }}>
        <p className="mono-label" style={{ color: "var(--text-muted)", fontSize: 10 }}>{text}</p>
        <p style={{ fontFamily: "var(--font-sans)", fontSize: 11, color: "var(--text-dim)", marginTop: 4 }}>{subtext}</p>
      </div>
    </div>
  );
}
