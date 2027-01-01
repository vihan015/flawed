# ⌬ Flaude

**Paste the JavaScript an AI wrote. Get the document.** PDF · DOCX · PPTX · XLSX.

Flaude runs scripts built on `docx`, `pptxgenjs`, `exceljs` and `pdf-lib` in an isolated,
short-lived process and streams the file back. Nothing is ever stored.

---

## Quick start

```bash
npm run install:all     # root + frontend dependencies
npm run dev             # API → :3001   frontend → :5173
npm test                # 59 tests: analysis, isolation, HTTP layer
```

Requires **Node 22+** (the runner uses Node's permission model).

---

## How a script is processed

```
User submits JavaScript
  │
  ├─ 1. Parse ............ Acorn; syntax errors get line + column
  ├─ 2. Compatibility .... understands AI-style code (require / import / Packer / fs)
  ├─ 3. Security scan .... AST-based; scopes, aliases, destructuring, computed keys
  ├─ 4. Format detection . from real constructor/API usage, never from text in strings
  │        └─ ambiguous? → clear error; the user picks the format in the toolbar
  ├─ 5. Isolated run ..... child process + permission model + limits  (api/_runtime)
  ├─ 6. Automatic export . Flaude captures the document object and exports it
  └─ 7. Delivery ......... binary response, Cache-Control: no-store
```

Stages 1–4 live in `api/_parser/` and are **shared with the browser**: the editor imports the
same `analyzeCode()` the server runs (via the `@parser` alias), so the two can never disagree.
The frontend check is only for instant feedback — the server re-checks everything.

### Scripts written for plain Node.js just work

```js
const { Document, Packer, Paragraph } = require("docx");   // ℹ not needed — already available
const doc = new Document({ sections: [{ children: [new Paragraph("Hi")] }] });
Packer.toBuffer(doc).then((b) => fs.writeFileSync("out.docx", b));   // ℹ ignored — Flaude exports
```

| Pattern | What Flaude does |
|---|---|
| `require("docx")` / `import … from "docx"` | Accepted. ES imports are rewritten using exact AST ranges (line numbers preserved). |
| `Packer.toBuffer(doc)`, `workbook.xlsx.writeFile()`, `pptx.writeFile()` | Accepted and explained; the document is exported automatically. |
| `fs.writeFileSync(…)` / `writeFile` / `mkdirSync` | Accepted and ignored (an inert shim). |
| `fs.readFileSync(…)`, other fs reads | **Error** with a suggestion (embed data; images via `Buffer.from(b64, "base64")`). |
| `require("axios")`, `child_process`, … | **Error** listing what is available. |
| `process`, `eval`, `fetch`, `.constructor`, … | **Security error** with line/column. |

Nothing is deleted with regular expressions — a removed line could contain logic the document needs.

### Errors are structured

```json
{ "success": false,
  "error": { "category": "security", "code": "RESTRICTED_GLOBAL",
             "message": "Access to \"process\" is not allowed — Node.js internals are not available.",
             "line": 2, "column": 1, "suggestion": "…" },
  "diagnostics": [ … ] }
```

Categories: `syntax`, `security`, `compatibility`, `unsupported_api`, `format`, `execution`, `limit`, `internal`.
Stack traces and server paths are never returned; details go to server logs only.

---

## Security model — read this

**Layers, strongest first:**

1. **OS process boundary** (`api/_runtime/runner.js`). Every job runs in its own child process started with
   Node's permission model: **no file writes, reads only inside the app folder, no child processes,
   no worker threads, no native addons, no `process.binding`**. Its environment is empty (no secrets),
   the heap is capped (`RUNNER_MEMORY_MB`), a wall-clock timer `SIGKILL`s it, output size is capped,
   and concurrent jobs are limited. `--disallow-code-generation-from-strings` blocks `eval`/`Function`
   even in the host realm.
2. **JS context** (`api/_runtime/sandbox.js`). The script runs in a fresh V8 context containing only ES built-ins,
   the library for its format and inert shims — no `process`, timers, `fetch` or module loader.
3. **AST scanner** (`api/_parser/securityScanner.js`). Fast feedback and a first filter. *Not a sandbox.*

`vm2` was removed: it is discontinued and has known sandbox escapes. A same-process JS sandbox is
never treated as the boundary.

**Known limits (be honest with yourself about these):**

- **Network.** Node's permission model has no network switch yet. The runner patches `net`/`http`/`dns`/`fetch`
  in the child as a speed bump, but that only matters after a hypothetical JS-sandbox escape. For a hard
  guarantee, run the worker where egress is blocked (e.g. a container started with `--network none`).
- **Not a container.** The child shares the host kernel. For high-risk/public production, replace
  `runInSandbox()` in `runner.js` with a call to a containerised worker (non-root, read-only FS,
  CPU/memory limits, no network). Nothing else in the app needs to change — that function is the seam.
- Fail-closed: if the platform cannot provide the permission model, the API returns `503 SANDBOX_UNAVAILABLE`
  rather than running code unsandboxed.

---

## Deploy to Vercel (free)

```bash
npm i -g vercel
vercel --prod
```

Set in **Project → Settings → Environment Variables** (see `.env.example`):

| Variable | Why |
|---|---|
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Shared rate limiting (free Upstash tier). Without them limits are per-instance and unreliable on serverless. |
| `RATE_LIMIT_SALT` | Any random string; IPs are hashed with it before use. |
| `ALLOWED_ORIGINS` | Only if another site must call the API. Same-origin (the default) needs nothing. `*` is ignored in production. |

**After the first deploy, run a sample from the Samples page.** The runner depends on the platform's
Node build supporting `--permission`; if it doesn't you will see `SANDBOX_UNAVAILABLE` (safe failure).

## Project structure

```
api/
  generate.js              HTTP handler (Vercel function; also used by local-server.js)
  _parser/                 ← shared with the browser
    analyze.js               entry point: analyzeCode()
    ast.js  rules.js         Acorn parsing, scopes, walk · all rule data
    compatibility.js         AI-style patterns, ESM → script
    securityScanner.js       AST security scan
    formatDetector.js        DOCX/PPTX/XLSX/PDF from real usage
    bindings.js  diagnostics.js
  _runtime/                ← isolation
    runner.js                spawns the locked-down child, limits, kill timer
    worker.js  sandbox.js  lockdown.js
  _middleware/             cors.js · rateLimit.js (Upstash + in-memory fallback)
  _lib/                    config.js · pipeline.js
frontend/                  React + Vite (imports api/_parser via "@parser")
tests/                     node --test
```

## Filling in the landing page

`frontend/src/pages/HomePage.jsx` has three placeholder sections (hero, how it works, use cases),
marked with `// ↓ Fill in … ↓` comments.

MIT License
