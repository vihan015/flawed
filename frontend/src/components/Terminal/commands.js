// Command engine for the home-page terminal. Pure data in, pure data out — no
// React, no DOM — so it can be unit-tested (tests/terminal.test.js).
//
// Output is a list of "lines". A line is one of:
//   ""                              a blank line
//   "plain text"                    text
//   [seg, seg, …]                   styled segments  { k: kind, v: text }
//   { code: "…" }                   a code block
// Segment kinds: dim · acc (accent) · ok · err · b (bold) · cmd (clickable — runs that command)

const dim = (v) => ({ k: "dim", v });
const acc = (v) => ({ k: "acc", v });
const ok = (v) => ({ k: "ok", v });
const err = (v) => ({ k: "err", v });
const b = (v) => ({ k: "b", v });
const cmd = (v, label) => ({ k: "cmd", v, label: label ?? v });
const row = (name, text, pad = 12) => [cmd(name.padEnd(pad)), dim(text)];

// ── example scripts (each one is verified to run, see tests/terminal.test.js) ──
export const EXAMPLES = {
  docx: `const doc = new Document({
  sections: [{
    children: [
      new Paragraph({ children: [new TextRun({ text: "Hello from Flaude", bold: true, size: 36 })] }),
      new Paragraph("Generated from JavaScript."),
    ],
  }],
});`,
  pdf: `const pdfDoc = await PDFDocument.create();
const page = pdfDoc.addPage([595, 842]);
const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
page.drawText("Hello from Flaude", { x: 50, y: 780, size: 28, font, color: rgb(0.1, 0.1, 0.1) });`,
  pptx: `const pptx = new PptxGenJS();
const slide = pptx.addSlide();
slide.addText("Hello from Flaude", { x: 1, y: 1, w: 8, h: 1, fontSize: 36, bold: true });`,
  xlsx: `const workbook = new ExcelJS.Workbook();
const sheet = workbook.addWorksheet("Sales");
sheet.columns = [{ header: "Month", key: "m" }, { header: "Revenue", key: "r" }];
sheet.addRows([{ m: "Jan", r: 1200 }, { m: "Feb", r: 1850 }]);`,
};

const PAGES = {
  editor: { to: "/editor", blurb: "write or paste a script and run it" },
  samples: { to: "/samples", blurb: "six ready-to-run examples" },
};

