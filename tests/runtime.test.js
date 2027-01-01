// These tests BYPASS the static scanner on purpose: they prove the runtime
// isolation holds even if a malicious script got past it.
import "./env-runtime.js"; // must be first: config is read when the runner module loads
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { runInSandbox, sandboxFlags, APP_ROOT } from "../api/_runtime/runner.js";
import { generate } from "../api/_lib/pipeline.js";
import { SAMPLES } from "../frontend/src/components/Samples/samples.js";

const run = (code, format = "docx", requires = []) => runInSandbox({ code, format, requires });
const DOC = `const doc = new Document({ sections: [{ children: [new Paragraph("x")] }] });`;

// ── the shipped samples really produce valid files ─────────────────────────
for (const s of SAMPLES) {
  test(`sample runs end-to-end: ${s.id}`, async () => {
    const r = await generate({ code: s.code });
    assert.equal(r.ok, true, r.error && JSON.stringify(r.error));
    assert.equal(r.format, s.format);
    const magic = r.buffer.subarray(0, 4).toString("latin1");
    assert.equal(magic, s.format === "pdf" ? "%PDF" : "PK\u0003\u0004", "valid file signature");
  });
}

// ── process-level isolation (the real security boundary) ───────────────────
test("child process flags deny fs write / read-outside-app / exec / workers; env is empty of secrets", () => {
  const probe = `
    const fs = require("fs"), out = {};
    const t = (k, f) => { try { f(); out[k] = "ALLOWED"; } catch (e) { out[k] = e.code; } };
    t("write", () => fs.writeFileSync("/tmp/flaude-probe", "x"));
    t("readOutside", () => fs.readFileSync("/etc/passwd"));
    t("exec", () => require("child_process").execSync("id"));
    t("worker", () => new (require("worker_threads").Worker)("1", { eval: true }));
    t("binding", () => process.binding("fs"));
    t("eval", () => eval("1"));
    out.env = Object.keys(process.env);
    console.log(JSON.stringify(out));`;
  const r = spawnSync(process.execPath, [...sandboxFlags(), "-e", probe], { cwd: APP_ROOT, env: { FLAUDE_APP_ROOT: APP_ROOT }, encoding: "utf8" });
  const out = JSON.parse(r.stdout.trim().split("\n").pop());
  assert.equal(out.write, "ERR_ACCESS_DENIED");
  assert.equal(out.readOutside, "ERR_ACCESS_DENIED");
  assert.equal(out.exec, "ERR_ACCESS_DENIED");
  assert.equal(out.worker, "ERR_ACCESS_DENIED");
  assert.equal(out.binding, "ERR_ACCESS_DENIED");
  assert.equal(out.eval, undefined, "eval blocked (EvalError has no code)");
  assert.deepEqual(out.env, ["FLAUDE_APP_ROOT"]);
});

// ── escape attempts with the scanner bypassed ──────────────────────────────
test("no process / require / globalThis inside the script", async () => {
  for (const probe of ["process.exit(0)", "require('child_process')", "globalThis.process.env", "fetch('http://example.com')", "setTimeout(()=>{},1)"]) {
    const r = await run(`${probe};\n${DOC}`);
    assert.equal(r.ok, false, `${probe} must fail`);
  }
});
test("constructor-chain escape via a host class cannot compile code", async () => {
  const r = await run(`const k = ["constr", "uctor"].join("");\nconst F = Paragraph[k];\nconst p = F("return process")();\n${DOC}`);
  assert.equal(r.ok, false);
  assert.match(r.error.message, /code generation|not a function|disabled/i);
});
test("post-escape hardening: network, DNS, fetch and Error.prepareStackTrace are all denied", () => {
  const probe = `
    import { lockdown } from ${JSON.stringify(APP_ROOT + "/api/_runtime/lockdown.js")};
    import net from "node:net"; import http from "node:http"; import dns from "node:dns";
    lockdown();
    const out = {}; const t = (k, f) => { try { const v = f(); out[k] = v === undefined ? "blocked(undefined)" : "ALLOWED"; } catch (e) { out[k] = /disabled/.test(e.message) ? "blocked" : "blocked(" + e.constructor.name + ")"; } };
    t("net.connect", () => net.connect(80, "127.0.0.1"));
    t("socket.connect", () => new net.Socket().connect(80, "127.0.0.1"));
    t("http.get", () => http.get("http://127.0.0.1"));
    t("dns.lookup", () => dns.lookup("example.com", () => {}));
    t("fetch", () => globalThis.fetch && globalThis.fetch("http://127.0.0.1"));
    t("prepareStackTrace", () => { "use strict"; Error.prepareStackTrace = () => 1; });
    console.log(JSON.stringify(out));`;
  const r = spawnSync(process.execPath, [...sandboxFlags(), "--input-type=module", "-e", probe], { cwd: APP_ROOT, env: { FLAUDE_APP_ROOT: APP_ROOT }, encoding: "utf8" });
  const out = JSON.parse(r.stdout.trim().split("\n").pop());
  for (const [k, v] of Object.entries(out)) assert.ok(v.startsWith("blocked"), `${k} → ${v}`);
});

