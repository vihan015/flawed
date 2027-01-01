import { useState, useEffect, useRef, useMemo } from "react";
import Editor from "@monaco-editor/react";
import { Play, RotateCcw, FileText, BookOpen } from "lucide-react";
import { Link } from "react-router-dom";
import Console from "../components/Editor/Console.jsx";
import ValidationBanner from "../components/Editor/ValidationBanner.jsx";
import { useGenerate } from "../hooks/useGenerate.js";
import { validateCode, hasErrors } from "../lib/validator.js";
import styles from "./EditorPage.module.css";

const PLACEHOLDER = `// Welcome to Flaude
// Paste or write your document generation script here — including scripts
// written by ChatGPT or Claude. You don't need require(), Packer or fs:
// Flaude already has the libraries and delivers the file for you.
//
// Supported libraries:
//   docx        → Word documents
//   pptxgenjs   → PowerPoint presentations
//   exceljs     → Excel spreadsheets
//   pdf-lib     → PDFs
//
// Example (Word doc):
//
// const doc = new Document({
//   sections: [{
//     children: [
//       new Paragraph({
//         children: [new TextRun({ text: "Hello from Flaude!", bold: true, size: 32 })],
//       }),
//     ],
//   }],
// });
//
// Hit Run ↑ to generate your file.
`;

const FORMAT_OPTIONS = ["auto", "docx", "pptx", "xlsx", "pdf"];
const SEVERITY = { error: 8, warning: 4, info: 2 }; // monaco.MarkerSeverity values

