// Rate limiting with a SHARED store when configured, so limits hold across
// serverless instances.
//
//  • UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN set → atomic INCR on a
//    fixed-window key in Upstash Redis (free tier is plenty).
//  • Not set (local dev) or Upstash unreachable → per-instance in-memory counter.
//
// Clients are identified by a salted hash of their IP — raw IPs are never stored.

import { createHash } from "node:crypto";
import { config } from "../_lib/config.js";

const { max, windowSeconds, upstashUrl, upstashToken, salt } = config.rateLimit;

export function clientIp(req) {
  const h = req.headers;
  const pick = (v) => (Array.isArray(v) ? v[0] : v)?.split(",")[0]?.trim();
  // Vercel overwrites these, so they can't be spoofed by the client.
  return pick(h["x-vercel-forwarded-for"]) || pick(h["x-real-ip"])
    || (config.trustProxy ? pick(h["x-forwarded-for"]) : null)
    || req.socket?.remoteAddress || "unknown";
}

const memory = new Map(); // key → { count, resetAt }
function memoryHit(key, now) {
  if (memory.size > 5000) for (const [k, v] of memory) if (v.resetAt <= now) memory.delete(k);
  let e = memory.get(key);
  if (!e || e.resetAt <= now) { e = { count: 0, resetAt: now + windowSeconds * 1000 }; memory.set(key, e); }
  e.count++;
  return e;
}

async function upstashHit(key) {
  const res = await fetch(`${upstashUrl}/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${upstashToken}`, "Content-Type": "application/json" },
    body: JSON.stringify([["INCR", key], ["EXPIRE", key, String(windowSeconds)]]),
    signal: AbortSignal.timeout(1500),
  });
  if (!res.ok) throw new Error(`Upstash HTTP ${res.status}`);
  const [incr] = await res.json();
  if (typeof incr?.result !== "number") throw new Error("Unexpected Upstash response");
  return incr.result;
}

/** → { limited, limit, remaining, retryAfter } */
export async function checkRateLimit(req) {
  const now = Date.now();
  const id = createHash("sha256").update(`${salt}:${clientIp(req)}`).digest("hex").slice(0, 32);
  const windowIndex = Math.floor(now / (windowSeconds * 1000));
  const retryAfter = Math.max(1, Math.ceil(((windowIndex + 1) * windowSeconds * 1000 - now) / 1000));

  let count;
  if (upstashUrl && upstashToken) {
    try { count = await upstashHit(`flaude:rl:${id}:${windowIndex}`); }
    catch (e) { console.error("[flaude] shared rate-limit store unavailable, using in-memory:", e.message); }
  }
  if (count === undefined) count = memoryHit(id, now).count;

  return { limited: count > max, limit: max, remaining: Math.max(0, max - count), retryAfter };
}
