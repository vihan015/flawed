// CORS policy.
//  • Same-origin requests need no CORS headers and are always allowed.
//  • Cross-origin browser requests are allowed ONLY from the configured allow-list
//    (ALLOWED_ORIGINS in production; the local dev origins in development).
//  • Only POST/OPTIONS and Content-Type are permitted; no credentials.
// CORS is not authentication — it just stops other websites' scripts from using
// this API from a visitor's browser.

import { config } from "../_lib/config.js";

function sameOrigin(origin, req) {
  try {
    const host = req.headers["x-forwarded-host"] || req.headers.host;
    return Boolean(host) && new URL(origin).host === host;
  } catch { return false; }
}

/** Returns true if the request may proceed. Sets headers when a browser origin is allowed. */
export function applyCors(req, res) {
  const origin = req.headers.origin;
  if (!origin) return true; // non-browser client or same-origin navigation

  res.setHeader("Vary", "Origin");
  if (!sameOrigin(origin, req) && !config.allowedOrigins.has(origin)) return false;

  res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Expose-Headers", "Content-Disposition, X-Flaude-Format, X-Flaude-Notices");
  res.setHeader("Access-Control-Max-Age", "600");
  return true;
}
