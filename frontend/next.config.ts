import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow loading MJPEG stream from the Flask backend
  images: {
    remotePatterns: [
      {
        protocol: "http",
        hostname: "localhost",
        port: "5000",
      },
      {
        protocol: "http",
        hostname: "127.0.0.1",
        port: "5000",
      },
    ],
  },

  // Proxy API calls to the backend during development
  async rewrites() {
    return [
      {
        source: "/api/backend/:path*",
        destination: "http://localhost:5000/api/:path*",
      },
      {
        source: "/video_feed",
        destination: "http://localhost:5000/video_feed",
      },
    ];
  },
};

export default nextConfig;
