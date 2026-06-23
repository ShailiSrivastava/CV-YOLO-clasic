/* eslint-disable @next/next/no-img-element */
"use client";

import { useState, useEffect, useRef } from "react";

interface VideoFeedProps {
  streamUrl: string;
  isConnected: boolean;
  fullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

export default function VideoFeed({ streamUrl, isConnected, fullscreen, onToggleFullscreen }: VideoFeedProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const resetId = setTimeout(() => {
      setIsLoading(true);
      setHasError(false);
    }, 0);
    return () => clearTimeout(resetId);
  }, [streamUrl]);

  return (
    <div className="video-container" style={{
      aspectRatio: fullscreen ? undefined : "16/9",
      width: "100%",
      position: fullscreen ? "fixed" : "relative",
      inset: fullscreen ? 0 : undefined,
      zIndex: fullscreen ? 200 : undefined,
      borderRadius: fullscreen ? 0 : undefined,
    }}>
      {/* Live / Offline badge */}
      <div style={{ position: "absolute", top: 14, right: 14, zIndex: 10, display: "flex", gap: 8 }}>
        <div className={`status-badge ${isConnected && !hasError ? "online" : "offline"}`}>
          <span className="pulse" />
          {isConnected && !hasError ? "LIVE" : "NO SIGNAL"}
        </div>
        {onToggleFullscreen && (
          <button onClick={onToggleFullscreen} style={{
            width: 28, height: 28, borderRadius: 6, border: "1px solid var(--border-subtle)",
            background: "rgba(8,13,24,0.7)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="var(--text-secondary)" strokeWidth="2" strokeLinecap="round">
              {fullscreen
                ? <><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="10" y1="14" x2="3" y2="21"/><line x1="21" y1="3" x2="14" y2="10"/></>
                : <><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></>}
            </svg>
          </button>
        )}
      </div>

      {/* Timestamp */}
      <div
        style={{
          position: "absolute",
          bottom: 14,
          right: 14,
          zIndex: 10,
          fontFamily: "var(--font-mono)",
          fontSize: "10px",
          color: "rgba(0, 212, 255, 0.5)",
          letterSpacing: "0.1em",
        }}
      >
        <TimestampClock />
      </div>

      {/* Model label */}
      <div
        style={{
          position: "absolute",
          bottom: 14,
          left: 14,
          zIndex: 10,
          fontFamily: "var(--font-mono)",
          fontSize: "9px",
          color: "rgba(100, 116, 139, 0.6)",
          letterSpacing: "0.12em",
          textTransform: "uppercase",
        }}
      >
        CV+YOLO CLASIC • YOLOv11
      </div>

      {/* Corner decorations */}
      <CornerBrackets />

      {/* Offline / disconnected state */}
      {(!isConnected || hasError) && (
        <div className="offline-visual" style={{ position: "absolute", inset: 0, zIndex: 5 }}>
          <div className="offline-icon-ring">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--accent-red)" strokeWidth="1.5" strokeLinecap="round">
              <path d="M1 1l22 22" />
              <path d="M16.72 11.06A10.94 10.94 0 0 1 19 12.55" />
              <path d="M5 12.55a10.94 10.94 0 0 1 5.17-2.39" />
              <path d="M10.71 5.05A16 16 0 0 1 22.56 9" />
              <path d="M1.42 9a15.91 15.91 0 0 1 4.7-2.88" />
              <path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
              <line x1="12" y1="20" x2="12.01" y2="20" />
            </svg>
          </div>
          <div style={{ textAlign: "center" }}>
            <p
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: "11px",
                fontWeight: 600,
                color: "var(--text-secondary)",
                letterSpacing: "0.15em",
                textTransform: "uppercase",
              }}
            >
              Backend Offline
            </p>
            <p
              style={{
                fontFamily: "var(--font-sans)",
                fontSize: "12px",
                color: "var(--text-muted)",
                marginTop: 6,
                lineHeight: 1.5,
              }}
            >
              Start the backend server to connect
            </p>
          </div>
        </div>
      )}

      {/* Loading state */}
      {isConnected && isLoading && !hasError && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 14,
            zIndex: 5,
          }}
        >
          <div className="loading-spinner" />
          <span className="mono-label">Initializing feed...</span>
        </div>
      )}

      {/* MJPEG stream */}
      {isConnected && (
        <img
          ref={imgRef}
          src={streamUrl}
          alt="CV+YOLO CLASIC Live Feed"
          onLoad={() => setIsLoading(false)}
          onError={() => { setIsLoading(false); setHasError(true); }}
          style={{
            opacity: isLoading ? 0 : 1,
            transition: "opacity 0.6s ease",
          }}
        />
      )}
    </div>
  );
}

function TimestampClock() {
  const [time, setTime] = useState("");

  useEffect(() => {
    const update = () => {
      const now = new Date();
      setTime(
        now.toLocaleTimeString("en-US", {
          hour12: false,
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, []);

  return <span>{time}</span>;
}

function CornerBrackets() {
  const color = "rgba(0, 212, 255, 0.25)";
  const style: React.CSSProperties = {
    position: "absolute",
    width: 20,
    height: 20,
    zIndex: 10,
    pointerEvents: "none",
  };

  return (
    <>
      <svg style={{ ...style, top: 6, left: 6 }} viewBox="0 0 24 24">
        <path d="M2 8V2h6" stroke={color} strokeWidth="1.5" fill="none" strokeLinecap="round" />
      </svg>
      <svg style={{ ...style, top: 6, right: 6 }} viewBox="0 0 24 24">
        <path d="M22 8V2h-6" stroke={color} strokeWidth="1.5" fill="none" strokeLinecap="round" />
      </svg>
      <svg style={{ ...style, bottom: 6, left: 6 }} viewBox="0 0 24 24">
        <path d="M2 16v6h6" stroke={color} strokeWidth="1.5" fill="none" strokeLinecap="round" />
      </svg>
      <svg style={{ ...style, bottom: 6, right: 6 }} viewBox="0 0 24 24">
        <path d="M22 16v6h-6" stroke={color} strokeWidth="1.5" fill="none" strokeLinecap="round" />
      </svg>
    </>
  );
}
