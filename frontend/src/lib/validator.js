const FORBIDDEN = [
  { pattern: /\brequire\s*\(/, label: "require()" },
  { pattern: /\bimport\s*\(/, label: "dynamic import()" },
  { pattern: /\bprocess\b/, label: "process" },
  { pattern: /\bglobal\b/, label: "global" },
  { pattern: /\beval\s*\(/, label: "eval()" },
  { pattern: /\bnew\s+Function\b/, label: "new Function()" },
  { pattern: /\bfetch\s*\(/, label: "fetch()" },
  { pattern: /\bfs\b/, label: "fs (filesystem)" },
  { pattern: /__proto__/, label: "__proto__" },
];

const FORMAT_HINTS = {
  docx: ["new Document(", "new Paragraph(", "new TextRun("],
  pptx: ["new PptxGenJS(", ".addSlide(", "pptxgen"],
  xlsx: ["new ExcelJS.Workbook(", "new Workbook(", ".addWorksheet("],
  pdf: ["PDFDocument.create(", "PDFDocument", "StandardFonts"],
};

export function validateCode(code) {
  const warnings = [];
  const errors = [];

  if (!code || code.trim().length === 0) {
    errors.push("Editor is empty. Paste your document script to get started.");
    return { valid: false, errors, warnings };
  }

  // Security scan
  for (const { pattern, label } of FORBIDDEN) {
    if (pattern.test(code)) {
      errors.push(`Forbidden pattern: \`${label}\` is not allowed in Flaude scripts.`);
    }
  }

  if (errors.length > 0) return { valid: false, errors, warnings };

  // Format detection hint
  const detected = Object.entries(FORMAT_HINTS).find(([, hints]) =>
    hints.some((h) => code.includes(h))
  );

  if (!detected) {
    warnings.push(
      "No recognizable format detected. Flaude supports docx, pptxgenjs, exceljs, and pdf-lib."
    );
  }

  // Size check
  const kb = new Blob([code]).size / 1024;
  if (kb > 50) {
    errors.push(`Code is too large (${kb.toFixed(1)}KB). Maximum is 50KB.`);
  } else if (kb > 30) {
    warnings.push(`Code is ${kb.toFixed(1)}KB — approaching the 50KB limit.`);
  }

  return { valid: errors.length === 0, errors, warnings, detectedFormat: detected?.[0] };
}
