// Child-process entry point. The parent (runner.js) starts this file with:
//   • Node's permission model: no fs writes, reads only inside the app dir,
//     no child processes, no worker threads, no native addons
//   • a hard heap limit, an EMPTY environment, and a wall-clock kill timer
//
// Protocol: JSON job on stdin  →  one JSON line on stdout. Nothing else is
// ever written, so user code cannot interleave output with the result.

import vm from "node:vm";
import { buildSandbox } from "./sandbox.js";
import { lockdown } from "./lockdown.js";
import { AVAILABLE_GLOBALS_HINT, FORMAT_LABELS, FORMAT_LIBS } from "../_parser/rules.js";

const SCRIPT_NAME = "flaude-script.js";
const WRAP_PREFIX = "(async () => {";          // kept on line 1 so user line numbers stay exact
const WRAP_SUFFIX = "\n})()";
const SYNC_TIMEOUT_MS = Number(process.env.FLAUDE_SYNC_TIMEOUT_MS) || 5000;
const ASYNC_TIMEOUT_MS = Number(process.env.FLAUDE_ASYNC_TIMEOUT_MS) || 7000;
const APP_ROOT = process.env.FLAUDE_APP_ROOT || "";

let stage = "setup";
let format = "docx";

// ── output ──────────────────────────────────────────────────────────────────
let emitted = false;
function emit(obj) {
  if (emitted) return;
  emitted = true;
  process.stdout.write(JSON.stringify(obj) + "\n", () => process.exit(0));
}

function readStdin() {
  return new Promise((resolve, reject) => {
    const chunks = [];
    process.stdin.on("data", (c) => chunks.push(c));
    process.stdin.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    process.stdin.on("error", reject);
  });
}

// ── error shaping (never leaks stack traces or server paths) ───────────────
function safeString(v, max = 500) {
  let s;
  try { s = typeof v === "string" ? v : String(v); } catch { s = "Unknown error"; }
  if (APP_ROOT) s = s.split(APP_ROOT).join("<app>");
  s = s.replace(/node:internal\/\S+/g, "<internal>").replace(/file:\/\/\S+/g, "<file>");
  return s.length > max ? s.slice(0, max) + "…" : s;
}

function userLocation(err) {
  let stack = "";
  try { stack = typeof err?.stack === "string" ? err.stack : ""; } catch {}
  const m = new RegExp(`${SCRIPT_NAME.replace(".", "\\.")}:(\\d+):(\\d+)`).exec(stack);
  if (!m) return {};
  const line = Number(m[1]);
  return { line, column: line === 1 ? Math.max(1, Number(m[2]) - WRAP_PREFIX.length) : Number(m[2]) };
}

function describeError(err) {
  const label = FORMAT_LABELS[format];
  let name = "Error", message = "The script failed.";
  try {
    name = typeof err?.name === "string" ? err.name : "Error";
    message = safeString(err?.message ?? err);
  } catch {}
  const loc = userLocation(err);

  if (err?.code === "FLAUDE_TIMEOUT" || /Script execution timed out/i.test(message)) {
    return { category: "execution", code: "TIMEOUT", message: "The script took too long to run.",
      suggestion: "Remove infinite loops and reduce the amount of content generated in loops.", ...loc };
  }
  const base = { category: "execution", code: stage === "exporting" ? "EXPORT_ERROR" : "RUNTIME_ERROR", ...loc };
  if (stage === "exporting") {
    return { ...base, message: `The ${label} document was built but could not be exported: ${message}`,
      suggestion: "Check required properties — e.g. every table row needs at least one cell, and values must have the types the library expects." };
  }
  const notDefined = /^(\w+) is not defined$/.exec(message);
  if (name === "ReferenceError" && notDefined) {
    return { ...base, message: `ReferenceError: ${message}`,
      suggestion: `"${notDefined[1]}" isn't defined. Check the spelling, or declare it. Available for ${label} scripts: ${AVAILABLE_GLOBALS_HINT[format]}.` };
  }
  if (/is not a constructor/.test(message)) {
    return { ...base, message: `${name}: ${message}`, suggestion: `Check the class name against the ${FORMAT_LIBS[format]} documentation.` };
  }
  if (/is not a function/.test(message)) {
    return { ...base, message: `${name}: ${message}`, suggestion: `Check the method name against the ${FORMAT_LIBS[format]} documentation.` };
  }
  return { ...base, message: name === "Error" ? message : `${name}: ${message}` };
}

process.on("uncaughtException", (e) => emit({ ok: false, error: describeError(e) }));
process.on("unhandledRejection", (e) => emit({ ok: false, error: describeError(e) }));

// ── main ────────────────────────────────────────────────────────────────────
async function main() {
  const job = JSON.parse(await readStdin());
  format = job.format;

  const { context, primary } = await buildSandbox({ format, requires: job.requires });
  lockdown();

  stage = "building";
  const script = new vm.Script(WRAP_PREFIX + job.code + WRAP_SUFFIX, { filename: SCRIPT_NAME });
  const running = script.runInContext(context, { timeout: SYNC_TIMEOUT_MS, displayErrors: false });

  let timer;
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => reject(Object.assign(new Error("timeout"), { code: "FLAUDE_TIMEOUT" })), ASYNC_TIMEOUT_MS);
  });
  await Promise.race([running, deadline]);
  clearTimeout(timer);

  stage = "exporting";
  const buffer = await primary.exportBuffer();
  if (!buffer) {
    return emit({ ok: false, error: {
      category: "execution", code: "NO_DOCUMENT",
      message: `The script ran, but no ${FORMAT_LABELS[format]} document was created.`,
      suggestion: `Create one, e.g. ${{
        docx: "const doc = new Document({ sections: [...] });", pptx: "const pptx = new PptxGenJS();",
        xlsx: "const workbook = new ExcelJS.Workbook();", pdf: "const pdfDoc = await PDFDocument.create();",
      }[format]}` } });
  }
  emit({ ok: true, format, data: buffer.toString("base64") });
}

main().catch((e) => emit({ ok: false, error: describeError(e) }));
