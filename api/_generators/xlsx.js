import { VM } from "vm2";
import ExcelJS from "exceljs";

export async function generateXlsx(code) {
  let capturedWorkbook = null;

  class CapturingWorkbook extends ExcelJS.Workbook {
    constructor(...args) {
      super(...args);
      capturedWorkbook = this;
    }
  }

  const sandbox = {
    ExcelJS: {
      ...ExcelJS,
      Workbook: CapturingWorkbook,
    },
    Workbook: CapturingWorkbook,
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

  if (!capturedWorkbook) {
    throw new Error(
      'No Workbook found. Create one with `const workbook = new ExcelJS.Workbook()` or `new Workbook()`.'
    );
  }

  const buffer = await capturedWorkbook.xlsx.writeBuffer();
  return buffer;
}
