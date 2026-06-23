const backendOrigin = process.env.NEXT_PUBLIC_BACKEND_ORIGIN?.replace(/\/$/, "");

export const API_BASE = backendOrigin ? `${backendOrigin}/api` : "/api/backend";
export const STREAM_URL = backendOrigin ? `${backendOrigin}/video_feed` : "/video_feed";
