// Central, environment-driven configuration. Nothing here is a secret.

const env = process.env;
const int = (v, d) => (Number.isFinite(parseInt(v, 10)) ? parseInt(v, 10) : d);
const list = (v) => (v ? v.split(",").map((s) => s.trim()).filter(Boolean) : []);

export const isProd = env.NODE_ENV === "production" || Boolean(env.VERCEL);

const DEV_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:3001", "http://127.0.0.1:3001"];

// Production: ONLY the origins listed in ALLOWED_ORIGINS (same-origin requests are always fine).
// A wildcard or a localhost entry in production is ignored and logged — never honoured.
function resolveAllowedOrigins() {
  const explicit = list(env.ALLOWED_ORIGINS);
  if (!isProd) return new Set([...DEV_ORIGINS, ...explicit.filter((o) => o !== "*")]);
  const safe = explicit.filter((o) => {
    const bad = o === "*" || /^https?:\/\/(localhost|127\.0\.0\.1)(:|$)/.test(o);
    if (bad) console.error(`[flaude] Ignoring unsafe ALLOWED_ORIGINS entry in production: ${o}`);
    return !bad;
  });
  return new Set(safe);
}

export const config = {
  isProd,
  maxCodeBytes: 100 * 1024,
  allowedOrigins: resolveAllowedOrigins(),
  trustProxy: env.TRUST_PROXY === "true",
  rateLimit: {
    max: int(env.RATE_LIMIT_MAX, isProd ? 15 : 500),
    windowSeconds: int(env.RATE_LIMIT_WINDOW_SECONDS, 3600),
    upstashUrl: env.UPSTASH_REDIS_REST_URL,
    upstashToken: env.UPSTASH_REDIS_REST_TOKEN,
    salt: env.RATE_LIMIT_SALT || "flaude",
  },
  runner: {
    timeoutMs: int(env.RUNNER_TIMEOUT_MS, 8000),   // hard wall-clock kill
    syncTimeoutMs: 5000,                            // synchronous CPU limit inside the VM
    memoryMb: int(env.RUNNER_MEMORY_MB, 192),
    maxOutputBytes: 30 * 1024 * 1024,
    maxConcurrent: int(env.RUNNER_MAX_CONCURRENT, 2),
    allowUnsafeRuntime: env.FLAUDE_ALLOW_UNSAFE_RUNTIME === "1" && !isProd,
  },
};