// ── resource limits: the server survives, the user gets a clear error ──────
test("infinite loop is killed with a timeout error", async () => {
  const t = Date.now();
  const r = await run(`while (true) {}\n${DOC}`).catch((e) => ({ ok: false, error: e.error }));
  assert.equal(r.ok, false);
  assert.equal(r.error.code, "TIMEOUT");
  assert.ok(Date.now() - t < 4500, "killed by the 2.5s wall-clock limit, not the 5s VM limit");
});
test("memory bomb is stopped", async () => {
  const r = await run(`const a = []; while (true) a.push(new Array(1e6).fill(1));\n${DOC}`).catch((e) => ({ ok: false, error: e.error }));
  assert.equal(r.ok, false);
  assert.ok(["MEMORY_LIMIT", "TIMEOUT"].includes(r.error.code), r.error.code);
});
test("concurrency cap returns BUSY instead of piling up processes", async () => {
  const slow = `await new Promise(() => {});\n${DOC}`; // never finishes → killed by timer
  const jobs = [run(slow), run(slow), run(slow)].map((p) => p.catch((e) => e.error));
  const codes = (await Promise.all(jobs)).map((e) => e.code);
  assert.ok(codes.includes("BUSY"), JSON.stringify(codes));
});

// ── helpful runtime errors (no stack traces, no server paths) ──────────────
test("runtime errors report the user's line and column, with a suggestion", async () => {
  const r = await run(`const a = 1;\n  foo();\n${DOC}`);
  assert.equal(r.ok, false);
  assert.equal(r.error.code, "RUNTIME_ERROR");
  assert.deepEqual([r.error.line, r.error.column], [2, 3]);
  assert.match(r.error.suggestion, /isn't defined/);
  assert.ok(!JSON.stringify(r.error).includes(APP_ROOT), "no server paths");
  assert.ok(!("stack" in r.error));
});
test("a script that creates nothing says so", async () => {
  const r = await run(`const x = 1;`);
  assert.equal(r.error.code, "NO_DOCUMENT");
});

// ── compatibility shims behave ─────────────────────────────────────────────
test("Node-style output code is harmless: Packer + fs.writeFile + __dirname + path", async () => {
  const code = `
    const { Document, Packer, Paragraph } = require("docx");
    const fs = require("fs"); const path = require("path");
    const doc = new Document({ sections: [{ children: [new Paragraph("hi")] }] });
    Packer.toBuffer(doc).then((buf) => { fs.writeFileSync(path.join(__dirname, "out.docx"), buf); });
    await Packer.toBuffer(doc);`;
  const r = await generate({ code });
  assert.equal(r.ok, true, JSON.stringify(r.error));
  assert.ok(r.diagnostics.some((d) => d.code === "MANUAL_EXPORT"));
});
test("document text containing 'process', 'global', \"require('fs')\" is preserved", async () => {
  const r = await generate({ code: `const doc = new Document({ sections: [{ children: [
    new Paragraph("The process of data collection"), new Paragraph("require('fs') is just text here")] }] });` });
  assert.equal(r.ok, true, JSON.stringify(r.error));
});
test("explicit format override resolves ambiguity", async () => {
  const code = `${DOC}\nconst wb = new ExcelJS.Workbook(); wb.addWorksheet("s");`;
  assert.equal((await generate({ code })).status, 400);
  const r = await generate({ code, format: "docx" });
  assert.equal(r.ok, true, JSON.stringify(r.error));
});
