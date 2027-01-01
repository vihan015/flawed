// POST /api/generate   body: { code: string, filename?: string, format?: "docx"|"pptx"|"xlsx"|"pdf" }
//
//   200  → the document (binary). Headers: X-Flaude-Format, X-Flaude-Notices
//   4xx/5xx → { success:false, error:{category,code,message,line,column,suggestion}, diagnostics:[…] }
//
// Works as a Vercel serverless function and, unchanged, behind Express (local-server.js).

import { config } from "./_lib/config.js";
import { generate } from "./_lib/pipeline.js";
import { applyCors } from "./_middleware/cors.js";
import { checkRateLimit } from "./_middleware/rateLimit.js";

const MIME = {
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pdf: "application/pdf",
};

const fail = (res, status, error, diagnostics = []) => res.status(status).json({ success: false, error, diagnostics });

function safeFilename(name) {
  const s = String(name ?? "").replace(/\.[a-z0-9]{2,5}$/i, "").replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 80);
  return s || "flaude-output";
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");

  if (!applyCors(req, res)) {
    return fail(res, 403, { category: "security", code: "ORIGIN_NOT_ALLOWED", message: "This origin is not allowed to use the Flaude API." });
  }
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST, OPTIONS");
    return fail(res, 405, { category: "limit", code: "METHOD_NOT_ALLOWED", message: "Use POST." });
  }

  // Rate limit first — cheap, and protects the expensive steps below.
  const rl = await checkRateLimit(req);
  res.setHeader("X-RateLimit-Limit", String(rl.limit));
  res.setHeader("X-RateLimit-Remaining", String(rl.remaining));
  if (rl.limited) {
    res.setHeader("Retry-After", String(rl.retryAfter));
    return fail(res, 429, {
      category: "limit", code: "RATE_LIMITED",
      message: `Rate limit reached (${rl.limit} documents per hour).`,
      suggestion: `Try again in about ${Math.ceil(rl.retryAfter / 60)} minute(s).`,
    });
  }

  const body = req.body && typeof req.body === "object" ? req.body : {};
  const { code, filename, format } = body;
  if (typeof code !== "string" || !code.trim()) {
    return fail(res, 400, { category: "syntax", code: "NO_CODE", message: "No script was provided.", suggestion: "Paste your document-generation script." });
  }
  const bytes = Buffer.byteLength(code, "utf8");
  if (bytes > config.maxCodeBytes) {
    return fail(res, 413, { category: "limit", code: "PAYLOAD_TOO_LARGE",
      message: `Script is too large (${(bytes / 1024).toFixed(1)} KB). The limit is ${config.maxCodeBytes / 1024} KB.` });
  }

  const result = await generate({ code, format: typeof format === "string" ? format : undefined });
  if (!result.ok) return fail(res, result.status, result.error, result.diagnostics);

  const name = `${safeFilename(filename)}.${result.format}`;
  const notices = result.diagnostics.filter((d) => d.severity !== "error").slice(0, 6)
    .map(({ severity, code, message, line }) => ({ severity, code, message: message.slice(0, 200), line }));

  res.setHeader("Content-Type", MIME[result.format]);
  res.setHeader("Content-Disposition", `attachment; filename="${name}"`);
  res.setHeader("Content-Length", result.buffer.length);
  res.setHeader("X-Flaude-Format", result.format);
  if (notices.length) res.setHeader("X-Flaude-Notices", Buffer.from(JSON.stringify(notices)).toString("base64"));
  return res.status(200).send(result.buffer);
}
