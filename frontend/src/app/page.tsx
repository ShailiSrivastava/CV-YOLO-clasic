"use client";
import { useState, useEffect, useCallback } from "react";
import VideoFeed from "@/components/VideoFeed";
import TelemetryPanel from "@/components/TelemetryPanel";
import DetectionLog from "@/components/DetectionLog";
import SystemStatus from "@/components/SystemStatus";
import LiveChart from "@/components/LiveChart";
import SettingsPanel from "@/components/SettingsPanel";
import RecorderPanel from "@/components/RecorderPanel";
import HistoryPanel from "@/components/HistoryPanel";
import AlertsPanel from "@/components/AlertsPanel";
import { API_BASE, STREAM_URL } from "@/lib/backend";

const POLL_MS  = 1200;

type Tab = "telemetry" | "settings" | "capture" | "history" | "alerts";

interface StatusResp {
  uptime_seconds: number;
  camera: { actual_fps: number; is_running: boolean; resolution: string };
  engine: { model: string; inference_ms: number; num_detections: number; confidence_threshold: number; classes_available: number };
  system: { platform: string; python_version: string; cpu_usage_percent: number; memory_used_gb: number; memory_total_gb: number };
  recording: { active: boolean; elapsed: number; frames: number };
}
interface DetResp { count: number; inference_ms: number; detections: unknown[] }

