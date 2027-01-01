import { useState, useRef, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { execute, complete, SUGGESTED, WELCOME } from "./commands.js";
import styles from "./Terminal.module.css";

let nextId = 1;

function Segment({ seg, run }) {
  if (typeof seg === "string") return seg;
  if (seg.k === "cmd") {
    return (
      <button type="button" className={styles.cmdLink} onClick={() => run(seg.v.trim())}>
        {seg.label}
      </button>
    );
  }
  return <span className={styles[seg.k]}>{seg.v}</span>;
}

function Line({ line, run }) {
  if (line === "") return <div className={styles.blank} />;
  if (typeof line === "string") return <div className={styles.line}>{line}</div>;
  if (!Array.isArray(line) && line.code !== undefined) return <pre className={styles.code}>{line.code}</pre>;
  return (
    <div className={styles.line}>
      {line.map((s, i) => <Segment key={i} seg={s} run={run} />)}
    </div>
  );
}

export default function Terminal() {
  const navigate = useNavigate();
  const [entries, setEntries] = useState(() => [{ id: nextId++, cmd: null, output: WELCOME }]);
  const [input, setInput] = useState("");
  const [history, setHistory] = useState([]);
  const [cursor, setCursor] = useState(null); // index into history while browsing with ↑/↓
  const inputRef = useRef(null);
  const bodyRef = useRef(null);

  const focus = () => inputRef.current?.focus({ preventScroll: true });
  useEffect(focus, []);

  useEffect(() => {
    const el = bodyRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [entries]);

  const run = useCallback((text) => {
    const line = text.trim();
    if (!line) { setEntries((e) => [...e, { id: nextId++, cmd: "", output: [] }]); return; }

    const result = execute(line);
    if (result.clear) { setEntries([]); }
    else {
      setEntries((prev) => {
        const output = result.history
          ? (history.length ? history.map((h, i) => [`${String(i + 1).padStart(3)}  `, h]) : [[{ k: "dim", v: "no history yet" }]])
          : result.output;
        return [...prev, { id: nextId++, cmd: line, output }];
      });
    }
    setHistory((h) => (h[h.length - 1] === line ? h : [...h, line]));
    setCursor(null);
    setInput("");
    if (result.navigate) setTimeout(() => navigate(result.navigate.to, { state: result.navigate.state }), 450);
    focus();
  }, [history, navigate]);

  const onKeyDown = (e) => {
    if (e.key === "Enter") { e.preventDefault(); run(input); }
    else if (e.key === "Tab") {
      e.preventDefault();
      const done = complete(input);
      if (done) setInput(done + " ");
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!history.length) return;
      const i = cursor === null ? history.length - 1 : Math.max(0, cursor - 1);
      setCursor(i); setInput(history[i]);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (cursor === null) return;
      const i = cursor + 1;
      if (i >= history.length) { setCursor(null); setInput(""); } else { setCursor(i); setInput(history[i]); }
    } else if (e.ctrlKey && e.key.toLowerCase() === "l") {
      e.preventDefault(); setEntries([]);
    } else if (e.ctrlKey && e.key.toLowerCase() === "c") {
      e.preventDefault();
      setEntries((p) => [...p, { id: nextId++, cmd: input + "^C", output: [] }]);
      setInput(""); setCursor(null);
    }
  };

  // Clicking the window focuses the prompt — unless the visitor is selecting text.
  const onWindowClick = () => { if (!window.getSelection()?.toString()) focus(); };

  return (
    <div className={`${styles.window} scanlines`} onClick={onWindowClick}>
      <div className={styles.titlebar}>
        <span className={styles.titleIcon} aria-hidden="true">⌬</span>
        <span className={styles.title}>flaude ~ terminal</span>
        <button type="button" className={styles.titleBtn} onClick={(e) => { e.stopPropagation(); run("clear"); }} title="Clear (Ctrl+L)">clear</button>
      </div>

      <div className={styles.body} ref={bodyRef} role="log" aria-live="polite">
        {entries.map((en) => (
          <div key={en.id} className={styles.entry}>
            {en.cmd !== null && (
              <div className={styles.line}><span className={styles.prompt}>$</span> <span className={styles.typed}>{en.cmd}</span></div>
            )}
            {en.output.map((line, i) => <Line key={i} line={line} run={run} />)}
          </div>
        ))}

        <label className={`${styles.line} ${styles.inputRow}`}>
          <span className={styles.prompt}>$</span>
          <input
            ref={inputRef}
            className={styles.input}
            value={input}
            onChange={(e) => { setInput(e.target.value); setCursor(null); }}
            onKeyDown={onKeyDown}
            spellCheck={false}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            aria-label="Terminal command"
          />
        </label>
      </div>

      <div className={styles.chips} aria-label="Suggested commands">
        <span className={styles.chipsLabel}>try</span>
        {SUGGESTED.map((s) => (
          <button key={s} type="button" className={styles.chip} onClick={(e) => { e.stopPropagation(); run(s); }}>{s}</button>
        ))}
      </div>
    </div>
  );
}
