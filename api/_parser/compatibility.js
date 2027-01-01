// Compatibility layer for scripts written for a normal Node.js project
// (typically produced by ChatGPT / Claude):
//
//   const { Document, Packer } = require("docx");
//   ...
//   Packer.toBuffer(doc).then(buf => fs.writeFileSync("out.docx", buf));
//
// Flaude already provides the libraries, captures the document and delivers the
// file. This stage (1) rewrites ES `import`/`export` into the form Flaude runs —
// using exact AST ranges, never regex deletion — and (2) explains every pattern
// it recognises. Library imports, Packer/export calls and fs *writes* are
// accepted and handled safely at runtime; anything that can't work (unknown
// modules, file READS) is reported as an error with a suggestion.

import { parse, walk, isShadowed } from "./ast.js";
import { diag } from "./diagnostics.js";
import {
  FORMAT_LABELS, FORMAT_LIBS, FS_IGNORED_METHODS, FS_MODULES, LIB_FORMATS, PACKER_METHODS,
  UNSUPPORTED_MODULE_HINTS, isAllowedModule, isLibModule, normalizeModuleName,
} from "./rules.js";
import { collectBindings, requireModuleOf, resolveRef } from "./bindings.js";

// ── 1. ES module syntax → script ────────────────────────────────────────────
const isModuleSyntaxError = (e) => /'import' and 'export'/.test(String(e?.message));
const newlines = (s) => "\n".repeat((s.match(/\n/g) || []).length);

function importToRequire(node, source) {
  const src = JSON.stringify(node.source.value);
  const named = [], stmts = [];
  for (const s of node.specifiers) {
    if (s.type === "ImportSpecifier") {
      const imported = s.imported.type === "Identifier" ? s.imported.name : s.imported.value;
      named.push(imported === s.local.name ? imported : `${JSON.stringify(imported)}: ${s.local.name}`);
    } else {
      stmts.push(`const ${s.local.name} = require(${src});`); // default or namespace
    }
  }
  if (named.length) stmts.push(`const { ${named.join(", ")} } = require(${src});`);
  if (!node.specifiers.length) stmts.push(`require(${src});`);
  return stmts.join(" ") + newlines(source.slice(node.start, node.end));
}

/** Returns { code, changed } or { error } (an Acorn SyntaxError). Line numbers are preserved. */
export function normalizeModuleSyntax(source) {
  try { parse(source, "script"); return { code: source, changed: false }; }
  catch (e) { if (!isModuleSyntaxError(e)) return { error: e }; }

  let ast;
  try { ast = parse(source, "module"); } catch (e) { return { error: e }; }

  const edits = [], problems = [];
  for (const n of ast.body) {
    if (n.type === "ImportDeclaration") {
      edits.push({ start: n.start, end: n.end, text: importToRequire(n, source) });
    } else if (n.type === "ExportAllDeclaration" || (n.type === "ExportNamedDeclaration" && n.source)) {
      problems.push(diag({ category: "compatibility", code: "EXPORT_UNSUPPORTED", node: n,
        message: "Re-exporting from another module is not supported.",
        suggestion: "Remove the export statement — Flaude captures the document automatically." }));
    } else if (n.type === "ExportNamedDeclaration") {
      edits.push(n.declaration
        ? { start: n.start, end: n.declaration.start, text: "" }                       // export const x = …  →  const x = …
        : { start: n.start, end: n.end, text: newlines(source.slice(n.start, n.end)) }); // export { a, b };    →  (blank)
    } else if (n.type === "ExportDefaultDeclaration") {
      const d = n.declaration;
      const keep = (d.type === "FunctionDeclaration" || d.type === "ClassDeclaration") && d.id;
      edits.push({ start: n.start, end: d.start, text: keep ? "" : "void " });
    }
  }
  if (problems.length) return { problems };

  let code = source;
  for (const e of edits.sort((a, b) => b.start - a.start)) code = code.slice(0, e.start) + e.text + code.slice(e.end);
  return { code, changed: edits.length > 0, firstLine: ast.body.find((n) => /^(Import|Export)/.test(n.type))?.loc.start.line };
}