// name → { run(args) → output lines, about (shown in help), hidden?, alias? }
const COMMANDS = {
  help: {
    about: "list commands",
    run: () => [
      [b("commands")],
      "",
      [dim("learn")],
      row("about", "what flaude is"),
      row("why", "the problem it solves"),
      row("how", "how a script becomes a file"),
      row("formats", "docx · pptx · xlsx · pdf"),
      row("ai", "using scripts written by ChatGPT / Claude"),
      row("examples", "small scripts you can copy  (examples docx)"),
      row("security", "what happens to your code"),
      row("limits", "size, rate and time limits"),
      "",
      [dim("go")],
      row("editor", "open the editor"),
      row("samples", "browse the samples"),
      row("try", "open an example in the editor  (try pdf)"),
      "",
      [dim("terminal")],
      row("help", "show this list"),
      row("ls", "list pages"),
      row("history", "commands you've run"),
      row("clear", "clear the screen   (or Ctrl+L)"),
      "",
      [dim("tip: press "), acc("Tab"), dim(" to autocomplete, "), acc("↑"), dim(" for previous commands.")],
    ],
  },

  about: {
    about: "what flaude is",
    run: () => [
      [b("flaude")],
      "",
      "Paste a script that uses docx, pptxgenjs, exceljs or pdf-lib.",
      "Flaude runs it safely and hands you the finished file:",
      "Word, PowerPoint, Excel or PDF.",
      "",
      [dim("no install · no account · nothing is stored")],
      "",
      [dim("next: "), cmd("why"), dim(" · "), cmd("how"), dim(" · "), cmd("examples"), dim(" · "), cmd("editor")],
    ],
  },

  why: {
    about: "the problem it solves",
    aliases: ["problem"],
    run: () => [
      [b("the problem")],
      "AI can write a script that builds a report, invoice or deck in seconds.",
      "Running it is the slow part:",
      [dim("  · install Node and the right libraries")],
      [dim("  · fix require(), Packer and fs.writeFileSync paths")],
      [dim("  · trust code you didn't write on your own machine")],
      "",
      [b("flaude")],
      [acc("paste → run → download.")],
      "The libraries are built in, export is automatic, and every script",
      "runs in an isolated process that is thrown away afterwards.",
      "",
      [dim("next: "), cmd("how"), dim(" · "), cmd("ai"), dim(" · "), cmd("security")],
    ],
  },

  how: {
    about: "how a script becomes a file",
    run: () => [
      [b("how it works")],
      "",
      [acc("1  write    "), "a script that builds a document  ", dim("(stuck? try "), cmd("ai"), dim(")")],
      [acc("2  check    "), "the editor flags problems as you type, with line numbers"],
      [acc("3  run      "), "the server re-checks it, then runs it in an isolated,"],
      "              short-lived process",
      [acc("4  download "), "the file is streamed back. nothing is saved"],
      "",
      [dim("see it for yourself: "), cmd("try docx"), dim(" · "), cmd("editor")],
    ],
  },

  formats: {
    about: "docx · pptx · xlsx · pdf",
    run: () => [
      [b("formats")],
      "",
      [acc(".docx  "), "Word          ", dim("library: docx")],
      [acc(".pptx  "), "PowerPoint    ", dim("library: pptxgenjs")],
      [acc(".xlsx  "), "Excel         ", dim("library: exceljs")],
      [acc(".pdf   "), "PDF           ", dim("library: pdf-lib")],
      "",
      [dim("Flaude detects the format from your script. If a script builds more than one kind, you choose in the editor.")],
      [dim("see code: "), cmd("examples")],
    ],
  },

  ai: {
    about: "using scripts written by ChatGPT / Claude",
    run: () => [
      [b("using AI-written scripts")],
      "",
      "Ask any AI something like:",
      { code: '"Write a Node.js script using the docx library that creates\n a one-page invoice for Acme Corp with a table of line items."' },
      "Paste the answer into the editor. That's it.",
      "",
      [ok("✓ "), "require(\"docx\") and import lines are accepted"],
      [ok("✓ "), "Packer.toBuffer(...) and fs.writeFileSync(...) are ignored — Flaude exports for you"],
      [err("✗ "), "reading files or calling the network isn't possible (embed the data instead)"],
      "",
      [dim("Flaude explains each of these in the editor, with line numbers.")],
    ],
  },

  examples: {
    about: "small scripts you can copy",
    run: (args) => {
      const f = args[0]?.toLowerCase();
      if (!f) {
        return [
          [b("examples")],
          "",
          row("examples docx", "a Word document", 16),
          row("examples pdf", "a PDF page", 16),
          row("examples pptx", "a one-slide deck", 16),
          row("examples xlsx", "a small spreadsheet", 16),
        ];
      }
      if (!EXAMPLES[f]) return [[err(`no example for "${f}"`), dim(" · choose docx, pdf, pptx or xlsx")]];
      return [
        [dim(`// ${f}`)],
        { code: EXAMPLES[f] },
        [dim("run it: "), cmd(`try ${f}`), dim("   (opens it in the editor)")],
      ];
    },
  },

  try: {
    about: "open an example in the editor",
    run: (args) => {
      const f = args[0]?.toLowerCase();
      if (!EXAMPLES[f]) return { output: [[err(`usage: try <docx|pdf|pptx|xlsx>`)]] };
      return { output: [[dim("loading the "), acc(f), dim(" example into the editor…")]], navigate: { to: "/editor", state: { code: EXAMPLES[f], filename: `example-${f}` } } };
    },
  },

  security: {
    about: "what happens to your code",
    run: () => [
      [b("security")],
      "",
      [ok("✓ "), b("parsed, not pattern-matched")],
      [dim("    scripts are parsed into a syntax tree and checked for real use of")],
      [dim("    restricted APIs. the word \"process\" in your text is just text.")],
      [ok("✓ "), b("isolated process")],
      [dim("    every script runs in its own short-lived process: no file writes,")],
      [dim("    no child processes, no secrets, strict memory and time limits.")],
      [ok("✓ "), b("nothing stored")],
      [dim("    documents are built in memory and streamed back, then forgotten.")],
      [ok("✓ "), b("fair-use limits")],
      [dim("    size, rate and concurrency caps. see "), cmd("limits")],
    ],
  },

  limits: {
    about: "size, rate and time limits",
    run: () => [
      [b("limits")],
      "",
      [acc("50 KB   "), "per script"],
      [acc("15      "), "documents per hour, per visitor"],
      [acc("8 s     "), "maximum run time"],
      [acc("192 MB  "), "maximum memory per script"],
      "",
      [dim("hit a limit? the error tells you what to change.")],
    ],
  },

  ls: {
    about: "list pages",
    run: () => [
      [cmd("editor", "editor/"), dim("    " + PAGES.editor.blurb)],
      [cmd("samples", "samples/"), dim("   " + PAGES.samples.blurb)],
    ],
  },

  history: { about: "commands you've run", run: () => [] }, // filled in by the terminal (needs session state)
  clear: { about: "clear the screen", aliases: ["cls"], run: () => [] },

  // small easter eggs
  sudo: { hidden: true, run: () => [[err("nice try. "), dim("this terminal has nothing to escalate to.")]] },
  rm: { hidden: true, run: () => [[dim("read-only. nothing here to delete.")]] },
  whoami: { hidden: true, run: () => [[dim("visitor — welcome.")]] },
};

