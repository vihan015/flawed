import { useState, useEffect, useRef, useMemo } from "react";
import Editor from "@monaco-editor/react";
import { Link, useLocation } from "react-router-dom";
import Console from "../components/Editor/Console.jsx";
import ValidationBanner from "../components/Editor/ValidationBanner.jsx";
import { useGenerate } from "../hooks/useGenerate.js";
import { validateCode, hasErrors } from "../lib/validator.js";
import { defineFlaudeTheme } from "../lib/monacoTheme.js";
import styles from "./EditorPage.module.css";

const PLACEHOLDER = `// Paste or write a script that builds a document — including scripts
// written by ChatGPT or Claude. You don't need require(), Packer or fs:
// Flaude already has the libraries and delivers the file for you.
//
//   docx       → Word          pptxgenjs → PowerPoint
//   exceljs    → Excel         pdf-lib   → PDF
//
// Example:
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
// Then press  Run  (or Ctrl+Enter).
`;

const FORMAT_OPTIONS = ["auto", "docx", "pptx", "xlsx", "pdf"];
const SEVERITY = { error: 8, warning: 4, info: 2 }; // monaco.MarkerSeverity
const LONG = 150;

export default function EditorPage() {
  const location = useLocation();
  const [code, setCode] = useState(() => location.state?.code ?? PLACEHOLDER);
  const [filename, setFilename] = useState(() => location.state?.filename ?? "my-document");
  const [formatChoice, setFormatChoice] = useState("auto");
  const [analysis, setAnalysis] = useState({ ok: true, format: null, diagnostics: [] });
  const [pos, setPos] = useState({ line: 1, col: 1 });
  const [errOpen, setErrOpen] = useState(false);
  const editorRef = useRef(null);
  const monacoRef = useRef(null);
  const runRef = useRef(() => {});

  const { generate, status, logs, error, reset } = useGenerate();
  const format = formatChoice === "auto" ? undefined : formatChoice;

  // Live analysis (same rules as the server), debounced while typing.
  useEffect(() => {
    if (code === PLACEHOLDER) { setAnalysis({ ok: true, format: null, diagnostics: [] }); return; }
    const t = setTimeout(() => setAnalysis(validateCode(code, { format })), 250);
    return () => clearTimeout(t);
  }, [code, format]);

  // Runtime errors the server located in the script are underlined too.
  const runtimeDiag = useMemo(() => (error && error.line && error.category === "execution" ? [{ ...error, severity: "error" }] : []), [error]);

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

  const handleMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;
    monaco.editor.setTheme(defineFlaudeTheme(monaco));
    editor.onDidChangeCursorPosition((e) => setPos({ line: e.position.lineNumber, col: e.position.column }));
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => runRef.current());
    document.fonts?.ready.then(() => monaco.editor.remeasureFonts()); // web font must be measured once loaded
    setAnalysis((a) => ({ ...a })); // apply markers now that the model exists
  };

  const handleChange = (value) => { setCode(value || ""); if (error) { reset(); setErrOpen(false); } };

  const handleRun = async () => {
    if (status === "running") return;
    const result = validateCode(code, { format });
    setAnalysis(result);
    if (hasErrors(result.diagnostics)) return;
    await generate(code, filename, { format });
  };
  runRef.current = handleRun;

  const handleReset = () => { setCode(PLACEHOLDER); setFormatChoice("auto"); setErrOpen(false); reset(); };

  const isRunning = status === "running";
  const blocked = hasErrors(analysis.diagnostics);
  const ext = format || analysis.format || "";
  const longError = error && ((error.message?.length ?? 0) > LONG || (error.suggestion?.length ?? 0) > LONG);

  return (
    <div className={styles.page}>
      {/* The toolbar never scrolls away and wraps instead of overflowing — Run is always reachable. */}
      <div className={styles.toolbar}>
        <div className={styles.file}>
          <span className={styles.crumb}>~/editor/</span>
          <input className={styles.filename} value={filename} onChange={(e) => setFilename(e.target.value)} placeholder="filename" spellCheck={false} aria-label="File name" />
          <span className={styles.ext}>{ext}</span>
        </div>
        <div className={styles.actions}>
          <label className={styles.formatLabel} title="Leave on auto unless Flaude asks you to choose.">
            format
            <select className={styles.select} value={formatChoice} onChange={(e) => setFormatChoice(e.target.value)}>
              {FORMAT_OPTIONS.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </label>
          <Link to="/samples" className={styles.btn}>samples</Link>
          <button type="button" className={styles.btn} onClick={handleReset} title="Reset the editor">reset</button>
          <button
            type="button"
            className={`${styles.run} ${isRunning ? styles.running : ""}`}
            onClick={handleRun}
            disabled={isRunning || blocked}
            title={blocked ? "Fix the errors shown below first" : "Generate and download  (Ctrl+Enter)"}
          >
            {isRunning ? "running…" : "▶ run"}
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
            onMount={handleMount}
            options={{
              fontSize: 13,
              lineHeight: 22,
              fontFamily: '"IBM Plex Mono", ui-monospace, Menlo, Consolas, monospace',
              minimap: { enabled: false },
              scrollBeyondLastLine: false,
              wordWrap: "off",
              padding: { top: 14, bottom: 14 },
              renderLineHighlight: "line",
              cursorBlinking: "blink",
              tabSize: 2,
              overviewRulerLanes: 0,
              hideCursorInOverviewRuler: true,
              renderLineHighlightOnlyWhenFocus: true,
            }}
          />
        </div>

        <div className={styles.side}>
          <Console logs={logs} status={status} />
          {error && (
            <div className={styles.error} role="alert">
              <div className={styles.errorHead}>
                <span className={styles.errorTag}>{error.category}</span>
                {error.line && <button type="button" className={styles.errorLoc} onClick={() => jumpTo(error)}>line {error.line}{error.column ? `:${error.column}` : ""}</button>}
                <span className={styles.errorCode}>{error.code}</span>
              </div>
              <div className={`${styles.errorMsg} ${errOpen ? "" : styles.clamp}`}>{error.message}</div>
              {error.suggestion && <div className={`${styles.errorHint} ${errOpen ? "" : styles.clamp}`}>↳ {error.suggestion}</div>}
              {longError && <button type="button" className={styles.more} onClick={() => setErrOpen((o) => !o)}>{errOpen ? "show less" : "show more"}</button>}
            </div>
          )}
        </div>
      </div>

      <div className={styles.statusbar}>
        <span>Ln {pos.line}, Col {pos.col}</span>
        <span className={styles.statusMid}>{analysis.format ? analysis.format.toUpperCase() : "—"}</span>
        <span className={styles.statusRight}>Ctrl+Enter to run</span>
      </div>
    </div>
  );
}
