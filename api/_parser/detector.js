// Detects which document format the user's code targets
// by scanning for library-specific class / function names

const SIGNATURES = {
  docx: [
    /\bnew\s+Document\s*\(/,
    /\bnew\s+Paragraph\s*\(/,
    /\bnew\s+TextRun\s*\(/,
    /\bnew\s+Table\s*\(/,
    /from\s+['"]docx['"]/,
  ],
  pptx: [
    /\bnew\s+PptxGenJS\s*\(/,
    /\bpptx\s*\.\s*addSlide\b/,
    /\.addSlide\s*\(/,
    /pptxgen/i,
  ],
  xlsx: [
    /\bnew\s+ExcelJS\b/,
    /\bnew\s+Workbook\s*\(/,
    /\.addWorksheet\s*\(/,
    /exceljs/i,
    /\bworkbook\b/i,
  ],
  pdf: [
    /PDFDocument/,
    /pdf-lib/,
    /\bPDFLib\b/,
    /\bpdfDoc\b/,
    /StandardFonts/,
  ],
};

export function detectFormat(code) {
  const scores = {};

  for (const [format, patterns] of Object.entries(SIGNATURES)) {
    scores[format] = patterns.filter((p) => p.test(code)).length;
  }

  const best = Object.entries(scores).sort(([, a], [, b]) => b - a)[0];

  if (!best || best[1] === 0) {
    return null;
  }

  return best[0]; // 'docx' | 'pptx' | 'xlsx' | 'pdf'
}