// ── 2. Pattern analysis ─────────────────────────────────────────────────────
export function analyzeCompatibility(ast) {
  const diagnostics = [];
  const requires = new Set();
  const handledRequireCallees = new Set(); // scanner skips these (handled here)
  const { imports, constructed } = collectBindings(ast);

  // Local names that point at the fs shim.
  const fsNamespaces = new Set(), fsMethodBindings = new Map();
  for (const [local, ref] of imports) {
    if (!FS_MODULES.has(ref.module)) continue;
    if (ref.imported === "*" || ref.imported === "promises") fsNamespaces.add(local);
    else fsMethodBindings.set(local, ref.imported);
  }
  const pptxVars = new Set();
  for (const [name, n] of constructed) {
    const ref = resolveRef(n.callee, imports);
    if (ref?.module === "pptxgenjs") pptxVars.add(name);
  }

  /** Member chain rooted at fs → ["promises", "writeFile"] etc. */
  const fsPath = (node) => {
    if (node.type === "Identifier") {
      if (fsNamespaces.has(node.name)) return [];
      if (fsMethodBindings.has(node.name)) return [fsMethodBindings.get(node.name)];
      return null;
    }
    const m = requireModuleOf(node);
    if (m && FS_MODULES.has(m)) return [];
    if (node.type === "MemberExpression" && !node.computed && node.property.type === "Identifier") {
      const base = fsPath(node.object);
      return base ? [...base, node.property.name] : null;
    }
    return null;
  };

  walk(ast, (node, ancestors) => {
    if (node.type !== "CallExpression") return;

    // ── require("x") ──
    const mod = requireModuleOf(node);
    if (mod !== null && !isShadowed("require", ancestors)) {
      requires.add(mod);
      handledRequireCallees.add(node.callee);
      if (isLibModule(mod)) {
        const fmt = FORMAT_LABELS[LIB_FORMATS[mod]];
        diagnostics.push(diag({ severity: "info", category: "compatibility", code: "LIBRARY_IMPORT", node,
          message: `require("${mod}") is not needed — the ${fmt} library is already available in Flaude.`,
          suggestion: "You can delete this line. Flaude exposes the library's classes automatically." }));
      } else if (!isAllowedModule(mod)) {
        const why = UNSUPPORTED_MODULE_HINTS[mod];
        diagnostics.push(diag({ category: "unsupported_api", code: "UNSUPPORTED_MODULE", node,
          message: `Module "${mod}" is not available in Flaude.${why ? " " + why : ""}`,
          suggestion: `Available modules: ${Object.values(FORMAT_LIBS).join(", ")}, path. Everything else must be written inline.` }));
      }
      return;
    }

    // ── fs.* calls ──
    const fp = fsPath(node.callee);
    if (fp && fp.length) {
      const method = fp[fp.length - 1];
      if (FS_IGNORED_METHODS.has(method)) {
        diagnostics.push(diag({ severity: "info", category: "compatibility", code: "FS_WRITE_IGNORED", node,
          message: `fs.${method}() is ignored — Flaude saves and delivers the document automatically.`,
          suggestion: "You can remove this call." }));
      } else {
        diagnostics.push(diag({ category: "unsupported_api", code: "FS_UNSUPPORTED", node,
          message: `fs.${method}() is not available — Flaude scripts run without a file system.`,
          suggestion: "Put the content directly in the script. For images use Buffer.from('<base64 data>', 'base64')." }));
      }
      return;
    }

    // ── Manual export calls ──
    const callee = node.callee;
    if (callee.type !== "MemberExpression" || callee.computed || callee.property.type !== "Identifier") return;
    const prop = callee.property.name;
    const objRef = resolveRef(callee.object, imports);
    if (objRef?.module === "docx" && objRef.imported === "Packer" && PACKER_METHODS.has(prop)) {
      diagnostics.push(diag({ severity: "info", category: "compatibility", code: "MANUAL_EXPORT", node,
        message: `Manual DOCX export (Packer.${prop}) is not needed — Flaude exports the document automatically.`,
        suggestion: "Create the Document normally; you can delete the Packer call." }));
    } else if (prop === "writeFile" && callee.object.type === "MemberExpression" && callee.object.property.name === "xlsx") {
      diagnostics.push(diag({ severity: "info", category: "compatibility", code: "MANUAL_EXPORT", node,
        message: "Manual XLSX export (workbook.xlsx.writeFile) is ignored — Flaude exports the workbook automatically.",
        suggestion: "You can delete this call." }));
    } else if (prop === "writeFile" && callee.object.type === "Identifier" && pptxVars.has(callee.object.name)) {
      diagnostics.push(diag({ severity: "info", category: "compatibility", code: "MANUAL_EXPORT", node,
        message: "Manual PPTX export (pptx.writeFile) is ignored — Flaude exports the presentation automatically.",
        suggestion: "You can delete this call." }));
    }
  });

  return { diagnostics, requires: [...requires], handledRequireCallees, imports, constructed };
}
