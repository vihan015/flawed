import test from "node:test";
import assert from "node:assert/strict";
import { analyzeCode } from "../api/_parser/analyze.js";

const codes = (r, sev) => r.diagnostics.filter((d) => !sev || d.severity === sev).map((d) => d.code);
const docx = (body) => `const doc = new Document({ sections: [{ children: [${body}] }] });`;

// ── Doc §2: false positives ────────────────────────────────────────────────
test("ordinary words 'process' / 'global' in document text are fine", () => {
  const r = analyzeCode(docx(`new Paragraph("The process of data collection"), new Paragraph("The global impact of AI")`));
  assert.equal(r.ok, true, JSON.stringify(r.diagnostics));
});
test("require('fs') inside a string or a comment is just content", () => {
  const r = analyzeCode(`// Do not use require("fs")\nconst text = "require('fs')";\n` + docx(`new Paragraph(text)`));
  assert.equal(r.ok, true, JSON.stringify(r.diagnostics));
  assert.ok(!codes(r).includes("LIBRARY_IMPORT") && !codes(r).includes("UNSUPPORTED_MODULE"));
});
test("a local variable named process/global/fetch is not the Node global", () => {
  const r = analyzeCode(`const process = ["a"]; const fetch = (x) => x;\nfunction f(global) { return global; }\n` + docx(`new Paragraph(process[0] + f("x") + fetch("y"))`));
  assert.equal(r.ok, true, JSON.stringify(r.diagnostics));
});
test("object keys named like globals are fine", () => {
  const r = analyzeCode(`const steps = { process: 1, global: 2, eval: 3 }; const t = steps.process + steps.global;\n` + docx(`new Paragraph(String(t))`));
  assert.equal(r.ok, true, JSON.stringify(r.diagnostics));
});

// ── Doc §2: real threats, including indirect access ───────────────────────
const blocked = {
  "process.exit": `process.exit(1);`,
  "process.env": `const s = process.env.SECRET;`,
  "require('fs') dynamic": `const n = "fs"; require(n);`,
  "eval": `eval("1+1");`,
  "new Function": `new Function("return 1")();`,
  "fetch": `fetch("https://evil.example");`,
  "import()": `import("fs");`,
  "globalThis alias": `const g = globalThis; g.x = 1;`,
  "destructured global": `const { process: p } = globalThis;`,
  "alias of eval": `const e = eval; e("1");`,
  ".constructor chain": `[].constructor.constructor("return 1")();`,
  "computed constructor (folded)": `({})["const" + "ructor"]["const" + "ructor"]("return 1");`,
  "template computed": "({})[`constructor`];",
  "__proto__": `({}).__proto__.x = 1;`,
  "destructured constructor": `const { constructor } = {};`,
  "Reflect": `Reflect.get({}, "a");`,
  "setTimeout": `setTimeout(() => {}, 1);`,
  "prepareStackTrace": `Error.prepareStackTrace = () => 1;`,
  "child_process": `const c = require("child_process");`,
};
for (const [name, snippet] of Object.entries(blocked)) {
  test(`blocks: ${name}`, () => {
    const r = analyzeCode(snippet + "\n" + docx(`new Paragraph("x")`));
    assert.equal(r.ok, false, `should have been blocked: ${snippet}`);
    const d = r.diagnostics.find((x) => x.severity === "error");
    assert.ok(d.line >= 1 && d.column >= 1, "errors carry line/column");
  });
}

test("errors carry category, line, column and a suggestion", () => {
  const r = analyzeCode(`const a = 1;\n  process.exit(1);\n` + docx(`new Paragraph("x")`));
  const d = r.diagnostics.find((x) => x.severity === "error");
  assert.equal(d.category, "security");
  assert.deepEqual([d.line, d.column], [2, 3]);
  assert.ok(d.suggestion);
});

// ── Doc §1: AI-generated standalone scripts ────────────────────────────────
const AI_SCRIPT = `
const { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, BorderStyle, Table, TableRow,
  TableCell, WidthType, ShadingType } = require("docx");

const doc = new Document({ sections: [{ children: [ new Paragraph({ children: [new TextRun("Hello World")] }) ] }] });

Packer.toBuffer(doc).then((buffer) => {
    require("fs").writeFileSync("ipr3.docx", buffer);
    console.log("written");
});`;

