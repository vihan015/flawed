// Decides DOCX / PPTX / XLSX / PDF from how the script actually USES the
// libraries (constructors and API calls) — never from words inside strings or
// comments. Conflicting evidence is reported as an error instead of guessed.

import { walk } from "./ast.js";
import { diag } from "./diagnostics.js";
import { FORMATS, FORMAT_LABELS, FORMAT_LIBS, LIB_FORMATS } from "./rules.js";
import { resolveRef } from "./bindings.js";

const EXAMPLES = {
  docx: 'const doc = new Document({ sections: [{ children: [new Paragraph("Hello")] }] });',
  pptx: "const pptx = new PptxGenJS();\nconst slide = pptx.addSlide();",
  xlsx: 'const workbook = new ExcelJS.Workbook();\nconst sheet = workbook.addWorksheet("Sheet1");',
  pdf: "const pdfDoc = await PDFDocument.create();\nconst page = pdfDoc.addPage();",
};

export function detectFormat(ast, imports, requested) {
  const score = Object.fromEntries(FORMATS.map((f) => [f, { strong: 0, medium: 0, weak: 0 }]));

  walk(ast, (node) => {
    if (node.type === "NewExpression") {
      const ref = resolveRef(node.callee, imports);
      if (!ref) return;
      if (ref.module === "docx") score.docx[ref.imported === "Document" ? "strong" : "medium"]++;
      else if (ref.module === "pptxgenjs" && ref.imported === "*") score.pptx.strong++;
      else if (ref.module === "exceljs" && ref.imported === "Workbook") score.xlsx.strong++;
    } else if (node.type === "CallExpression" && node.callee.type === "MemberExpression" && !node.callee.computed) {
      const prop = node.callee.property.name;
      const objRef = resolveRef(node.callee.object, imports);
      if (objRef?.module === "pdf-lib" && objRef.imported === "PDFDocument" && (prop === "create" || prop === "load")) score.pdf.strong++;
      else if (objRef?.module === "docx" && objRef.imported === "Packer") score.docx.medium++;
      else if (prop === "addSlide") score.pptx.medium++;
      else if (prop === "addWorksheet") score.xlsx.medium++;
      else if (prop === "addPage" || prop === "embedFont" || prop === "drawText") score.pdf.medium++;
    }
  });
  for (const ref of imports.values()) if (Object.hasOwn(LIB_FORMATS, ref.module)) score[LIB_FORMATS[ref.module]].weak++;

  const withLevel = (lvl) => FORMATS.filter((f) => score[f][lvl] > 0);
  const labels = (fs) => fs.map((f) => FORMAT_LABELS[f]).join(" and ");
  const involved = FORMATS.filter((f) => score[f].strong || score[f].medium || score[f].weak);
  const result = (format, diagnostics = []) => ({ format, diagnostics, involved });

  if (requested) return result(requested);

  for (const level of ["strong", "medium"]) {
    const found = withLevel(level);
    if (found.length === 1) return result(found[0]);
    if (found.length > 1) {
      return result(null, [diag({ category: "format", code: "AMBIGUOUS_FORMAT", line: 1, column: 1,
        message: `This script builds more than one kind of document (${labels(found)}), so Flaude can't tell which one to export.`,
        suggestion: "Choose the output format in the editor toolbar, or keep only one document in the script." })]);
    }
  }

  const weak = withLevel("weak");
  if (weak.length >= 1) {
    const f = weak[0];
    return result(null, [diag({ category: "format", code: "NO_DOCUMENT_CREATED", line: 1, column: 1,
      message: `The script loads ${FORMAT_LIBS[f]} but never creates a ${FORMAT_LABELS[f]} document.`,
      suggestion: `Create one, for example:\n${EXAMPLES[f]}` })]);
  }

  return result(null, [diag({ category: "format", code: "UNKNOWN_FORMAT", line: 1, column: 1,
    message: "Flaude couldn't tell which document type this script creates.",
    suggestion: "Use one of: docx (new Document), pptxgenjs (new PptxGenJS), exceljs (new ExcelJS.Workbook) or pdf-lib (PDFDocument.create)." })]);
}
