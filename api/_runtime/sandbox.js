// Builds the restricted environment user code runs in (inside the child process).
//
//  • a fresh V8 context with ONLY ES built-ins + the document library for the
//    detected format (+ inert shims for require/fs/path/Buffer/console)
//  • no process, no module loader, no timers, no fetch, no eval/Function
//  • the document object is captured by subclassing the library's constructors,
//    so scripts never need to export anything themselves

import vm from "node:vm";
import { posix } from "node:path";
import { Buffer } from "node:buffer";
import {
  FORMAT_LIBS, FS_MODULES, LIB_FORMATS, PACKER_METHODS, SHIM_MODULES, normalizeModuleName,
} from "../_parser/rules.js";

// Names that already exist in every JS context (Math, Object, Date, …) must never
// be overwritten by a library export (docx exports a class called "Math").
const ES_INTRINSICS = new Set(vm.runInNewContext("Object.getOwnPropertyNames(globalThis)"));


// ── cross-realm compatibility ───────────────────────────────────────────────
// Values created by the script (arrays, dates, …) belong to the sandbox's own V8
// realm, so libraries that do `value instanceof Array` would reject them. Teach
// the host built-ins to also accept their cross-realm equivalents. This only ADDS
// accepted values; it does not expose anything to the script.
const OrdinaryHasInstance = Function.prototype[Symbol.hasInstance];
const tagOf = (v) => Object.prototype.toString.call(v);
function acceptCrossRealm(ctor, test) {
  try {
    Object.defineProperty(ctor, Symbol.hasInstance, {
      value: function (v) { return OrdinaryHasInstance.call(this, v) || (this === ctor && v !== null && (typeof v === "object" || typeof v === "function") && test(v)); },
      configurable: false, writable: false,
    });
  } catch { /* already patched */ }
}
export function enableCrossRealmInstanceof() {
  acceptCrossRealm(Object, () => true);
  acceptCrossRealm(Function, (v) => typeof v === "function");
  acceptCrossRealm(Array, (v) => Array.isArray(v));
  acceptCrossRealm(Date, (v) => tagOf(v) === "[object Date]");
  acceptCrossRealm(RegExp, (v) => tagOf(v) === "[object RegExp]");
  acceptCrossRealm(Map, (v) => tagOf(v) === "[object Map]");
  acceptCrossRealm(Set, (v) => tagOf(v) === "[object Set]");
  acceptCrossRealm(Promise, (v) => tagOf(v) === "[object Promise]");
  acceptCrossRealm(Error, (v) => tagOf(v) === "[object Error]");
  acceptCrossRealm(ArrayBuffer, (v) => tagOf(v) === "[object ArrayBuffer]");
  for (const name of ["Uint8Array", "Uint8ClampedArray", "Int8Array", "Uint16Array", "Int16Array", "Uint32Array", "Int32Array", "Float32Array", "Float64Array"]) {
    acceptCrossRealm(globalThis[name], (v) => ArrayBuffer.isView(v) && tagOf(v) === `[object ${name}]`);
  }
}

// ── per-library adapters ────────────────────────────────────────────────────
// Each returns { namespace, exportBuffer() } where `namespace` is what
// require("<lib>") gives the script and `exportBuffer()` yields the final bytes.

async function docxAdapter() {
  const mod = await import("docx");
  const docs = [];
  let explicit = null;
  class FlaudeDocument extends mod.Document {
    constructor(...a) { super(...a); docs.push(this); }
  }
  // Scripts often call Packer.toBuffer(doc): honour it (it tells us which doc to export).
  const Packer = {};
  for (const name of PACKER_METHODS) {
    if (typeof mod.Packer[name] === "function") {
      Packer[name] = (doc, ...rest) => { explicit = doc; return mod.Packer[name](doc, ...rest); };
    }
  }
  const { default: _d, ...rest } = mod;
  const namespace = { ...rest, Document: FlaudeDocument, Packer };
  // Handy alignment / heading shorthands so scripts don't have to define them.
  const A = mod.AlignmentType, H = mod.HeadingLevel;
  const shorthands = {
    J: A.JUSTIFIED, C: A.CENTER, L: A.LEFT, R: A.RIGHT, D: A.DISTRIBUTE,
    H1: H.HEADING_1, H2: H.HEADING_2, H3: H.HEADING_3, H4: H.HEADING_4, H5: H.HEADING_5, H6: H.HEADING_6,
  };
  return {
    namespace, globals: { ...namespace, ...shorthands },
    async exportBuffer() {
      const doc = explicit ?? docs[docs.length - 1];
      return doc ? Buffer.from(await mod.Packer.toBuffer(doc)) : null;
    },
  };
}

async function pptxAdapter() {
  const mod = await import("pptxgenjs");
  const PptxGenJS = mod.default ?? mod;
  const decks = [];
  class FlaudePptx extends PptxGenJS {
    constructor(...a) { super(...a); decks.push(this); }
    writeFile() { return Promise.resolve("flaude"); } // delivery is Flaude's job
  }
  return {
    namespace: FlaudePptx, globals: { PptxGenJS: FlaudePptx },
    async exportBuffer() {
      const deck = decks[decks.length - 1];
      return deck ? Buffer.from(await deck.write({ outputType: "nodebuffer" })) : null;
    },
  };
}

