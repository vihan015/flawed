// The document-generation pipeline. One function, fixed stage order:
//   parse → validate/compat/security → detect format → isolated run → export
// (File delivery to the browser is the HTTP handler's job.)

import { analyzeCode } from "../_parser/analyze.js";
import { isError } from "../_parser/diagnostics.js";
import { runInSandbox, RunnerError } from "../_runtime/runner.js";
import { FORMAT_LIBS } from "../_parser/rules.js";

const toApiError = (d) => ({
  category: d.category, code: d.code, message: d.message,
  line: d.line ?? null, column: d.column ?? null, suggestion: d.suggestion ?? null,
});

export async function generate({ code, format: requestedFormat }) {
  // Stages 1–3: static analysis (shared with the browser)
  const analysis = analyzeCode(code, { format: requestedFormat });
  if (!analysis.ok) {
    const first = analysis.diagnostics.find(isError);
    return { ok: false, status: 400, error: toApiError(first), diagnostics: analysis.diagnostics };
  }
  const notices = analysis.diagnostics.filter((d) => !isError(d));

  // Stages 4–5: isolated execution + automatic export
  try {
    const requires = [...new Set([...analysis.requires, ...analysis.involved.map((f) => FORMAT_LIBS[f])])];
    const result = await runInSandbox({ code: analysis.code, format: analysis.format, requires });
    if (!result.ok) {
      return { ok: false, status: 422, error: result.error, diagnostics: [...notices] };
    }
    return { ok: true, format: result.format, buffer: result.buffer, diagnostics: notices };
  } catch (e) {
    if (e instanceof RunnerError) return { ok: false, status: e.status, error: e.error, diagnostics: notices };
    console.error("[flaude] pipeline failure:", e); // detail stays server-side
    return { ok: false, status: 500, error: { category: "internal", code: "INTERNAL_ERROR", message: "Something went wrong on our side. Please try again." }, diagnostics: notices };
  }
}
