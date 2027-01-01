import "./env-handler.js"; // must be first: config is read when the handler module loads
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import handler from "../api/generate.js";

function call({ method = "POST", body, headers = {}, ip = "203.0.113.7" } = {}) {
  const req = { method, body, headers: { host: "flaude.example", "x-real-ip": ip, ...headers }, socket: {} };
  const res = { statusCode: 200, headers: {}, body: undefined,
    setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, status(c) { this.statusCode = c; return this; },
    json(o) { this.body = o; return this; }, send(b) { this.body = b; return this; }, end() { return this; } };
  return handler(req, res).then(() => res);
}
const DOCX = `const doc = new Document({ sections: [{ children: [new Paragraph("hi")] }] });`;

test("success: binary file + format header + notices for AI-style code", async () => {
  const r = await call({ ip: "10.0.0.1", body: { code: `const { Document, Packer, Paragraph } = require("docx");\n${DOCX.replace("const doc", "const doc")}\nPacker.toBuffer(doc);`, filename: "My Report.docx" } });
  assert.equal(r.statusCode, 200, JSON.stringify(r.body));
  assert.equal(r.headers["x-flaude-format"], "docx");
  assert.match(r.headers["content-disposition"], /filename="My_Report\.docx"/);
  assert.equal(r.headers["cache-control"], "no-store");
  const notices = JSON.parse(Buffer.from(r.headers["x-flaude-notices"], "base64").toString());
  assert.ok(notices.some((n) => n.code === "MANUAL_EXPORT"));
  assert.equal(r.body.subarray(0, 2).toString(), "PK");
});

test("errors use the structured shape: category, message, line, column, suggestion", async () => {
  const r = await call({ ip: "10.0.0.2", body: { code: `const a = 1;\nprocess.exit(1);\n${DOCX}` } });
  assert.equal(r.statusCode, 400);
  assert.equal(r.body.success, false);
  assert.deepEqual(Object.keys(r.body.error).sort(), ["category", "code", "column", "line", "message", "suggestion"]);
  assert.equal(r.body.error.category, "security");
  assert.equal(r.body.error.line, 2);
  assert.ok(Array.isArray(r.body.diagnostics));
});

test("runtime errors never leak stack traces or server paths", async () => {
  const r = await call({ ip: "10.0.0.3", body: { code: `${DOCX}\nnull.boom;` } });
  assert.equal(r.statusCode, 422);
  const text = JSON.stringify(r.body);
  assert.ok(!/node_modules|\/home\/|at .*\(.*:\d+:\d+\)/.test(text), text);
});

test("input validation", async () => {
  assert.equal((await call({ ip: "10.0.0.4", body: {} })).body.error.code, "NO_CODE");
  assert.equal((await call({ ip: "10.0.0.4", body: { code: "x".repeat(60 * 1024) } })).statusCode, 413);
  assert.equal((await call({ ip: "10.0.0.4", body: { code: DOCX, format: "exe" } })).body.error.code, "INVALID_FORMAT");
  assert.equal((await call({ ip: "10.0.0.4", method: "GET" })).statusCode, 405);
});

test("CORS: same origin and listed origins allowed; others rejected; no wildcard", async () => {
  const foreign = await call({ ip: "10.0.0.5", body: { code: DOCX }, headers: { origin: "https://evil.example" } });
  assert.equal(foreign.statusCode, 403);
  assert.equal(foreign.headers["access-control-allow-origin"], undefined);

  const listed = await call({ ip: "10.0.0.5", method: "OPTIONS", headers: { origin: "https://flaude.example" } });
  assert.equal(listed.statusCode, 204);
  assert.equal(listed.headers["access-control-allow-origin"], "https://flaude.example");
  assert.equal(listed.headers["access-control-allow-methods"], "POST, OPTIONS");

  const dev = await call({ ip: "10.0.0.5", method: "OPTIONS", headers: { origin: "http://localhost:5173", host: "localhost:3001" } });
  assert.equal(dev.statusCode, 204, "dev origin allowed in development");
});