export default function DashboardPage() {
  const [isOnline, setIsOnline]       = useState(false);
  const [status,   setStatus]         = useState<StatusResp | null>(null);
  const [dets,     setDets]           = useState<DetResp | null>(null);
  const [activeTab, setActiveTab]     = useState<Tab>("telemetry");
  const [fullscreen, setFullscreen]   = useState(false);
  const [theme, setTheme]             = useState<"dark"|"light">("dark");

  const poll = useCallback(async () => {
    try {
      const [sr, dr] = await Promise.all([
        fetch(`${API_BASE}/status`,     { signal: AbortSignal.timeout(3000) }),
        fetch(`${API_BASE}/detections`, { signal: AbortSignal.timeout(3000) }),
      ]);
      if (sr.ok) { const d: StatusResp = await sr.json(); setStatus(d); setIsOnline(true); }
      else setIsOnline(false);
      if (dr.ok) setDets(await dr.json());
    } catch { setIsOnline(false); }
  }, []);

  useEffect(() => {
    const startupId = setTimeout(() => {
      void poll();
    }, 0);
    const intervalId = setInterval(() => {
      void poll();
    }, POLL_MS);
    return () => {
      clearTimeout(startupId);
      clearInterval(intervalId);
    };
  }, [poll]);

  // Theme
  useEffect(() => {
    document.documentElement.style.setProperty("--bg-primary",   theme === "dark" ? "#050810" : "#f0f4f8");
    document.documentElement.style.setProperty("--bg-secondary", theme === "dark" ? "#0a0e1a" : "#e2e8f0");
    document.documentElement.style.setProperty("--bg-panel",     theme === "dark" ? "rgba(8,13,24,0.88)" : "rgba(255,255,255,0.85)");
    document.documentElement.style.setProperty("--text-primary",   theme === "dark" ? "#e2e8f0" : "#0f172a");
    document.documentElement.style.setProperty("--text-secondary", theme === "dark" ? "#64748b" : "#475569");
    document.documentElement.style.setProperty("--border-subtle",  theme === "dark" ? "rgba(100,116,139,0.12)" : "rgba(0,0,0,0.08)");
  }, [theme]);

  const sidebarTabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: "telemetry", label: "Metrics",   icon: <IconChart /> },
    { id: "settings",  label: "Settings",  icon: <IconSettings /> },
    { id: "capture",   label: "Capture",   icon: <IconCamera /> },
    { id: "history",   label: "History",   icon: <IconHistory /> },
    { id: "alerts",    label: "Events",    icon: <IconBell /> },
  ];

  return (
    <main style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>

      {/* ── Header ─────────────────────────────────────────────── */}
      <header className="animate-fade-in" style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "12px 24px", borderBottom: "1px solid var(--border-subtle)",
        background: "rgba(5,8,16,0.92)", backdropFilter: "blur(16px)",
        position: "sticky", top: 0, zIndex: 50,
      }}>
        {/* Logo */}
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{
            width: 36, height: 36, borderRadius: 9,
            background: "linear-gradient(135deg, rgba(0,212,255,0.15), rgba(99,102,241,0.15))",
            border: "1px solid rgba(0,212,255,0.2)", display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="3" stroke="url(#g1)" strokeWidth="2"/>
              <path d="M12 2v3M12 19v3M4.22 4.22l2.12 2.12M17.66 17.66l2.12 2.12M2 12h3M19 12h3M4.22 19.78l2.12-2.12M17.66 6.34l2.12-2.12" stroke="url(#g1)" strokeWidth="1.5" strokeLinecap="round"/>
              <defs><linearGradient id="g1" x1="0" y1="0" x2="24" y2="24"><stop offset="0%" stopColor="var(--accent-cyan)"/><stop offset="100%" stopColor="var(--accent-indigo)"/></linearGradient></defs>
            </svg>
          </div>
          <div>
            <h1 className="logo-text" style={{ fontSize: 14, letterSpacing: "0.08em" }}>CV+YOLO CLASIC</h1>
            <p style={{ fontFamily: "var(--font-mono)", fontSize: 8.5, color: "var(--text-muted)", letterSpacing: "0.18em", textTransform: "uppercase", marginTop: 1 }}>
              Intelligent Vision System
            </p>
          </div>
        </div>

        {/* Centre — quick chips */}
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {isOnline && status && (
            <>
              <Chip label="FPS" value={`${status.camera.actual_fps}`} />
              <Chip label="Objects" value={`${status.engine.num_detections}`} />
              <Chip label="Model" value={status.engine.model.replace(".pt","")} />
              {status.recording.active && (
                <span style={{ fontFamily: "var(--font-mono)", fontSize: 9, color: "var(--accent-red)", letterSpacing: "0.1em",
                  padding: "3px 8px", borderRadius: 5, background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)" }}>
                  ● REC
                </span>
              )}
            </>
          )}
        </div>

        {/* Right controls */}
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {/* Theme toggle */}
          <button onClick={() => setTheme(t => t === "dark" ? "light" : "dark")} style={iconBtn}>
            {theme === "dark" ? "☀️" : "🌙"}
          </button>
          {/* Fullscreen */}
          <button onClick={() => setFullscreen(f => !f)} style={iconBtn}>
            {fullscreen ? <IconCompress /> : <IconExpand />}
          </button>
          {/* Status badge */}
          <div className={`status-badge ${isOnline ? "online" : "offline"}`}>
            <span className="pulse" />
            {isOnline ? "ONLINE" : "OFFLINE"}
          </div>
        </div>
      </header>

      {/* ── Body ─────────────────────────────────────────────────── */}
      <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>

        {/* Left: Video + Charts */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 14, padding: "16px 0 16px 20px", overflow: "auto" }}>

          {/* Video feed */}
          <div className="animate-fade-in animate-delay-1" style={{ position: "relative" }}>
            <VideoFeed streamUrl={STREAM_URL} isConnected={isOnline} fullscreen={fullscreen} onToggleFullscreen={() => setFullscreen(f => !f)} />
          </div>

          {/* Info bar */}
          <div className="hud-panel" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 16px" }}>
            <div style={{ display: "flex", gap: 20 }}>
              <InfoChip label="Model" value={status?.engine?.model ?? "yolo11s.pt"} />
              <InfoChip label="Conf"  value={`${((status?.engine?.confidence_threshold ?? 0.45)*100).toFixed(0)}%`} />
              <InfoChip label="Classes" value={`${status?.engine?.classes_available ?? 80}`} />
              <InfoChip label="Res" value={status?.camera?.resolution ?? "1280×720"} />
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <div style={{ width: 6, height: 6, borderRadius: "50%", background: isOnline ? "var(--accent-green)" : "var(--accent-red)", boxShadow: isOnline ? "0 0 8px rgba(16,255,192,0.4)" : "none" }} />
              <span className="mono-label" style={{ fontSize: 9 }}>{isOnline ? "Stream Active" : "Stream Inactive"}</span>
            </div>
          </div>

          {/* Live charts row */}
          <div className="animate-fade-in animate-delay-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
            {[
              { label: "FPS",       color: "var(--accent-cyan)",   unit: "",   max: 60,  value: status?.camera?.actual_fps ?? 0 },
              { label: "Inference", color: "var(--accent-purple)", unit: "ms", max: 500, value: status?.engine?.inference_ms ?? 0 },
              { label: "CPU",       color: "var(--accent-amber)",  unit: "%",  max: 100, value: status?.system?.cpu_usage_percent ?? 0 },
            ].map(c => (
              <div key={c.label} className="hud-panel" style={{ padding: 12 }}>
                <LiveChart label={c.label} color={c.color} unit={c.unit} maxValue={c.max} value={c.value} isOnline={isOnline} />
              </div>
            ))}
          </div>
        </div>

        {/* Right: Tabbed Sidebar */}
        <div style={{ width: 360, display: "flex", flexDirection: "column", padding: "16px 20px 16px 14px", gap: 12 }}>

          {/* Tab bar */}
          <div className="hud-panel" style={{ display: "flex", padding: "4px 4px" }}>
            {sidebarTabs.map(t => (
              <button key={t.id} onClick={() => setActiveTab(t.id)} style={{
                flex: 1, padding: "7px 4px", border: "none", borderRadius: 8, cursor: "pointer",
                background: activeTab === t.id ? "rgba(0,212,255,0.1)" : "transparent",
                display: "flex", flexDirection: "column", alignItems: "center", gap: 3,
                transition: "all 0.2s",
              }}>
                <span style={{ color: activeTab === t.id ? "var(--accent-cyan)" : "var(--text-muted)" }}>{t.icon}</span>
                <span style={{ fontFamily: "var(--font-mono)", fontSize: 8, letterSpacing: "0.1em", textTransform: "uppercase",
                  color: activeTab === t.id ? "var(--accent-cyan)" : "var(--text-muted)" }}>{t.label}</span>
              </button>
            ))}
          </div>

          {/* Tab content — scrollable */}
          <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 12 }}>
            {activeTab === "telemetry" && (
              <>
                <TelemetryPanel isOnline={isOnline} data={{
                  fps: status?.camera?.actual_fps ?? 0,
                  inferenceMs: status?.engine?.inference_ms ?? 0,
                  objectCount: status?.engine?.num_detections ?? 0,
                  cpuUsage: status?.system?.cpu_usage_percent ?? 0,
                  memoryUsed: status?.system?.memory_used_gb ?? 0,
                  memoryTotal: status?.system?.memory_total_gb ?? 0,
                  uptime: status?.uptime_seconds ?? 0,
                }} />
                <DetectionLog isOnline={isOnline}
                  detections={(dets?.detections ?? []) as Parameters<typeof DetectionLog>[0]["detections"]}
                  totalCount={dets?.count ?? 0}
                  inferenceMs={dets?.inference_ms ?? 0} />
                <SystemStatus isBackendOnline={isOnline}
                  isCameraActive={status?.camera?.is_running ?? false}
                  modelName={status?.engine?.model ?? "—"}
                  classesAvailable={status?.engine?.classes_available ?? 0}
                  platform={status?.system?.platform ?? "—"}
                  pythonVersion={status?.system?.python_version ?? "—"} />
              </>
            )}
            {activeTab === "settings" && <SettingsPanel apiBase={API_BASE} isOnline={isOnline} onSettingsChange={poll} />}
            {activeTab === "capture"  && <RecorderPanel apiBase={API_BASE} isOnline={isOnline} />}
            {activeTab === "history"  && <HistoryPanel  apiBase={API_BASE} isOnline={isOnline} />}
            {activeTab === "alerts"   && <AlertsPanel   apiBase={API_BASE} isOnline={isOnline} />}
          </div>
        </div>
      </div>
    </main>
  );
}