test("AI script with require/Packer/fs.writeFileSync is accepted and explained", () => {
  const r = analyzeCode(AI_SCRIPT);
  assert.equal(r.ok, true, JSON.stringify(r.diagnostics));
  assert.equal(r.format, "docx");
  for (const c of ["LIBRARY_IMPORT", "MANUAL_EXPORT", "FS_WRITE_IGNORED"]) assert.ok(codes(r, "info").includes(c), `missing notice ${c}`);
  assert.deepEqual(r.requires.sort(), ["docx", "fs"]);
});
test("ES module imports are converted with line numbers preserved", () => {
  const src = `import { Document, Packer, Paragraph } from "docx";\nimport fs from "node:fs";\n\nconst doc = new Document({ sections: [{ children: [new Paragraph("x")] }] });\nconst oops = ;\n`;
  const bad = analyzeCode(src);
  assert.equal(bad.diagnostics[0].code, "SYNTAX_ERROR");
  assert.equal(bad.diagnostics[0].line, 5, "syntax error keeps its original line");

  const good = analyzeCode(src.replace("const oops = ;\n", "export default doc;\n"));
  assert.equal(good.ok, true, JSON.stringify(good.diagnostics));
  assert.ok(codes(good, "info").includes("ESM_CONVERTED"));
  assert.ok(!good.code.includes("import "), "imports were rewritten");
  assert.equal(good.code.split("\n").length, src.split("\n").length, "line count preserved");
});
test("unsupported modules and file reads are reported with guidance", () => {
  const a = analyzeCode(`const axios = require("axios");\n` + docx(`new Paragraph("x")`));
  assert.equal(a.diagnostics.find((d) => d.severity === "error").code, "UNSUPPORTED_MODULE");
  const b = analyzeCode(`const fs = require("fs"); const img = fs.readFileSync("logo.png");\n` + docx(`new Paragraph("x")`));
  const e = b.diagnostics.find((d) => d.severity === "error");
  assert.equal(e.code, "FS_UNSUPPORTED");
  assert.match(e.suggestion, /base64/);
});
test("default exceljs/pptxgenjs-style imports are understood", () => {
  const x = analyzeCode(`const ExcelJS = require("exceljs");\nconst wb = new ExcelJS.Workbook();\nwb.addWorksheet("a");\nwb.xlsx.writeFile("x.xlsx");`);
  assert.equal(x.format, "xlsx"); assert.ok(codes(x, "info").includes("MANUAL_EXPORT"));
  const p = analyzeCode(`const pptxgen = require("pptxgenjs");\nconst pptx = new pptxgen();\npptx.addSlide();\npptx.writeFile({ fileName: "a.pptx" });`);
  assert.equal(p.format, "pptx"); assert.ok(codes(p, "info").includes("MANUAL_EXPORT"));
});

// ── Doc §4: format detection ───────────────────────────────────────────────
test("format comes from usage, not from words in strings", () => {
  const r = analyzeCode(`const description = "This project can generate PDF and DOCX files.";\n// uses pdf-lib? PDFDocument.create()\n` + docx(`new Paragraph("Example")`));
  assert.equal(r.format, "docx");
});
test("conflicting formats are reported, not guessed — unless the user chooses", () => {
  const src = docx(`new Paragraph("x")`) + `\nconst wb = new ExcelJS.Workbook(); wb.addWorksheet("s");`;
  const r = analyzeCode(src);
  assert.equal(r.ok, false);
  assert.equal(r.diagnostics.find((d) => d.severity === "error").code, "AMBIGUOUS_FORMAT");
  assert.equal(analyzeCode(src, { format: "docx" }).format, "docx");
});
test("aliased constructors are detected", () => {
  assert.equal(analyzeCode(`const { Document: Doc, Paragraph: P } = require("docx");\nconst d = new Doc({ sections: [{ children: [new P("x")] }] });`).format, "docx");
});
test("unused import → clear 'no document created' error; nothing at all → unknown format", () => {
  assert.equal(analyzeCode(`const { Document } = require("docx");\nconsole.log(1);`).diagnostics.find((d) => d.severity === "error").code, "NO_DOCUMENT_CREATED");
  assert.equal(analyzeCode(`console.log(1);`).diagnostics.find((d) => d.severity === "error").code, "UNKNOWN_FORMAT");
});
test("syntax errors report line and column", () => {
  const d = analyzeCode(`const a = 1;\nconst b = (;`).diagnostics[0];
  assert.equal(d.category, "syntax"); assert.equal(d.line, 2);
});
test("top-level await is accepted", () => {
  assert.equal(analyzeCode(`const pdfDoc = await PDFDocument.create();`).format, "pdf");
});