test("CORS in production: only configured origins; wildcard and localhost are ignored", () => {
  const r = spawnSync(process.execPath, ["--input-type=module", "-e",
    `import { config } from "${process.cwd()}/api/_lib/config.js"; console.log(JSON.stringify([...config.allowedOrigins]));`],
    { env: { ...process.env, NODE_ENV: "production", ALLOWED_ORIGINS: "https://app.example, * ,http://localhost:5173" }, encoding: "utf8" });
  assert.deepEqual(JSON.parse(r.stdout.trim()), ["https://app.example"]);
  assert.match(r.stderr, /Ignoring unsafe ALLOWED_ORIGINS/);
});

test("rate limit returns 429 with Retry-After, per client", async () => {
  const ip = "198.51.100.9";
  const codes = [];
  for (let i = 0; i < 6; i++) codes.push((await call({ ip, body: { code: "x" } })).statusCode); // cheap 400s still count
  assert.deepEqual(codes.slice(0, 4), [400, 400, 400, 400]);
  assert.deepEqual(codes.slice(4), [429, 429]);
  const limited = await call({ ip, body: { code: "x" } });
  assert.ok(Number(limited.headers["retry-after"]) > 0);
  assert.equal(limited.body.error.category, "limit");
  assert.equal((await call({ ip: "198.51.100.10", body: { code: "x" } })).statusCode, 400, "other clients unaffected");
});

test("shared store: Upstash counter is used when configured, falls back if unreachable", async () => {
  const r = spawnSync(process.execPath, ["--input-type=module", "-e", `
    const calls = [];
    globalThis.fetch = async (url, init) => { calls.push({ url, body: JSON.parse(init.body) }); if (url.includes("down")) throw new Error("boom"); return { ok: true, json: async () => [{ result: calls.length }, { result: 1 }] }; };
    const { checkRateLimit } = await import("${process.cwd()}/api/_middleware/rateLimit.js");
    const req = { headers: { "x-real-ip": "1.2.3.4" }, socket: {} };
    const a = await checkRateLimit(req), b = await checkRateLimit(req), c = await checkRateLimit(req);
    console.log(JSON.stringify({ n: calls.length, cmd: calls[0].body[0][0], exp: calls[0].body[1][0], keyHasNoRawIp: !calls[0].body[0][1].includes("1.2.3.4"), limited: [a.limited, b.limited, c.limited] }));
    `],
    { env: { ...process.env, UPSTASH_REDIS_REST_URL: "https://eu-up.example", UPSTASH_REDIS_REST_TOKEN: "t", RATE_LIMIT_MAX: "2" }, encoding: "utf8" });
  const out = JSON.parse(r.stdout.trim());
  assert.equal(out.n, 3); assert.equal(out.cmd, "INCR"); assert.equal(out.exp, "EXPIRE");
  assert.equal(out.keyHasNoRawIp, true);
  assert.deepEqual(out.limited, [false, false, true]);

  const down = spawnSync(process.execPath, ["--input-type=module", "-e", `
    globalThis.fetch = async () => { throw new Error("down"); };
    const { checkRateLimit } = await import("${process.cwd()}/api/_middleware/rateLimit.js");
    const req = { headers: { "x-real-ip": "5.6.7.8" }, socket: {} };
    const r = []; for (let i = 0; i < 3; i++) r.push((await checkRateLimit(req)).limited);
    console.log(JSON.stringify(r));`],
    { env: { ...process.env, UPSTASH_REDIS_REST_URL: "https://down.example", UPSTASH_REDIS_REST_TOKEN: "t", RATE_LIMIT_MAX: "2" }, encoding: "utf8" });
  assert.deepEqual(JSON.parse(down.stdout.trim()), [false, false, true], "in-memory fallback still limits");
});
