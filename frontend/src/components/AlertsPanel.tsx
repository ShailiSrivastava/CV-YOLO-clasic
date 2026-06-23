"use client";
import { useState, useEffect, useRef, useCallback } from "react";

interface AlertEvent { type: string; message: string; ts: string; id: number }
interface AlertsPanelProps { apiBase: string; isOnline: boolean }

let _alertId = 0;

export default function AlertsPanel({ apiBase, isOnline }: AlertsPanelProps) {
  const [alerts, setAlerts] = useState<AlertEvent[]>([]);
  const [sound, setSound] = useState(true);
  const esRef = useRef<EventSource | null>(null);
  const audioRef = useRef<AudioContext | null>(null);

  const playBeep = useCallback(() => {
    if (!sound) return;
    try {
      if (!audioRef.current) audioRef.current = new AudioContext();
      const ctx = audioRef.current;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.frequency.value = 880;
      osc.type = "sine";
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
      osc.start(); osc.stop(ctx.currentTime + 0.18);
    } catch { /* audiocontext blocked */ }
  }, [sound]);

  const addAlert = useCallback((type: string, message: string) => {
    const alert: AlertEvent = { type, message, ts: new Date().toLocaleTimeString("en-US", { hour12: false }), id: ++_alertId };
    setAlerts(prev => [alert, ...prev].slice(0, 20));
    playBeep();
  }, [playBeep]);

  useEffect(() => {
    if (!isOnline) { if (esRef.current) { esRef.current.close(); esRef.current = null; } return; }

    const es = new EventSource(`${apiBase}/events`);
    esRef.current = es;

    es.addEventListener("new_class", (e) => {
      const d = JSON.parse(e.data);
      addAlert("detection", `New: ${d.class}`);
    });
    es.addEventListener("model_loaded", (e) => {
      const d = JSON.parse(e.data);
      addAlert("system", `Model loaded: ${d.model}`);
    });
    es.addEventListener("recording_started", () => addAlert("record", "Recording started"));
    es.addEventListener("recording_stopped", () => addAlert("record", "Recording saved"));
    es.addEventListener("screenshot_taken", () => addAlert("capture", "Screenshot saved"));

    return () => { es.close(); esRef.current = null; };
  }, [isOnline, apiBase, addAlert]);

  const colorMap: Record<string, string> = {
    detection: "var(--accent-green)",
    system: "var(--accent-cyan)",
    record: "var(--accent-red)",
    capture: "var(--accent-purple)",
  };

  return (
    <div className="hud-panel">
      <div className="panel-header">
        <span className="dot" style={{ background: "var(--accent-green)", boxShadow: "0 0 10px var(--accent-green)" }} />
        Events
        <button onClick={() => setSound(!sound)} style={{
          marginLeft: "auto", border: "none", background: "none", cursor: "pointer",
          fontFamily: "var(--font-mono)", fontSize: 9, letterSpacing: "0.1em",
          color: sound ? "var(--accent-cyan)" : "var(--text-muted)",
        }}>
          {sound ? "🔊 SOUND" : "🔇 MUTED"}
        </button>
        {alerts.length > 0 && (
          <button onClick={() => setAlerts([])} style={{
            border: "none", background: "none", cursor: "pointer", marginLeft: 8,
            fontFamily: "var(--font-mono)", fontSize: 9, color: "var(--text-muted)",
          }}>CLR</button>
        )}
      </div>

      <div style={{ maxHeight: 220, overflowY: "auto", padding: "8px 12px", display: "flex", flexDirection: "column", gap: 5 }}>
        {!isOnline ? (
          <p style={{ fontFamily: "var(--font-mono)", fontSize: 10, color: "var(--text-muted)", textAlign: "center", padding: "20px 0" }}>Waiting for connection…</p>
        ) : alerts.length === 0 ? (
          <p style={{ fontFamily: "var(--font-mono)", fontSize: 10, color: "var(--text-muted)", textAlign: "center", padding: "20px 0" }}>No events yet</p>
        ) : alerts.map(a => (
          <div key={a.id} className="detection-entry" style={{ padding: "6px 10px" }}>
            <div style={{ width: 6, height: 6, borderRadius: "50%", background: colorMap[a.type] ?? "var(--accent-cyan)", flexShrink: 0 }} />
            <span style={{ fontFamily: "var(--font-mono)", fontSize: 10.5, color: "var(--text-primary)", flex: 1 }}>{a.message}</span>
            <span style={{ fontFamily: "var(--font-mono)", fontSize: 9, color: "var(--text-muted)" }}>{a.ts}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
