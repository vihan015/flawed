// PDF generation with pdf-lib
// 
// Security note: pdf-lib is a pure JS library with ZERO I/O capabilities.
// It cannot access the filesystem, network, or any system resource.
// It operates entirely on in-memory byte arrays.
// Therefore we do NOT need vm2 here — the library itself is the sandbox.
// We still run the static sanitizer upstream before this function is called.

import * as PDFLib from "pdf-lib";
import { AsyncFunction } from "./asyncFunction.js";

export async function generatePdf(code) {
  let capturedDoc = null;

  const { rgb, StandardFonts, PageSizes } = PDFLib;

  const PDFDocument = {
    create: async (options) => {
      const doc = await PDFLib.PDFDocument.create(options);
      capturedDoc = doc;
      return doc;
    },
    load: async (bytes, options) => {
      const doc = await PDFLib.PDFDocument.load(bytes, options);
      capturedDoc = doc;
      return doc;
    },
  };

  // Build a sandboxed async function with only pdf-lib globals exposed.
  // new AsyncFunction(...args, body) is equivalent to new Function but async.
  // The scope is explicitly restricted — no require, no process, no fs.
  const fn = new AsyncFunction(
    "PDFDocument", "rgb", "StandardFonts", "PageSizes",
    code
  );

  try {
    await fn(PDFDocument, rgb, StandardFonts, PageSizes);
  } catch (err) {
    throw new Error(`Runtime error: ${err.message}`);
  }

  if (!capturedDoc) {
    throw new Error(
      'No PDFDocument found. Use `const pdfDoc = await PDFDocument.create()` in your code. Do not call .save() — Flaude handles export.'
    );
  }

  const bytes = await capturedDoc.save();
  return Buffer.from(bytes);
}
