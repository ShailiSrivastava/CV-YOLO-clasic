"use client";
import { useState, useEffect, useCallback } from "react";

interface RecorderProps { apiBase: string; isOnline: boolean }

export default function RecorderPanel({ apiBase, isOnline }: RecorderProps) {
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [frames, setFrames] = useState(0);
  const [screenshots, setScreenshots] = useState<{ name: string; ts: string }[]>([]);
  const [capturing, setCapturing] = useState(false);
  const [lastSnap, setLastSnap] = useState<string | null>(null);

  const f = useCallback(async (path: string, opts?: RequestInit) => {
    try { return await fetch(`${apiBase}${path}`, opts); } catch { return null; }
  }, [apiBase]);

  useEffect(() => {
    if (!isOnline) return;
    const id = setInterval(async () => {
      const r = await f("/recording/status");
      if (r?.ok) { const d = await r.json(); setRecording(d.active); setElapsed(d.elapsed_seconds); setFrames(d.frame_count); }
    }, 1000);
    return () => clearInterval(id);
  }, [isOnline, f]);

  useEffect(() => {
    if (!isOnline) return;
    (async () => {
      const r = await f("/screenshots");
      if (r?.ok) setScreenshots(await r.json());
    })();
  }, [isOnline, f, lastSnap]);

  const toggleRecording = async () => {
    const r = await f(recording ? "/recording/stop" : "/recording/start", { method: "POST" });
    if (r?.ok) setRecording(!recording);
  };

  const takeScreenshot = async () => {
    setCapturing(true);
    const r = await f("/screenshot", { method: "POST" });
    if (r?.ok) { const d = await r.json(); setLastSnap(d.file); }
    setCapturing(false);
  };

  const fmt = (s: number) => `${String(Math.floor(s/60)).padStart(2,"0")}:${String(s%60).padStart(2,"0")}`;

  return (
    <div className="hud-panel">
      <div className="panel-header">
        <span className="dot" style={{ background: "var(--accent-red)", boxShadow: recording ? "0 0 10px var(--accent-red)" : "none" }} />
        Capture
        {recording && <span style={{ marginLeft: "auto", fontFamily: "var(--font-mono)", fontSize: 9, color: "var(--accent-red)" }}>● REC {fmt(elapsed)} • {frames}f</span>}
      </div>
      <div style={{ padding: 14, display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ display: "flex", gap: 8 }}>
          <ActionBtn label={capturing ? "Saving…" : "Screenshot"} color="var(--accent-cyan)" disabled={!isOnline || capturing}
            onClick={takeScreenshot} icon={<circle cx="12" cy="13" r="4"/>} />
          <ActionBtn label={recording ? "Stop REC" : "Record"} color="var(--accent-red)" disabled={!isOnline}
            onClick={toggleRecording} icon={null} recording={recording} />
        </div>
        {screenshots.length > 0 && (
          <div>
            <span className="mono-label" style={{ display: "block", marginBottom: 6 }}>Recent Captures</span>
            <div style={{ display: "flex", flexDirection: "column", gap: 4, maxHeight: 140, overflowY: "auto" }}>
              {screenshots.slice(0, 8).map(s => (
                <a key={s.name} href={`${apiBase}/screenshots/${encodeURIComponent(s.name)}`} target="_blank" rel="noreferrer"
                  style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "5px 8px",
                    borderRadius: 5, border: "1px solid var(--border-subtle)", background: "rgba(255,255,255,0.015)", textDecoration: "none" }}>
                  <span style={{ fontFamily: "var(--font-mono)", fontSize: 9, color: "var(--text-secondary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.name}</span>
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="2" strokeLinecap="round">
                    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>
                  </svg>
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ActionBtn({ label, color, disabled, onClick, recording }: {
  label: string; color: string; disabled: boolean; onClick: () => void; icon?: React.ReactNode; recording?: boolean;
}) {
  return (
    <button onClick={onClick} disabled={disabled} style={{
      flex: 1, padding: "9px 0", borderRadius: 8, border: `1px solid`,
      borderColor: `${color}40`, background: `${color}10`,
      cursor: disabled ? "not-allowed" : "pointer", display: "flex",
      alignItems: "center", justifyContent: "center", gap: 6,
      opacity: disabled ? 0.4 : 1, transition: "all 0.2s",
    }}>
      {recording !== undefined && (
        recording
          ? <div style={{ width: 10, height: 10, borderRadius: 2, background: color }} />
          : <div style={{ width: 10, height: 10, borderRadius: "50%", border: `2px solid ${color}` }} />
      )}
      <span style={{ fontFamily: "var(--font-mono)", fontSize: 10, color, letterSpacing: "0.08em" }}>{label}</span>
    </button>
  );
}
