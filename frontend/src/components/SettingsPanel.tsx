"use client";
import { useState, useEffect, useCallback } from "react";

interface Model { name: string; loaded: boolean }
interface Class  { id: number; name: string }

interface SettingsPanelProps {
  apiBase: string;
  isOnline: boolean;
  onSettingsChange?: () => void;
}

export default function SettingsPanel({ apiBase, isOnline, onSettingsChange }: SettingsPanelProps) {
  const [confidence, setConfidence] = useState(0.45);
  const [iou, setIou] = useState(0.5);
  const [models, setModels] = useState<Model[]>([]);
  const [currentModel, setCurrentModel] = useState("yolo11s.pt");
  const [classes, setClasses] = useState<Class[]>([]);
  const [enabledClasses, setEnabledClasses] = useState<number[] | null>(null);
  const [showGrid, setShowGrid] = useState(true);
  const [showCrosshair, setShowCrosshair] = useState(true);
  const [showHud, setShowHud] = useState(true);
  const [modelLoading, setModelLoading] = useState(false);
  const [classSearch, setClassSearch] = useState("");
  const [activeTab, setActiveTab] = useState<"detection"|"display"|"classes">("detection");

  const fetch_ = useCallback(async (path: string, opts?: RequestInit) => {
    try { return await fetch(`${apiBase}${path}`, opts); }
    catch { return null; }
  }, [apiBase]);

  useEffect(() => {
    if (!isOnline) return;
    (async () => {
      const [mr, cr, sr] = await Promise.all([
        fetch_("/models"), fetch_("/classes"), fetch_("/settings")
      ]);
      if (mr?.ok) { const d = await mr.json(); setModels(d.models.map((m: string) => ({ name: m, loaded: d.loaded.includes(m) }))); setCurrentModel(d.current); }
      if (cr?.ok) { const d = await cr.json(); setClasses(d.classes); setEnabledClasses(d.enabled); }
      if (sr?.ok) { const d = await sr.json(); setConfidence(d.confidence); setIou(d.iou); setShowGrid(d.show_grid); setShowCrosshair(d.show_crosshair); setShowHud(d.show_hud_text); }
    })();
  }, [isOnline, fetch_]);

  const pushSettings = useCallback(async (patch: object) => {
    await fetch_("/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) });
    onSettingsChange?.();
  }, [fetch_, onSettingsChange]);

  const switchModel = async (model: string) => {
    setModelLoading(true);
    await pushSettings({ model });
    setCurrentModel(model);
    setTimeout(() => setModelLoading(false), 3000);
  };

  const toggleClass = (id: number) => {
    let next: number[] | null;
    if (enabledClasses === null) {
      next = classes.map(c => c.id).filter(i => i !== id);
    } else if (enabledClasses.includes(id)) {
      next = enabledClasses.filter(i => i !== id);
    } else {
      const candidate = [...enabledClasses, id];
      next = candidate.length === classes.length ? null : candidate;
    }
    setEnabledClasses(next);
    pushSettings({ enabled_classes: next });
  };

  const filteredClasses = classes.filter(c =>
    classSearch === "" || c.name.toLowerCase().includes(classSearch.toLowerCase())
  );

  const tabs = [
    { id: "detection" as const, label: "Detection" },
    { id: "display"   as const, label: "Display"   },
    { id: "classes"   as const, label: "Classes"   },
  ];

  return (
    <div className="hud-panel" style={{ display: "flex", flexDirection: "column" }}>
      <div className="panel-header">
        <span className="dot" style={{ background: "var(--accent-indigo)", boxShadow: "0 0 10px var(--accent-indigo)" }} />
        Settings
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", borderBottom: "1px solid var(--border-subtle)", padding: "0 12px" }}>
        {tabs.map(t => (
          <button key={t.id} onClick={() => setActiveTab(t.id)} style={{
            padding: "8px 14px", border: "none", background: "none", cursor: "pointer",
            fontFamily: "var(--font-mono)", fontSize: 10, letterSpacing: "0.1em", textTransform: "uppercase",
            color: activeTab === t.id ? "var(--accent-cyan)" : "var(--text-muted)",
            borderBottom: activeTab === t.id ? "2px solid var(--accent-cyan)" : "2px solid transparent",
            marginBottom: -1, transition: "all 0.2s",
          }}>{t.label}</button>
        ))}
      </div>

      <div style={{ padding: 14, overflowY: "auto", flex: 1 }}>
        {activeTab === "detection" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            {/* Confidence */}
            <Slider label="Confidence" value={confidence} min={0.1} max={0.95} step={0.05}
              onChange={v => { setConfidence(v); pushSettings({ confidence: v }); }}
              color="var(--accent-cyan)" format={v => `${(v*100).toFixed(0)}%`} disabled={!isOnline} />

            {/* IOU */}
            <Slider label="IOU Threshold" value={iou} min={0.1} max={0.95} step={0.05}
              onChange={v => { setIou(v); pushSettings({ iou: v }); }}
              color="var(--accent-purple)" format={v => `${(v*100).toFixed(0)}%`} disabled={!isOnline} />

            {/* Model */}
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                <span className="mono-label">Model</span>
                {modelLoading && <span style={{ fontFamily: "var(--font-mono)", fontSize: 9, color: "var(--accent-amber)" }}>Loading…</span>}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                {(models.length > 0 ? models.map((model) => model.name) : ["yolo11n.pt","yolo11s.pt","yolo11m.pt","yolo11l.pt","yolov8n.pt","yolov8s.pt"]).map(m => (
                  <button key={m} onClick={() => switchModel(m)} disabled={!isOnline || modelLoading} style={{
                    display: "flex", alignItems: "center", justifyContent: "space-between",
                    padding: "7px 10px", borderRadius: 6, cursor: "pointer", border: "1px solid",
                    borderColor: currentModel === m ? "var(--accent-cyan)" : "var(--border-subtle)",
                    background: currentModel === m ? "rgba(0,212,255,0.08)" : "rgba(255,255,255,0.02)",
                    fontFamily: "var(--font-mono)", fontSize: 10.5,
                    color: currentModel === m ? "var(--accent-cyan)" : "var(--text-secondary)",
                    transition: "all 0.2s",
                  }}>
                    <span>{m}</span>
                    {currentModel === m && <span style={{ fontSize: 8, letterSpacing: "0.1em", color: "var(--accent-green)" }}>ACTIVE</span>}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === "display" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <Toggle label="Grid Overlay" value={showGrid}
              onChange={v => { setShowGrid(v); pushSettings({ show_grid: v }); }} disabled={!isOnline} />
            <Toggle label="Crosshair"    value={showCrosshair}
              onChange={v => { setShowCrosshair(v); pushSettings({ show_crosshair: v }); }} disabled={!isOnline} />
            <Toggle label="HUD Text"     value={showHud}
              onChange={v => { setShowHud(v); pushSettings({ show_hud_text: v }); }} disabled={!isOnline} />
          </div>
        )}

        {activeTab === "classes" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ display: "flex", gap: 6, marginBottom: 4 }}>
              <button onClick={() => { setEnabledClasses(null); pushSettings({ enabled_classes: null }); }}
                disabled={!isOnline} style={chipBtn(enabledClasses === null)}>All</button>
              <button onClick={() => { setEnabledClasses([]); pushSettings({ enabled_classes: [] }); }}
                disabled={!isOnline} style={chipBtn(Array.isArray(enabledClasses) && enabledClasses.length === 0)}>None</button>
            </div>
            <input
              value={classSearch} onChange={e => setClassSearch(e.target.value)}
              placeholder="Filter classes…"
              style={{
                padding: "6px 10px", borderRadius: 6, border: "1px solid var(--border-subtle)",
                background: "rgba(255,255,255,0.04)", color: "var(--text-primary)",
                fontFamily: "var(--font-mono)", fontSize: 10, outline: "none",
              }}
            />
            <div style={{ display: "flex", flexDirection: "column", gap: 4, maxHeight: 200, overflowY: "auto" }}>
              {filteredClasses.map(c => {
                const on = enabledClasses === null || enabledClasses.includes(c.id);
                return (
                  <button key={c.id} onClick={() => toggleClass(c.id)} disabled={!isOnline} style={{
                    display: "flex", alignItems: "center", gap: 8, padding: "5px 8px",
                    borderRadius: 5, border: "1px solid var(--border-subtle)", cursor: "pointer",
                    background: on ? "rgba(0,212,255,0.05)" : "rgba(255,255,255,0.015)",
                    textAlign: "left",
                  }}>
                    <div style={{ width: 8, height: 8, borderRadius: "50%", background: on ? "var(--accent-green)" : "var(--text-muted)", flexShrink: 0 }} />
                    <span style={{ fontFamily: "var(--font-mono)", fontSize: 10.5, color: on ? "var(--text-primary)" : "var(--text-muted)", textTransform: "capitalize" }}>{c.name}</span>
                    <span style={{ marginLeft: "auto", fontFamily: "var(--font-mono)", fontSize: 9, color: "var(--text-dim)" }}>{c.id}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Slider({ label, value, min, max, step, onChange, color, format, disabled }:
  { label: string; value: number; min: number; max: number; step: number;
    onChange: (v: number) => void; color: string; format: (v: number) => string; disabled?: boolean }) {
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
        <span className="mono-label">{label}</span>
        <span style={{ fontFamily: "var(--font-mono)", fontSize: 11, fontWeight: 700, color }}>{format(value)}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} disabled={disabled}
        onChange={e => onChange(parseFloat(e.target.value))}
        style={{ width: "100%", accentColor: color, cursor: disabled ? "not-allowed" : "pointer" }} />
    </div>
  );
}

function Toggle({ label, value, onChange, disabled }:
  { label: string; value: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between",
      padding: "9px 12px", borderRadius: 7, border: "1px solid var(--border-subtle)",
      background: "rgba(255,255,255,0.015)" }}>
      <span style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-secondary)" }}>{label}</span>
      <button onClick={() => !disabled && onChange(!value)} style={{
        width: 36, height: 20, borderRadius: 10, border: "none", cursor: disabled ? "not-allowed" : "pointer",
        background: value ? "var(--accent-cyan)" : "var(--text-muted)", position: "relative",
        transition: "all 0.25s", opacity: disabled ? 0.5 : 1,
      }}>
        <div style={{
          width: 14, height: 14, borderRadius: "50%", background: "#fff",
          position: "absolute", top: 3, left: value ? 19 : 3, transition: "left 0.25s",
        }} />
      </button>
    </div>
  );
}

const chipBtn = (active: boolean): React.CSSProperties => ({
  padding: "4px 10px", borderRadius: 6, border: "1px solid",
  borderColor: active ? "var(--accent-cyan)" : "var(--border-subtle)",
  background: active ? "rgba(0,212,255,0.1)" : "transparent",
  color: active ? "var(--accent-cyan)" : "var(--text-muted)",
  fontFamily: "var(--font-mono)", fontSize: 9, letterSpacing: "0.1em",
  cursor: "pointer", transition: "all 0.2s",
});