export default function EditorPage() {
  const [code, setCode] = useState(PLACEHOLDER);
  const [filename, setFilename] = useState("my-document");
  const [formatChoice, setFormatChoice] = useState("auto");
  const [analysis, setAnalysis] = useState({ ok: true, format: null, diagnostics: [] });
  const editorRef = useRef(null);
  const monacoRef = useRef(null);

  const { generate, status, logs, error, reset } = useGenerate();
  const format = formatChoice === "auto" ? undefined : formatChoice;

  // Live analysis (same rules as the server), debounced while typing.
  useEffect(() => {
    if (code === PLACEHOLDER) { setAnalysis({ ok: true, format: null, diagnostics: [] }); return; }
    const t = setTimeout(() => setAnalysis(validateCode(code, { format })), 250);
    return () => clearTimeout(t);
  }, [code, format]);

  // Errors found by the server at runtime (with a line number) are underlined too.
  const runtimeDiag = useMemo(() => (error && error.line && error.category === "execution" ? [{ ...error, severity: "error" }] : []), [error]);

  // Squiggles in the editor.
  useEffect(() => {
    const monaco = monacoRef.current, model = editorRef.current?.getModel();
    if (!monaco || !model) return;
    const markers = [...analysis.diagnostics, ...runtimeDiag]
      .filter((d) => d.line && d.line <= model.getLineCount())
      .map((d) => ({
        severity: SEVERITY[d.severity] ?? 8,
        message: d.suggestion ? `${d.message}\n→ ${d.suggestion}` : d.message,
        startLineNumber: d.line,
        startColumn: d.column ?? 1,
        endLineNumber: d.endLine ?? d.line,
        endColumn: d.endColumn && (d.endLine ?? d.line) === d.line && d.endColumn > (d.column ?? 1) ? d.endColumn : model.getLineMaxColumn(d.line),
        source: "flaude",
      }));
    monaco.editor.setModelMarkers(model, "flaude", markers);
  }, [analysis, runtimeDiag]);

  const jumpTo = (d) => {
    const ed = editorRef.current;
    if (!ed || !d.line) return;
    ed.revealLineInCenter(d.line);
    ed.setPosition({ lineNumber: d.line, column: d.column ?? 1 });
    ed.focus();
  };

  const handleEditorMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;
    monaco.editor.defineTheme("flaude-dark", {
      base: "vs-dark",
      inherit: true,
      rules: [
        { token: "keyword", foreground: "6c63ff", fontStyle: "bold" },
        { token: "string", foreground: "39d98a" },
        { token: "number", foreground: "ffc845" },
        { token: "comment", foreground: "55556a", fontStyle: "italic" },
        { token: "identifier", foreground: "c0c0d8" },
        { token: "type", foreground: "4db8ff" },
        { token: "delimiter", foreground: "9090aa" },
      ],
      colors: {
        "editor.background": "#0a0a0f",
        "editor.foreground": "#c0c0d8",
        "editor.lineHighlightBackground": "#14141e",
        "editor.selectionBackground": "#6c63ff22",
        "editorLineNumber.foreground": "#55556a",
        "editorLineNumber.activeForeground": "#6c63ff",
        "editorIndentGuide.background": "#ffffff08",
        "editorIndentGuide.activeBackground": "#6c63ff30",
        "editorCursor.foreground": "#6c63ff",
        "scrollbarSlider.background": "#20202f",
        "scrollbarSlider.hoverBackground": "#2a2a3f",
      },
    });
    monaco.editor.setTheme("flaude-dark");
    setAnalysis((a) => ({ ...a })); // apply markers once the model exists
  };

  const handleChange = (value) => { setCode(value || ""); if (error) reset(); };

  const handleRun = async () => {
    const result = validateCode(code, { format });
    setAnalysis(result);
    if (hasErrors(result.diagnostics)) return;
    await generate(code, filename, { format });
  };

  const handleReset = () => {
    setCode(PLACEHOLDER);
    setFormatChoice("auto");
    reset();
  };

  const isRunning = status === "running";
  const blocked = hasErrors(analysis.diagnostics);
  const ext = format || analysis.format || "…";

  return (
    <div className={styles.page}>
      <div className={styles.toolbar}>
        <div className={styles.toolbarLeft}>
          <span className={styles.fileIcon}><FileText size={14} /></span>
          <input className={styles.filenameInput} value={filename} onChange={(e) => setFilename(e.target.value)} placeholder="filename" spellCheck={false} />
          <span className={styles.fileExt}>.{ext}</span>
        </div>
        <div className={styles.toolbarRight}>
          <label className={styles.formatLabel} title="Output format. Leave on Auto unless Flaude asks you to choose.">
            Format
            <select className={styles.formatSelect} value={formatChoice} onChange={(e) => setFormatChoice(e.target.value)}>
              {FORMAT_OPTIONS.map((f) => <option key={f} value={f}>{f === "auto" ? "Auto" : f.toUpperCase()}</option>)}
            </select>
          </label>
          <Link to="/samples" className={styles.samplesLink}><BookOpen size={14} />Samples</Link>
          <button className={styles.resetBtn} onClick={handleReset} title="Reset editor"><RotateCcw size={14} /></button>
          <button
            className={`${styles.runBtn} ${isRunning ? styles.running : ""} ${blocked ? styles.disabled : ""}`}
            onClick={handleRun}
            disabled={isRunning || blocked}
            title={blocked ? "Fix the errors shown below first" : "Generate and download"}
          >
            {isRunning ? <><span className={styles.spinner} /> Generating…</> : <><Play size={14} /> Run</>}
          </button>
        </div>
      </div>

      <ValidationBanner diagnostics={analysis.diagnostics} format={analysis.format} onJump={jumpTo} />

      <div className={styles.main}>
        <div className={styles.editorPane}>
          <Editor
            height="100%"
            defaultLanguage="javascript"
            value={code}
            onChange={handleChange}
            onMount={handleEditorMount}
            options={{
              fontSize: 13,
              lineHeight: 22,
              fontFamily: '"JetBrains Mono", "Fira Code", monospace',
              fontLigatures: true,
              minimap: { enabled: false },
              scrollBeyondLastLine: false,
              wordWrap: "off",
              padding: { top: 16, bottom: 16 },
              renderLineHighlight: "line",
              smoothScrolling: true,
              cursorBlinking: "smooth",
              cursorSmoothCaretAnimation: "on",
              suggest: { insertMode: "replace" },
              tabSize: 2,
            }}
          />
        </div>

        <div className={styles.consolePane}>
          <Console logs={logs} status={status} />
          {error && (
            <div className={styles.errorCard}>
              <div className={styles.errorTitle}>
                {error.message}
              </div>
              <div className={styles.errorMeta}>
                <span className={styles.errorTag}>{error.category}</span>
                {error.line && (
                  <button className={styles.errorLoc} onClick={() => jumpTo(error)}>line {error.line}{error.column ? `:${error.column}` : ""}</button>
                )}
                <span className={styles.errorCode}>{error.code}</span>
              </div>
              {error.suggestion && <div className={styles.errorHint}>💡 {error.suggestion}</div>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
