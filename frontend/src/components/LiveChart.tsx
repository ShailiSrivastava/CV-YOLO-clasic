"use client";
import { useEffect, useRef, useState } from "react";

interface LiveChartProps {
  label: string;
  color: string;
  unit?: string;
  maxPoints?: number;
  value: number;
  maxValue?: number;
  isOnline: boolean;
}

export default function LiveChart({ label, color, unit = "", maxPoints = 60, value, maxValue = 100, isOnline }: LiveChartProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointsRef = useRef<number[]>([]);
  const [current, setCurrent] = useState(value);
  const canvasColor = resolveCanvasColor(color);

  useEffect(() => {
    if (!isOnline) {
      pointsRef.current = [];
      return;
    }
    pointsRef.current.push(value);
    if (pointsRef.current.length > maxPoints) {
      pointsRef.current.shift();
    }
    const nextCurrent = value;
    const updateId = setTimeout(() => {
      setCurrent(nextCurrent);
    }, 0);

    const canvas = canvasRef.current;
    if (!canvas) {
      return () => clearTimeout(updateId);
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return () => clearTimeout(updateId);
    }
    const { width, height } = canvas;
    ctx.clearRect(0, 0, width, height);

    const points = pointsRef.current;
    if (points.length < 2) {
      return () => clearTimeout(updateId);
    }

    // Background
    ctx.fillStyle = "rgba(255,255,255,0.015)";
    ctx.fillRect(0, 0, width, height);

    // Grid lines
    ctx.strokeStyle = "rgba(255,255,255,0.04)";
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = (height / 4) * i;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
    }

    // Area fill gradient
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, withAlpha(canvasColor, 0.25));
    grad.addColorStop(1, withAlpha(canvasColor, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, height);
    points.forEach((point, index) => {
      const x = (index / (maxPoints - 1)) * width;
      const y = height - (point / maxValue) * height;
      ctx.lineTo(x, y);
    });
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();

    // Line
    ctx.strokeStyle = canvasColor;
    ctx.lineWidth = 1.5;
    ctx.lineJoin = "round";
    ctx.beginPath();
    points.forEach((point, index) => {
      const x = (index / (maxPoints - 1)) * width;
      const y = height - (point / maxValue) * height;
      if (index === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Current dot
    const last = points[points.length - 1];
    const lx = ((points.length - 1) / (maxPoints - 1)) * width;
    const ly = height - (last / maxValue) * height;
    ctx.fillStyle = canvasColor;
    ctx.beginPath(); ctx.arc(lx, ly, 3, 0, Math.PI * 2); ctx.fill();

    return () => clearTimeout(updateId);
  }, [isOnline, value, maxPoints, maxValue, canvasColor]);

  return (
    <div style={{ flex: 1 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
        <span className="mono-label">{label}</span>
        <span style={{ fontFamily: "var(--font-mono)", fontSize: 11, fontWeight: 700, color }}>
          {isOnline ? `${current.toFixed(0)}${unit}` : "—"}
        </span>
      </div>
      <canvas
        ref={canvasRef}
        width={200}
        height={52}
        style={{
          width: "100%",
          height: 52,
          borderRadius: 6,
          border: "1px solid var(--border-subtle)",
          display: "block",
        }}
      />
    </div>
  );
}

function resolveCanvasColor(color: string) {
  if (typeof window === "undefined" || !color.startsWith("var(")) {
    return color;
  }
  const cssVarName = color.slice(4, -1).trim();
  return getComputedStyle(document.documentElement).getPropertyValue(cssVarName).trim() || color;
}

function withAlpha(color: string, alpha: number) {
  if (color.startsWith("#")) {
    const hex = color.slice(1);
    const fullHex = hex.length === 3
      ? hex.split("").map((char) => char + char).join("")
      : hex;
    const red = parseInt(fullHex.slice(0, 2), 16);
    const green = parseInt(fullHex.slice(2, 4), 16);
    const blue = parseInt(fullHex.slice(4, 6), 16);
    return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
  }
  if (color.startsWith("rgb(")) {
    return color.replace("rgb(", "rgba(").replace(")", `, ${alpha})`);
  }
  return color;
}
