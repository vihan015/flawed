import { VM } from "vm2";
import * as docxLib from "docx";
import { Packer } from "docx";

export async function generateDocx(code) {
  let capturedDoc = null;

  const capture = (doc) => { capturedDoc = doc; };

  // Proxy the Document constructor to auto-capture on instantiation
  class CapturingDocument extends docxLib.Document {
    constructor(...args) {
      super(...args);
      capturedDoc = this;
    }
  }

  const sandbox = {
    ...docxLib,
    Document: CapturingDocument,
    __capture__: capture,

    console: { log: () => {}, warn: () => {}, error: () => {} },
    Math, JSON, Array, Object, String, Number, Boolean, Date,
    parseInt, parseFloat, isNaN, isFinite,
  };

  const vm = new VM({
    timeout: 5000,
    sandbox,
    eval: false,
    wasm: false,
  });

  try {
    vm.run(code);
  } catch (err) {
    throw new Error(`Runtime error: ${err.message}`);
  }

  if (!capturedDoc) {
    throw new Error(
      'No Document found. Make sure your code uses `new Document({...})` — Flaude captures it automatically. Do not call .save() or .download().'
    );
  }

  const buffer = await Packer.toBuffer(capturedDoc);
  return buffer;
}
