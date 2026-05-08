/**
 * config.js — API URL configuration
 *
 * Auto-detects whether the app is being accessed from:
 *   - localhost (your own PC)  → uses localhost:8000
 *   - another device on WiFi   → uses the same IP/host as the frontend
 *
 * This means you NEVER need to hardcode the IP anywhere.
 * Works on any device automatically.
 */

// const hostname = window.location.hostname;   // e.g. "localhost" or "192.168.1.3"

// // Backend is always on port 8000, same host as frontend
// export const API_BASE = `http://${hostname}:8000`;

// // Convenience sub-paths
// export const AUTH_API   = `${API_BASE}/api/auth`;
// export const ORDERS_API = `${API_BASE}/api/orders`;






/**
 * config.js — Smart API URL
 *
 * Works automatically in all 3 environments:
 *  1. Your PC          → http://localhost:8000
 *  2. Phone on WiFi    → http://192.168.1.3:8000  (same IP as frontend)
 *  3. Hosted on Vercel → https://algotrade-api.onrender.com
 */

const hostname = window.location.hostname;
const isLocal  = hostname === "localhost" || hostname === "127.0.0.1";
const isLAN    = hostname.startsWith("192.168.") || hostname.startsWith("10.");

// ── SET YOUR RENDER URL HERE once you deploy ──────────────────────────────────
const RENDER_URL = "https://algotrade-api.onrender.com";   // ← change after hosting
// ─────────────────────────────────────────────────────────────────────────────

export const API_BASE = (isLocal || isLAN)
  ? `http://${hostname}:8000`    // local dev / same WiFi
  : RENDER_URL;                  // production (Vercel → Render)

export const AUTH_API   = `${API_BASE}/api/auth`;
export const ORDERS_API = `${API_BASE}/api/orders`;