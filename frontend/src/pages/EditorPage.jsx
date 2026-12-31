import { useState, useCallback, useRef } from "react";
import Editor from "@monaco-editor/react";
import { Play, RotateCcw, FileText, BookOpen } from "lucide-react";
import { Link } from "react-router-dom";
import Console from "../components/Editor/Console.jsx";
import ValidationBanner from "../components/Editor/ValidationBanner.jsx";
import { useGenerate } from "../hooks/useGenerate.js";
import { validateCode } from "../lib/validator.js";
import styles from "./EditorPage.module.css";

const PLACEHOLDER = `// Welcome to Flaude
// Paste or write your document generation script here.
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

export default function EditorPage() {
  const [code, setCode] = useState(PLACEHOLDER);
  const [filename, setFilename] = useState("my-document");
  const [validation, setValidation] = useState({ errors: [], warnings: [], detectedFormat: null });
  const editorRef = useRef(null);

  const { generate, status, logs, error, reset } = useGenerate();

  const handleEditorChange = useCallback((value) => {
    const val = value || "";
    setCode(val);
    // Validate on change (debounced via React's batching)
    const result = validateCode(val);
    setValidation(result);
  }, []);

  const handleEditorMount = (editor, monaco) => {
    editorRef.current = editor;

    // Dark theme matching flaude palette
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
  };

  const handleRun = async () => {
    const result = validateCode(code);
    if (!result.valid) {
      setValidation(result);
      return;
    }
    reset();
    await generate(code, filename);
  };

  const handleReset = () => {
    setCode(PLACEHOLDER);
    setValidation({ errors: [], warnings: [], detectedFormat: null });
    reset();
  };

  const isRunning = status === "running";
  const hasErrors = validation.errors.length > 0;

  return (
    <div className={styles.page}>
      {/* Toolbar */}
      <div className={styles.toolbar}>
        <div className={styles.toolbarLeft}>
          <span className={styles.fileIcon}><FileText size={14} /></span>
          <input
            className={styles.filenameInput}
            value={filename}
            onChange={(e) => setFilename(e.target.value)}
            placeholder="filename"
            spellCheck={false}
          />
          <span className={styles.fileExt}>.{validation.detectedFormat || "…"}</span>
        </div>
        <div className={styles.toolbarRight}>
          <Link to="/samples" className={styles.samplesLink}>
            <BookOpen size={14} />
            Samples
          </Link>
          <button className={styles.resetBtn} onClick={handleReset} title="Reset editor">
            <RotateCcw size={14} />
          </button>
          <button
            className={`${styles.runBtn} ${isRunning ? styles.running : ""} ${hasErrors ? styles.disabled : ""}`}
            onClick={handleRun}
            disabled={isRunning || hasErrors}
          >
            {isRunning ? (
              <><span className={styles.spinner} /> Generating…</>
            ) : (
              <><Play size={14} /> Run</>
            )}
          </button>
        </div>
      </div>

      {/* Validation banner */}
      <ValidationBanner
        errors={validation.errors}
        warnings={validation.warnings}
        detectedFormat={validation.detectedFormat}
      />

      {/* Main layout */}
      <div className={styles.main}>
        {/* Editor */}
        <div className={styles.editorPane}>
          <Editor
            height="100%"
            defaultLanguage="javascript"
            value={code}
            onChange={handleEditorChange}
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

        {/* Console */}
        <div className={styles.consolePane}>
          <Console logs={logs} status={status} />
          {error && (
            <div className={styles.errorCard}>
              <div className={styles.errorTitle}>Generation failed</div>
              <div className={styles.errorCode}>{error.code}</div>
              {error.hint && <div className={styles.errorHint}>💡 {error.hint}</div>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
