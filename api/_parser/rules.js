// Shared rule definitions. Pure data + tiny helpers — no Node.js APIs — so the
// SAME rules run in the browser (instant feedback) and on the server (authoritative).

export const FORMATS = ["docx", "pptx", "xlsx", "pdf"];
export const FORMAT_LABELS = { docx: "DOCX", pptx: "PPTX", xlsx: "XLSX", pdf: "PDF" };
export const FORMAT_LIBS = { docx: "docx", pptx: "pptxgenjs", xlsx: "exceljs", pdf: "pdf-lib" };
export const LIB_FORMATS = { docx: "docx", pptxgenjs: "pptx", exceljs: "xlsx", "pdf-lib": "pdf" };

export const FS_MODULES = new Set(["fs", "fs/promises"]);
export const SHIM_MODULES = new Set(["path"]);

// fs calls Flaude accepts and ignores (Flaude delivers the file itself).
export const FS_IGNORED_METHODS = new Set([
  "writeFileSync", "writeFile", "appendFileSync", "appendFile",
  "mkdirSync", "mkdir", "existsSync",
]);
export const PACKER_METHODS = new Set(["toBuffer", "toBase64String", "toBlob", "toString", "toStream"]);

export function normalizeModuleName(name) {
  return String(name).startsWith("node:") ? String(name).slice(5) : String(name);
}
export const isLibModule = (m) => Object.hasOwn(LIB_FORMATS, m);
export const isAllowedModule = (m) => isLibModule(m) || FS_MODULES.has(m) || SHIM_MODULES.has(m);

// Names that, when used WITHOUT an import, still identify a library (used for
// format detection + compatibility notices).
export const GLOBAL_REFS = {
  Document: { module: "docx", imported: "Document" },
  Packer: { module: "docx", imported: "Packer" },
  PptxGenJS: { module: "pptxgenjs", imported: "*" },
  ExcelJS: { module: "exceljs", imported: "*" },
  Workbook: { module: "exceljs", imported: "Workbook" },
  PDFDocument: { module: "pdf-lib", imported: "PDFDocument" },
  PDFLib: { module: "pdf-lib", imported: "*" },
};
for (const n of ["Paragraph", "TextRun", "Table", "TableRow", "TableCell", "ImageRun", "Header", "Footer", "PageNumber", "ExternalHyperlink", "TabStopType"]) {
  GLOBAL_REFS[n] = { module: "docx", imported: n };
}

const NODE_INTERNALS = {
  reason: "Node.js internals are not available",
  suggestion: "Flaude runs scripts in an isolated environment with no access to the host. Remove this reference — document-building code does not need it.",
};
const NETWORK = {
  reason: "Network access is not available",
  suggestion: "Flaude scripts cannot make network requests. Put the data your document needs directly in the script.",
};
const CODEGEN = {
  reason: "Dynamic code execution is not allowed",
  suggestion: "Remove eval()/Function and write the logic as normal code.",
};
const TIMERS = {
  reason: "Timers are not available",
  suggestion: "Scripts run once from top to bottom. Use async/await instead of setTimeout/setInterval.",
};
const INTROSPECTION = {
  reason: "Low-level introspection is not allowed",
  suggestion: "Remove this reference; use the document library's normal API instead.",
};

export const RESTRICTED_GLOBALS = {
  process: NODE_INTERNALS, global: NODE_INTERNALS, globalThis: NODE_INTERNALS,
  require: { reason: "require() may only be called with a literal module name", suggestion: 'Use a plain call such as require("docx"), or remove it — the libraries are already available.' },
  eval: CODEGEN, Function: CODEGEN, AsyncFunction: CODEGEN, GeneratorFunction: CODEGEN,
  Reflect: INTROSPECTION, Proxy: INTROSPECTION, WebAssembly: INTROSPECTION,
  SharedArrayBuffer: INTROSPECTION, Atomics: INTROSPECTION,
  fetch: NETWORK, XMLHttpRequest: NETWORK, WebSocket: NETWORK, EventSource: NETWORK, Worker: NETWORK,
  setTimeout: TIMERS, setInterval: TIMERS, setImmediate: TIMERS,
  clearTimeout: TIMERS, clearInterval: TIMERS, clearImmediate: TIMERS, queueMicrotask: TIMERS,
};

export const FORBIDDEN_PROPERTIES = {
  constructor: INTROSPECTION, __proto__: INTROSPECTION,
  __defineGetter__: INTROSPECTION, __defineSetter__: INTROSPECTION,
  __lookupGetter__: INTROSPECTION, __lookupSetter__: INTROSPECTION,
  prepareStackTrace: INTROSPECTION, captureStackTrace: INTROSPECTION,
  caller: INTROSPECTION, callee: INTROSPECTION,
};

export const UNSUPPORTED_MODULE_HINTS = {
  child_process: "Flaude cannot start processes.",
  http: "Flaude scripts have no network access.", https: "Flaude scripts have no network access.",
  net: "Flaude scripts have no network access.", axios: "Flaude scripts have no network access.",
  "node-fetch": "Flaude scripts have no network access.",
  os: "Flaude scripts cannot inspect the host system.",
  worker_threads: "Flaude cannot start threads.", cluster: "Flaude cannot start processes.",
  vm: "Nested code execution is not allowed.",
};

export const AVAILABLE_GLOBALS_HINT = {
  docx: "everything exported by the docx package (Document, Paragraph, TextRun, Table, …), Packer, and the shorthands J, C, L, R (alignment) and H1–H6 (headings)",
  pptx: "PptxGenJS",
  xlsx: "ExcelJS and Workbook",
  pdf: "everything exported by pdf-lib (PDFDocument, rgb, StandardFonts, PageSizes, degrees, …) and PDFLib",
};
