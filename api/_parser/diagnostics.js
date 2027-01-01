// Structured diagnostics shared by every analysis stage.
//   severity : "error" | "warning" | "info"
//   category : "syntax" | "security" | "compatibility" | "unsupported_api" | "format" | "execution" | "limit" | "internal"

export function diag({ severity = "error", category, code, message, suggestion, node, line, column }) {
  const s = node?.loc?.start, e = node?.loc?.end;
  return {
    severity, category, code, message,
    ...(suggestion ? { suggestion } : {}),
    line: line ?? s?.line ?? null,
    column: column ?? (s ? s.column + 1 : null),
    endLine: e?.line ?? null,
    endColumn: e ? e.column + 1 : null,
  };
}

export const isError = (d) => d.severity === "error";

/** Convert an Acorn SyntaxError into a diagnostic with a helpful suggestion. */
export function syntaxDiagnostic(err) {
  const raw = String(err?.message ?? "Invalid JavaScript");
  const message = raw.replace(/\s*\(\d+:\d+\)\s*$/, "");
  let suggestion = "Check the highlighted line for a missing bracket, comma, quote or parenthesis.";
  if (/already been declared/i.test(message)) suggestion = "Rename one of the duplicate declarations, or remove the repeated `const`/`let`.";
  else if (/Unterminated string|Unterminated template/i.test(message)) suggestion = "A string or template literal is missing its closing quote/backtick.";
  else if (/Unexpected token/i.test(message)) suggestion = "There is an unexpected character here — often a missing comma between items or an extra bracket on the previous lines.";
  return {
    severity: "error", category: "syntax", code: "SYNTAX_ERROR", message, suggestion,
    line: err?.loc?.line ?? null, column: err?.loc ? err.loc.column + 1 : null, endLine: null, endColumn: null,
  };
}
