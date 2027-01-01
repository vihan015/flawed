// Instant, in-browser feedback. This is the SAME analyzer the server runs
// (api/_parser/analyze.js) — so what the editor accepts is what the server
// accepts. It is a convenience only: the server re-checks everything and is the
// only authority.

import { analyzeCode } from "@parser/analyze.js";

export const MAX_CODE_BYTES = 100 * 1024;

export function validateCode(code, { format } = {}) {
  const size = new Blob([code || ""]).size;
  if (size > MAX_CODE_BYTES) {
    return {
      ok: false, format: null, diagnostics: [{
        severity: "error", category: "limit", code: "PAYLOAD_TOO_LARGE", line: null, column: null,
        message: `Script is too large (${(size / 1024).toFixed(1)} KB). The limit is ${MAX_CODE_BYTES / 1024} KB.`,
      }],
    };
  }
  const r = analyzeCode(code, { format });
  const diagnostics = [...r.diagnostics];
  if (size > MAX_CODE_BYTES * 0.6) {
    diagnostics.push({ severity: "warning", category: "limit", code: "NEAR_LIMIT", line: null, column: null,
      message: `Script is ${(size / 1024).toFixed(1)} KB — approaching the ${MAX_CODE_BYTES / 1024} KB limit.` });
  }
  return { ok: r.ok, format: r.format, diagnostics };
}

export const hasErrors = (diagnostics) => diagnostics.some((d) => d.severity === "error");
