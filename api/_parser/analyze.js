// The single entry point for static analysis. Used by BOTH the browser (instant
// feedback in the editor) and the server (authoritative validation), so the two
// can never disagree.
//
//   source → [module-syntax normalisation] → parse → compatibility
//          → security scan → format detection → { ok, code, format, diagnostics }

import { parse } from "./ast.js";
import { diag, isError, syntaxDiagnostic } from "./diagnostics.js";
import { FORMATS } from "./rules.js";
import { analyzeCompatibility, normalizeModuleSyntax } from "./compatibility.js";
import { scanSecurity } from "./securityScanner.js";
import { detectFormat } from "./formatDetector.js";

const byLine = (a, b) => (a.line ?? 1e9) - (b.line ?? 1e9) || (a.column ?? 0) - (b.column ?? 0);

export function analyzeCode(source, { format: requested } = {}) {
  const fail = (diagnostics) => ({
    ok: false, code: typeof source === "string" ? source : "", format: null, requires: [], involved: [],
    diagnostics: diagnostics.sort(byLine),
  });

  if (typeof source !== "string" || !source.trim()) {
    return fail([diag({ category: "format", code: "EMPTY_SCRIPT", line: 1, column: 1,
      message: "The script is empty.", suggestion: "Paste or write a script that builds a document." })]);
  }
  if (requested && !FORMATS.includes(requested)) {
    return fail([diag({ category: "format", code: "INVALID_FORMAT",
      message: `Unknown output format "${String(requested).slice(0, 20)}".`, suggestion: `Use one of: ${FORMATS.join(", ")}.` })]);
  }

  const diagnostics = [];
  try {
    // 1. ES import/export → script (line numbers preserved)
    const norm = normalizeModuleSyntax(source);
    if (norm.error) return fail([syntaxDiagnostic(norm.error)]);
    if (norm.problems) return fail(norm.problems);
    if (norm.changed) {
      diagnostics.push(diag({ severity: "info", category: "compatibility", code: "ESM_CONVERTED", line: norm.firstLine ?? 1, column: 1,
        message: "ES module syntax (import/export) was converted automatically.",
        suggestion: "Flaude runs scripts directly; you don't need import/export statements." }));
    }

    // 2. Parse
    let ast;
    try { ast = parse(norm.code, "script"); } catch (e) { return fail([syntaxDiagnostic(e)]); }
    if (ast.body.length === 0) {
      return fail([diag({ category: "format", code: "EMPTY_SCRIPT", line: 1, column: 1,
        message: "The script has no code (only comments).", suggestion: "Write a script that builds a document." })]);
    }

    // 3. Compatibility → 4. Security → 5. Format
    const compat = analyzeCompatibility(ast);
    diagnostics.push(...compat.diagnostics);
    diagnostics.push(...scanSecurity(ast, { skipNodes: compat.handledRequireCallees }));

    const detection = detectFormat(ast, compat.imports, requested);
    diagnostics.push(...detection.diagnostics);

    const ok = !diagnostics.some(isError);
    return {
      ok, code: norm.code, format: ok ? detection.format : detection.format ?? null,
      requires: compat.requires, involved: detection.involved, diagnostics: diagnostics.sort(byLine),
    };
  } catch (e) {
    if (e instanceof RangeError) {
      return fail([diag({ category: "syntax", code: "TOO_COMPLEX",
        message: "The script is too deeply nested to analyse.", suggestion: "Split very long expressions into smaller statements." })]);
    }
    throw e;
  }
}