async function xlsxAdapter() {
  const mod = await import("exceljs");
  const ExcelJS = mod.default ?? mod;
  const books = [];
  class FlaudeWorkbook extends ExcelJS.Workbook {
    constructor(...a) {
      super(...a);
      books.push(this);
      this.xlsx.writeFile = async () => {}; // delivery is Flaude's job
    }
  }
  const namespace = { ...ExcelJS, Workbook: FlaudeWorkbook };
  return {
    namespace, globals: { ExcelJS: namespace, Workbook: FlaudeWorkbook },
    async exportBuffer() {
      const wb = books[books.length - 1];
      return wb ? Buffer.from(await wb.xlsx.writeBuffer()) : null;
    },
  };
}

async function pdfAdapter() {
  const mod = await import("pdf-lib");
  const created = [], loaded = [];
  class FlaudePDFDocument extends mod.PDFDocument {
    static async create(...a) { const d = await super.create(...a); created.push(d); return d; }
    static async load(...a) { const d = await super.load(...a); loaded.push(d); return d; }
  }
  const { default: _d, ...rest } = mod;
  const namespace = { ...rest, PDFDocument: FlaudePDFDocument };
  return {
    namespace, globals: { ...namespace, PDFLib: namespace },
    async exportBuffer() {
      const d = created[0] ?? loaded[0];
      return d ? Buffer.from(await d.save()) : null;
    },
  };
}

const ADAPTERS = { docx: docxAdapter, pptxgenjs: pptxAdapter, exceljs: xlsxAdapter, "pdf-lib": pdfAdapter };

// ── inert shims for Node-style scripts ──────────────────────────────────────
function makeFsShim() {
  const ok = (...args) => { const cb = args[args.length - 1]; if (typeof cb === "function") cb(null); };
  const okAsync = async () => undefined;
  const methods = {
    writeFileSync() {}, appendFileSync() {}, mkdirSync() {}, existsSync: () => false,
    writeFile: ok, appendFile: ok, mkdir: ok,
    promises: { writeFile: okAsync, appendFile: okAsync, mkdir: okAsync },
  };
  const unsupported = (name) => () => { throw new Error(`fs.${name}() is not available: Flaude scripts run without a file system.`); };
  const make = (t) => new Proxy(t, {
    get: (target, p) => (typeof p === "symbol" ? undefined : Object.hasOwn(target, p) ? target[p] : unsupported(String(p))),
  });
  const shim = make(methods);
  return { fs: shim, fsPromises: make(methods.promises) };
}

const pathShim = Object.freeze({
  sep: "/", delimiter: ":",
  join: posix.join, basename: posix.basename, dirname: posix.dirname, extname: posix.extname,
  normalize: posix.normalize, isAbsolute: posix.isAbsolute, parse: posix.parse, format: posix.format,
  resolve: (...p) => posix.resolve("/", ...p),
  relative: (a, b) => posix.relative(posix.resolve("/", a), posix.resolve("/", b)),
});

const SETUP = `
const noop = () => {};
globalThis.console = Object.freeze({ log: noop, info: noop, warn: noop, error: noop, debug: noop, trace: noop,
  table: noop, dir: noop, group: noop, groupEnd: noop, time: noop, timeEnd: noop });
globalThis.module = { exports: {} };
globalThis.exports = globalThis.module.exports;
globalThis.__dirname = "/";
globalThis.__filename = "/script.js";
`;

export async function buildSandbox({ format, requires = [] }) {
  const primaryLib = FORMAT_LIBS[format];
  const libs = new Set([primaryLib, ...requires.filter((r) => Object.hasOwn(LIB_FORMATS, r))]);
  const adapters = {};
  for (const lib of libs) adapters[lib] = await ADAPTERS[lib]();

  const { fs, fsPromises } = makeFsShim();
  const requireShim = (name) => {
    if (typeof name !== "string") throw new Error("require() expects a module name string.");
    const m = normalizeModuleName(name);
    if (Object.hasOwn(adapters, m)) return adapters[m].namespace;
    if (m === "fs") return fs;
    if (m === "fs/promises") return fsPromises;
    if (SHIM_MODULES.has(m)) return pathShim;
    throw new Error(`Module "${name}" is not available in Flaude.`);
  };

  // Plain-null-prototype object backing the context's global.
  const sandbox = Object.create(null);
  for (const [k, v] of Object.entries(adapters[primaryLib].globals)) {
    if (!ES_INTRINSICS.has(k) && k !== "default") sandbox[k] = v;
  }
  for (const [lib, ad] of Object.entries(adapters)) {
    if (lib === primaryLib) continue;
    for (const [k, v] of Object.entries(ad.globals)) if (!ES_INTRINSICS.has(k) && k !== "default" && !(k in sandbox)) sandbox[k] = v;
  }
  sandbox.require = requireShim;
  sandbox.Buffer = Buffer;

  enableCrossRealmInstanceof();
  const context = vm.createContext(sandbox, { name: "flaude-script", codeGeneration: { strings: false, wasm: false } });
  vm.runInContext(SETUP, context);
  return { context, primary: adapters[primaryLib], FS_MODULES };
}
