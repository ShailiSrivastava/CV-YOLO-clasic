import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--app-font-sans",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  display: "swap",
  variable: "--app-font-mono",
});

export const metadata: Metadata = {
  title: "CV+YOLO clasic — Intelligent Vision Dashboard",
  description:
    "Real-time AI-powered object detection dashboard with tactical HUD interface. Powered by YOLO and Next.js.",
  keywords: ["object detection", "YOLO", "computer vision", "CV+YOLO clasic", "AI dashboard"],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${inter.variable} ${jetbrainsMono.variable}`}>
        <div className="hud-grid-bg" />
        <div className="scanline-overlay" />
        <div style={{ position: "relative", zIndex: 2 }}>{children}</div>
      </body>
    </html>
  );
}
