// Runs one job in a short-lived, locked-down child process.
//
// Why a process and not just a JS sandbox? A JS-level sandbox (vm2, node:vm, …)
// shares the host's memory and privileges; a bug in it is a full compromise.
// A separate OS process, started with Node's permission model, an empty
// environment, a heap cap and a kill timer, keeps the main server out of reach
// even if the script somehow escaped the JS sandbox.
//
// Swap this file's `runInSandbox` for an HTTP call to a container worker to get
// container-level isolation later; nothing else in the app needs to change.

import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { config } from "../_lib/config.js";

const HERE = dirname(fileURLToPath(import.meta.url));
export const APP_ROOT = resolve(HERE, "../..");
const WORKER = resolve(HERE, "worker.js");

let permissionFlag; // undefined = not probed yet, null = unsupported
function detectPermissionFlag() {
  if (permissionFlag !== undefined) return permissionFlag;
  permissionFlag = null;
  for (const flag of ["--permission", "--experimental-permission"]) {
    const r = spawnSync(process.execPath, [flag, "--no-warnings", "-e", "0"], { stdio: "ignore", timeout: 5000 });
    if (r.status === 0) { permissionFlag = flag; break; }
  }
  return permissionFlag;
}

export function sandboxFlags() {
  const permission = detectPermissionFlag();
  if (!permission && !config.runner.allowUnsafeRuntime) {
    const e = new Error("Isolation is unavailable: this Node.js build lacks the permission model.");
    e.code = "SANDBOX_UNAVAILABLE";
    throw e;
  }
  return [
    ...(permission ? [permission, `--allow-fs-read=${APP_ROOT}`] : []), // no write / child-process / worker / addon grants
    `--max-old-space-size=${config.runner.memoryMb}`,
    "--disallow-code-generation-from-strings",
    "--no-warnings",
  ];
}

export class RunnerError extends Error {
  constructor(status, error) { super(error.message); this.status = status; this.error = error; }
}

let active = 0;

export async function runInSandbox({ code, format, requires }) {
  const { timeoutMs, maxOutputBytes, maxConcurrent } = config.runner;
  let flags;
  try { flags = sandboxFlags(); }
  catch (e) {
    console.error("[flaude] sandbox unavailable:", e.message);
    throw new RunnerError(503, { category: "internal", code: "SANDBOX_UNAVAILABLE",
      message: "The secure runner is unavailable on this server, so scripts cannot be executed right now." });
  }
  if (active >= maxConcurrent) {
    throw new RunnerError(503, { category: "limit", code: "BUSY",
      message: "The server is busy generating other documents.", suggestion: "Try again in a few seconds." });
  }

  active++;
  try {
    return await new Promise((resolveRun, rejectRun) => {
      const child = spawn(process.execPath, [...flags, WORKER], {
        cwd: APP_ROOT,
        env: { FLAUDE_APP_ROOT: APP_ROOT }, // nothing else: no secrets, no PATH, no tokens
        stdio: ["pipe", "pipe", "pipe"],
        windowsHide: true,
      });

      let out = [], outBytes = 0, errTail = "", settled = false;
      const done = (fn, v) => { if (settled) return; settled = true; clearTimeout(killer); try { child.kill("SIGKILL"); } catch {} fn(v); };

      const killer = setTimeout(() => done(rejectRun, new RunnerError(422, {
        category: "execution", code: "TIMEOUT", message: `The script took longer than ${Math.round(timeoutMs / 1000)} seconds and was stopped.`,
        suggestion: "Remove infinite loops and reduce the amount of content generated in loops." })), timeoutMs);

      child.stdout.on("data", (c) => {
        outBytes += c.length;
        if (outBytes > maxOutputBytes) {
          return done(rejectRun, new RunnerError(413, { category: "limit", code: "OUTPUT_TOO_LARGE",
            message: "The generated document is too large.", suggestion: "Reduce the number of pages/rows or the size of embedded images." }));
        }
        out.push(c);
      });
      child.stderr.on("data", (c) => { errTail = (errTail + c.toString()).slice(-2000); }); // logged server-side only
      child.on("error", (e) => done(rejectRun, e));
      child.on("close", (exitCode, signal) => {
        if (settled) return;
        const text = Buffer.concat(out).toString("utf8").trim();
        if (text) {
          try {
            const msg = JSON.parse(text.split("\n").pop());
            if (msg.ok) return done(resolveRun, { ok: true, format: msg.format, buffer: Buffer.from(msg.data, "base64") });
            return done(resolveRun, { ok: false, error: msg.error });
          } catch { /* fall through */ }
        }
        console.error(`[flaude] worker died (exit=${exitCode} signal=${signal}): ${errTail.slice(-500)}`);
        const oom = /heap out of memory|allocation failed/i.test(errTail);
        done(rejectRun, new RunnerError(oom ? 422 : 500, oom
          ? { category: "execution", code: "MEMORY_LIMIT", message: "The script used too much memory and was stopped.",
              suggestion: "Generate less content at once (fewer rows/pages/images)." }
          : { category: "internal", code: "WORKER_FAILED", message: "The document runner stopped unexpectedly." }));
      });

      child.stdin.on("error", () => {}); // child may exit before reading
      child.stdin.end(JSON.stringify({ code, format, requires }));
    });
  } finally {
    active--;
  }
}
