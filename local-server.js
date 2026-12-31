// local-server.js — run this with `node local-server.js` for local dev
// Mimics the Vercel serverless function so you don't need `vercel dev`

import express from "express";
import cors from "cors";
import { rateLimit } from "./api/_middleware/rateLimit.js";
import { sizeGuard } from "./api/_middleware/sizeGuard.js";
import { sanitize } from "./api/_parser/sanitizer.js";
import { detectFormat } from "./api/_parser/detector.js";
import { generateDocx } from "./api/_generators/docx.js";
import { generatePptx } from "./api/_generators/pptx.js";
import { generateXlsx } from "./api/_generators/xlsx.js";
import { generatePdf } from "./api/_generators/pdf.js";

const app = express();
app.use(cors());
app.use(express.json({ limit: "1mb" }));

const MIME_TYPES = {
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pdf: "application/pdf",
};

app.post("/api/generate", async (req, res) => {
  if (rateLimit(req, res)) return;
  if (sizeGuard(req, res)) return;

  const { code, filename = "flaude-output" } = req.body || {};

  if (!code || !code.trim()) {
    return res.status(400).json({ error: "No code provided.", code: "NO_CODE" });
  }

  const { safe, errors: securityErrors } = sanitize(code);
  if (!safe) {
    return res.status(400).json({
      error: "Security check failed.",
      details: securityErrors,
      code: "SECURITY_VIOLATION",
    });
  }

  const format = detectFormat(code);
  if (!format) {
    return res.status(400).json({
      error: "Could not detect document format.",
      code: "UNKNOWN_FORMAT",
      hint: "Flaude supports: docx, pptxgenjs, exceljs, pdf-lib.",
    });
  }

  let buffer;
  try {
    switch (format) {
      case "docx": buffer = await generateDocx(code); break;
      case "pptx": buffer = await generatePptx(code); break;
      case "xlsx": buffer = await generateXlsx(code); break;
      case "pdf":  buffer = await generatePdf(code);  break;
    }
  } catch (err) {
    return res.status(422).json({
      error: err.message,
      code: err.message.startsWith("Runtime") ? "RUNTIME_ERROR" : "GENERATION_ERROR",
      format,
    });
  }

  const ext = format;
  const safe_name = filename.replace(/[^a-zA-Z0-9_-]/g, "_");
  res.setHeader("Content-Type", MIME_TYPES[format]);
  res.setHeader("Content-Disposition", `attachment; filename="${safe_name}.${ext}"`);
  res.setHeader("Content-Length", buffer.length);
  res.setHeader("X-Flaude-Format", format);
  res.setHeader("Cache-Control", "no-store");
  res.status(200).send(buffer);
});

app.get("/api/health", (_, res) => res.json({ ok: true }));

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`\n  ⌬ Flaude API  →  http://localhost:${PORT}/api/generate\n`);
});
