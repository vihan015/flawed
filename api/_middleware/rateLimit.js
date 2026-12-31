// In-memory rate limiter — resets when the serverless function cold-starts
// Good enough for Vercel: each instance is isolated, warm windows are short

const store = new Map();

const WINDOW_MS = 60 * 60 * 1000; // 1 hour
const MAX_REQUESTS = 15;

export function rateLimit(req, res) {
  const ip =
    req.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
    req.socket?.remoteAddress ||
    "unknown";

  const now = Date.now();
  const entry = store.get(ip);

  if (!entry || now - entry.start > WINDOW_MS) {
    store.set(ip, { count: 1, start: now });
    return false; // not limited
  }

  entry.count += 1;

  if (entry.count > MAX_REQUESTS) {
    const resetIn = Math.ceil((WINDOW_MS - (now - entry.start)) / 60000);
    res.status(429).json({
      error: `Rate limit exceeded. You can generate ${MAX_REQUESTS} documents per hour. Reset in ~${resetIn} minute(s).`,
      code: "RATE_LIMITED",
    });
    return true; // limited
  }

  return false;
}
