import { rateLimit } from "./_middleware/rateLimit.js";
import { sizeGuard } from "./_middleware/sizeGuard.js";
import { sanitize } from "./_parser/sanitizer.js";
import { detectFormat } from "./_parser/detector.js";
import { generateDocx } from "./_generators/docx.js";
import { generatePptx } from "./_generators/pptx.js";
import { generateXlsx } from "./_generators/xlsx.js";
import { generatePdf } from "./_generators/pdf.js";

const MIME_TYPES = {
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pdf: "application/pdf",
};

const EXTENSIONS = {
  docx: "docx",
  pptx: "pptx",
  xlsx: "xlsx",
  pdf: "pdf",
};

export default async function handler(req, res) {
  // CORS headers
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed", code: "METHOD_NOT_ALLOWED" });
  }

  // 1. Rate limit check
  if (rateLimit(req, res)) return;

  // 2. Payload size check
  if (sizeGuard(req, res)) return;

  const { code, filename } = req.body || {};

  if (!code || typeof code !== "string" || code.trim().length === 0) {
    return res.status(400).json({
      error: "No code provided. Paste your document generation script.",
      code: "NO_CODE",
    });
  }

  // 3. Static security scan before sandbox
  const { safe, errors: securityErrors } = sanitize(code);
  if (!safe) {
    return res.status(400).json({
      error: "Security check failed. Your code contains restricted patterns.",
      details: securityErrors,
      code: "SECURITY_VIOLATION",
    });
  }

  // 4. Auto-detect format
  const format = detectFormat(code);
  if (!format) {
    return res.status(400).json({
      error:
        "Could not detect document format. Make sure your code uses docx, pptxgenjs, exceljs, or pdf-lib.",
      code: "UNKNOWN_FORMAT",
      hint: "Flaude supports: docx (Word), pptxgenjs (PowerPoint), exceljs (Excel), pdf-lib (PDF).",
    });
  }

  // 5. Generate
  let buffer;
  try {
    switch (format) {
      case "docx":
        buffer = await generateDocx(code);
        break;
      case "pptx":
        buffer = await generatePptx(code);
        break;
      case "xlsx":
        buffer = await generateXlsx(code);
        break;
      case "pdf":
        buffer = await generatePdf(code);
        break;
      default:
        return res.status(400).json({ error: "Unsupported format", code: "UNSUPPORTED_FORMAT" });
    }
  } catch (err) {
    // Classify error for better UX
    const message = err.message || "Unknown error";
    const isRuntime = message.startsWith("Runtime error:");

    return res.status(422).json({
      error: isRuntime
        ? message
        : `Generation failed: ${message}`,
      code: isRuntime ? "RUNTIME_ERROR" : "GENERATION_ERROR",
      format,
    });
  }

  // 6. Stream back — never written to disk
  const ext = EXTENSIONS[format];
  const outputName = filename
    ? `${filename.replace(/[^a-zA-Z0-9_-]/g, "_")}.${ext}`
    : `flaude-output.${ext}`;

  res.setHeader("Content-Type", MIME_TYPES[format]);
  res.setHeader("Content-Disposition", `attachment; filename="${outputName}"`);
  res.setHeader("Content-Length", buffer.length);
  res.setHeader("X-Flaude-Format", format);
  res.setHeader("Cache-Control", "no-store");

  return res.status(200).send(buffer);
}
