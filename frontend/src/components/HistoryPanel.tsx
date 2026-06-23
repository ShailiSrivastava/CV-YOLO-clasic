"use client";
import { useState, useEffect, useCallback } from "react";

interface HistoryStat { class: string; count: number }
interface HistoryPanelProps { apiBase: string; isOnline: boolean }

export default function HistoryPanel({ apiBase, isOnline }: HistoryPanelProps) {
  const [stats, setStats] = useState<HistoryStat[]>([]);
  const [total, setTotal] = useState(0);

  const f = useCallback(async (path: string) => {
    try { return await fetch(`${apiBase}${path}`); } catch { return null; }
  }, [apiBase]);

  useEffect(() => {
    if (!isOnline) return;
    const load = async () => {
      const r = await f("/history/stats");
      if (r?.ok) { const d = await r.json(); setStats(d.by_class.slice(0, 10)); setTotal(d.total_detections); }
    };
    load();
    const id = setInterval(load, 5000);
    return () => clearInterval(id);
  }, [isOnline, f]);

  const max = stats[0]?.count ?? 1;

  return (
    <div className="hud-panel">
      <div className="panel-header">
        <span className="dot" style={{ background: "var(--accent-amber)", boxShadow: "0 0 10px var(--accent-amber)" }} />
        History
        <span style={{ marginLeft: "auto", fontFamily: "var(--font-mono)", fontSize: 9, color: "var(--text-secondary)" }}>
          {isOnline ? `${total.toLocaleString()} total` : "—"}
        </span>
      </div>

      <div style={{ padding: 14, display: "flex", flexDirection: "column", gap: 8 }}>
        {!isOnline || stats.length === 0 ? (
          <p style={{ fontFamily: "var(--font-mono)", fontSize: 10, color: "var(--text-muted)", textAlign: "center", padding: "20px 0" }}>
            {isOnline ? "No history yet" : "Backend offline"}
          </p>
        ) : stats.map((s, i) => (
          <div key={s.class}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
              <span style={{ fontFamily: "var(--font-mono)", fontSize: 10.5, color: "var(--text-primary)", textTransform: "capitalize" }}>{s.class}</span>
              <span style={{ fontFamily: "var(--font-mono)", fontSize: 10, color: "var(--accent-amber)", fontWeight: 700 }}>{s.count.toLocaleString()}</span>
            </div>
            <div className="progress-track">
              <div className="progress-fill amber" style={{ width: `${(s.count / max) * 100}%`, opacity: 1 - i * 0.07 }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
