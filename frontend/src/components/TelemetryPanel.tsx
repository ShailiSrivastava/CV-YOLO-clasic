"use client";

interface TelemetryData {
  fps: number;
  inferenceMs: number;
  objectCount: number;
  cpuUsage: number;
  memoryUsed: number;
  memoryTotal: number;
  uptime: number;
}

interface TelemetryPanelProps {
  data: TelemetryData;
  isOnline: boolean;
}

export default function TelemetryPanel({ data, isOnline }: TelemetryPanelProps) {
  const memPercent = data.memoryTotal > 0
    ? Math.round((data.memoryUsed / data.memoryTotal) * 100)
    : 0;

  const formatUptime = (seconds: number): string => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  return (
    <div className="hud-panel animate-fade-in animate-delay-2">
      <div className="panel-header">
        <span className="dot" />
        Telemetry
      </div>

      <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 14 }}>
        {/* Stats grid */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <StatCard
            label="FPS"
            value={isOnline ? `${data.fps}` : "—"}
            unit={isOnline ? "fps" : ""}
            dimmed={!isOnline}
          />
          <StatCard
            label="Inference"
            value={isOnline ? `${data.inferenceMs}` : "—"}
            unit={isOnline ? "ms" : ""}
            dimmed={!isOnline}
          />
          <StatCard
            label="Objects"
            value={isOnline ? `${data.objectCount}` : "—"}
            dimmed={!isOnline}
          />
          <StatCard
            label="Uptime"
            value={isOnline ? formatUptime(data.uptime) : "—"}
            small
            dimmed={!isOnline}
          />
        </div>

        {/* Divider */}
        <div style={{ height: 1, background: "var(--border-subtle)" }} />

        {/* Resource gauges */}
        <ResourceGauge
          label="CPU"
          value={isOnline ? data.cpuUsage : 0}
          maxValue={100}
          unit={isOnline ? `${data.cpuUsage}%` : "Inactive"}
          color={!isOnline ? "dim" : data.cpuUsage > 80 ? "red" : data.cpuUsage > 50 ? "amber" : "cyan"}
        />

        <ResourceGauge
          label="Memory"
          value={isOnline ? memPercent : 0}
          maxValue={100}
          unit={isOnline ? `${data.memoryUsed} / ${data.memoryTotal} GB` : "Inactive"}
          color={!isOnline ? "dim" : memPercent > 85 ? "red" : memPercent > 60 ? "amber" : "cyan"}
        />
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  unit,
  small,
  dimmed,
}: {
  label: string;
  value: string;
  unit?: string;
  small?: boolean;
  dimmed?: boolean;
}) {
  return (
    <div
      style={{
        padding: "12px 14px",
        borderRadius: "var(--radius-sm)",
        background: "rgba(255, 255, 255, 0.015)",
        border: "1px solid var(--border-subtle)",
        opacity: dimmed ? 0.45 : 1,
        transition: "opacity 0.4s ease",
      }}
    >
      <div style={{ display: "flex", alignItems: "baseline", gap: 4 }}>
        <span
          className={small ? "" : "stat-value"}
          style={
            small
              ? {
                  fontFamily: "var(--font-mono)",
                  fontSize: 17,
                  fontWeight: 600,
                  color: "var(--accent-cyan)",
                }
              : { fontSize: 22 }
          }
        >
          {value}
        </span>
        {unit && (
          <span
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: 9,
              color: "var(--text-secondary)",
              letterSpacing: "0.1em",
            }}
          >
            {unit}
          </span>
        )}
      </div>
      <div className="stat-label">{label}</div>
    </div>
  );
}

function ResourceGauge({
  label,
  value,
  maxValue,
  unit,
  color,
}: {
  label: string;
  value: number;
  maxValue: number;
  unit: string;
  color: "cyan" | "amber" | "red" | "dim";
}) {
  const percent = Math.min(100, Math.round((value / maxValue) * 100));

  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 7,
        }}
      >
        <span className="mono-label">{label}</span>
        <span
          style={{
            fontFamily: "var(--font-mono)",
            fontSize: 10,
            fontWeight: 600,
            color:
              color === "dim"
                ? "var(--text-muted)"
                : color === "red"
                ? "var(--accent-red)"
                : color === "amber"
                ? "var(--accent-amber)"
                : "var(--accent-cyan)",
          }}
        >
          {unit}
        </span>
      </div>
      <div className="progress-track">
        {color !== "dim" && (
          <div
            className={`progress-fill ${color}`}
            style={{ width: `${percent}%` }}
          />
        )}
      </div>
    </div>
  );
}