/* ── Small helpers ─────────────────────────────────────────────────────── */
function Chip({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
      <span style={{ fontFamily: "var(--font-mono)", fontSize: 8.5, color: "var(--text-muted)", letterSpacing: "0.12em", textTransform: "uppercase" }}>{label}</span>
      <span style={{ fontFamily: "var(--font-mono)", fontSize: 11, fontWeight: 700, color: "var(--text-secondary)" }}>{value}</span>
    </div>
  );
}

function InfoChip({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: "flex", gap: 5 }}>
      <span className="mono-label-dim">{label}</span>
      <span style={{ fontFamily: "var(--font-mono)", fontSize: 10.5, fontWeight: 600, color: "var(--text-secondary)", letterSpacing: "0.04em" }}>{value}</span>
    </div>
  );
}

const iconBtn: React.CSSProperties = {
  width: 32, height: 32, borderRadius: 8, border: "1px solid var(--border-subtle)",
  background: "rgba(255,255,255,0.03)", cursor: "pointer", display: "flex",
  alignItems: "center", justifyContent: "center", fontSize: 14, transition: "all 0.2s",
};

function IconChart()    { return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>; }
function IconSettings() { return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>; }
function IconCamera()   { return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>; }
function IconHistory()  { return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><polyline points="12 8 12 12 14 14"/><path d="M3.05 11a9 9 0 1 1 .5 4m-.5 5v-5h5"/></svg>; }
function IconBell()     { return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>; }
function IconExpand()   { return <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>; }
function IconCompress() { return <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="10" y1="14" x2="3" y2="21"/><line x1="21" y1="3" x2="14" y2="10"/></svg>; }