// Page commands: editor · samples · cd X · open X · goto X
const NAV_VERBS = new Set(["cd", "open", "goto", "go"]);

// ── name resolution ──────────────────────────────────────────────────────────
const ALIASES = { "?": "help", cls: "clear", problem: "why", start: "about" };
for (const [name, c] of Object.entries(COMMANDS)) for (const a of c.aliases ?? []) ALIASES[a] = name;

export const COMMAND_NAMES = [...Object.keys(COMMANDS).filter((n) => !COMMANDS[n].hidden), ...Object.keys(PAGES)].sort();

export function parse(input) {
  const parts = input.trim().split(/\s+/).filter(Boolean);
  return { name: (parts[0] ?? "").toLowerCase(), args: parts.slice(1) };
}

/** Tab completion: the single command starting with `partial`, or the longest shared prefix. */
export function complete(partial) {
  const p = partial.trim().toLowerCase();
  if (!p || /\s/.test(p)) return null;
  const hits = COMMAND_NAMES.filter((n) => n.startsWith(p));
  if (hits.length === 1) return hits[0];
  if (hits.length > 1) {
    let prefix = hits[0];
    for (const h of hits) while (!h.startsWith(prefix)) prefix = prefix.slice(0, -1);
    return prefix.length > p.length ? prefix : null;
  }
  return null;
}

const notFound = (name) => {
  const guess = COMMAND_NAMES.find((n) => n.startsWith(name.slice(0, 2)) && name.length >= 2);
  return [[err(`command not found: ${name}`), dim(" · try "), cmd("help"), ...(guess ? [dim(`  (did you mean ${guess}?)`)] : [])]];
};

/**
 * Run one line of input.
 * @returns {{ output: Line[], navigate?: {to:string,state?:object}, clear?: boolean, history?: boolean }}
 */
export function execute(input) {
  const { name: raw, args } = parse(input);
  if (!raw) return { output: [] };
  const name = ALIASES[raw] ?? raw;

  // navigation
  if (Object.hasOwn(PAGES, name)) {
    return { output: [[dim("opening "), acc(PAGES[name].to), dim(" …")]], navigate: { to: PAGES[name].to } };
  }
  if (NAV_VERBS.has(name)) {
    const target = (args[0] ?? "").replace(/^\/|\/$/g, "").toLowerCase();
    if (Object.hasOwn(PAGES, target)) return { output: [[dim("opening "), acc(PAGES[target].to), dim(" …")]], navigate: { to: PAGES[target].to } };
    return { output: [[err(`${name}: no such page: ${args[0] ?? ""}`), dim(" · try "), cmd("ls")]] };
  }

  if (name === "clear") return { output: [], clear: true };
  if (name === "history") return { output: [], history: true };

  if (!Object.hasOwn(COMMANDS, name)) return { output: notFound(raw) };

  const result = COMMANDS[name].run(args);
  return Array.isArray(result) ? { output: result } : result;
}

export const SUGGESTED = ["about", "how", "examples", "security", "editor"];

export const WELCOME = [
  [b("flaude"), dim("  v1.1")],
  "",
  [dim("type "), cmd("help"), dim(" for commands, or start with: "), cmd("about"), dim(" · "), cmd("how"), dim(" · "), cmd("editor")],
];
