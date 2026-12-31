import { VM } from "vm2";
import PptxGenJS from "pptxgenjs";

export async function generatePptx(code) {
  let capturedPptx = null;

  class CapturingPptx extends PptxGenJS {
    constructor(...args) {
      super(...args);
      capturedPptx = this;
    }
  }

  // Also expose a pre-built instance for scripts that do `const pptx = new PptxGenJS()`
  const sandbox = {
    PptxGenJS: CapturingPptx,
    console: { log: () => {}, warn: () => {}, error: () => {} },
    Math, JSON, Array, Object, String, Number, Boolean, Date,
    parseInt, parseFloat, isNaN, isFinite,
  };

  const vm = new VM({ timeout: 5000, sandbox, eval: false, wasm: false });

  try {
    vm.run(code);
  } catch (err) {
    throw new Error(`Runtime error: ${err.message}`);
  }

  if (!capturedPptx) {
    throw new Error(
      'No PptxGenJS instance found. Create one with `const pptx = new PptxGenJS()` and do not call .write() or .save() — Flaude handles export.'
    );
  }

  const buffer = await capturedPptx.write({ outputType: "nodebuffer" });
  return buffer;
}
