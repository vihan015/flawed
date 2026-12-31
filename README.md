# ⌬ Flaude

**Turn JavaScript into documents. PDF · DOCX · PPTX · XLSX.**

Paste a script using `docx`, `pptxgenjs`, `exceljs`, or `pdf-lib` — Flaude runs it in a sandboxed VM server-side and streams the file back. Nothing is ever stored.

---

## Quick Start (Local Dev)

```bash
# 1. Clone and install
git clone https://github.com/your-username/flaude
cd flaude
npm run install:all

# 2. Start both servers
npm run dev
# → API:      http://localhost:3001
# → Frontend: http://localhost:5173
```

That's it. Open `http://localhost:5173`, paste a script, hit Run.

---

## Project Structure

```
flaude/
├── api/                        # Backend (Vercel serverless / local Express)
│   ├── generate.js             # Main API endpoint  POST /api/generate
│   ├── _generators/
│   │   ├── docx.js             # docx library runner
│   │   ├── pptx.js             # pptxgenjs runner
│   │   ├── xlsx.js             # exceljs runner
│   │   └── pdf.js              # pdf-lib runner
│   ├── _parser/
│   │   ├── sanitizer.js        # Static forbidden-token scan
│   │   └── detector.js         # Auto-detects format from code
│   └── _middleware/
│       ├── rateLimit.js        # 15 req/hour per IP (in-memory)
│       └── sizeGuard.js        # 50KB payload cap
│
├── frontend/                   # React + Vite
│   └── src/
│       ├── pages/
│       │   ├── HomePage.jsx    # Landing (hero/how-it-works left for you)
│       │   ├── EditorPage.jsx  # Monaco editor + live console
│       │   └── SamplesPage.jsx # 6 runnable sample scripts
│       ├── components/
│       │   ├── Editor/         # Console, ValidationBanner
│       │   ├── Samples/        # SampleCard, SampleLibrary, samples.js
│       │   └── Layout/         # Navbar, Footer
│       ├── hooks/
│       │   └── useGenerate.js  # API call state machine
│       └── lib/
│           └── validator.js    # Client-side pre-flight check
│
├── local-server.js             # Express dev server (mirrors Vercel function)
└── vercel.json                 # Vercel deployment config
```

---

## Deploy to Vercel (Free)

```bash
npm i -g vercel
vercel login
vercel --prod
```

Vercel auto-detects the config. Your API functions go live at `/api/generate`.  
No environment variables needed — it works out of the box.

---

## Supported Libraries

| Format | Library | Docs |
|--------|---------|------|
| `.pdf`  | [pdf-lib](https://pdf-lib.js.org) | pixel-perfect layout |
| `.docx` | [docx](https://docx.js.org) | Word-compatible |
| `.pptx` | [pptxgenjs](https://gitbrent.github.io/PptxGenJS/) | PowerPoint |
| `.xlsx` | [exceljs](https://github.com/exceljs/exceljs) | Excel |

---

## Security Architecture

```
User code (string)
       │
       ▼
① Static scan  ──────────────────────────────────── sanitizer.js
   Blocks: require, eval, fetch, process, fs,
           __proto__, new Function, setTimeout, etc.
       │
       ▼
② Format detection  ─────────────────────────────── detector.js
   Identifies which library the code targets.
       │
       ▼
③ Sandboxed execution  ──────────────────────────── _generators/
   DOCX/PPTX/XLSX: run inside vm2 (locked Node VM)
     - No require, no global, no process
     - 5 second hard timeout
   PDF: pdf-lib has zero I/O capability by design
     - Runs in a scoped async function
     - Only pdf-lib globals are injected
       │
       ▼
④ Stream response  ──────────────────────────────── generate.js
   Buffer → HTTP response → browser download
   Nothing written to disk. No storage. Ever.
```

**Additional protections:**
- 50KB max payload (sizeGuard)
- 15 generations per hour per IP (rateLimit)
- Vercel function containers are ephemeral and isolated per invocation
- `Cache-Control: no-store` on all responses

---

## Writing Scripts for Flaude

Flaude auto-detects your format and captures the output object. A few rules:

**Don't call `.save()` / `.download()` / `.write()`** — Flaude handles the export.

```js
// ✅ Correct — Flaude captures `new Document()`
const doc = new Document({ sections: [...] });

// ✅ Correct — Flaude captures `PDFDocument.create()`
const pdfDoc = await PDFDocument.create();

// ❌ Wrong — don't try to save yourself
const doc = new Document({ ... });
const buffer = await Packer.toBuffer(doc); // ← remove this
```

**Globals available per format:**

| Format | Available globals |
|--------|-------------------|
| DOCX   | Everything from `docx` (Document, Paragraph, TextRun, Table, …) |
| PPTX   | `PptxGenJS` |
| XLSX   | `ExcelJS`, `Workbook` |
| PDF    | `PDFDocument`, `rgb`, `StandardFonts`, `PageSizes` |

All formats have: `Math`, `JSON`, `Array`, `Object`, `String`, `Number`, `Boolean`, `Date`, `parseInt`, `parseFloat`.

---

## Filling in the Landing Page

`frontend/src/pages/HomePage.jsx` has three placeholder sections marked with comments:

```jsx
// ↓ Fill in your hero content here ↓
// ↓ Fill in how it works content here ↓  
// ↓ Fill in use cases content here ↓
```

The security section, formats grid, and CTA strip are already built.

---

## License

MIT
