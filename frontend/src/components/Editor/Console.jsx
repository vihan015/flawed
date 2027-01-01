import { useEffect, useRef } from "react";
import styles from "./Console.module.css";

const GLYPH = { info: ">", success: "✓", error: "✗", warn: "!" };
const STATUS = { running: "running…", success: "done", error: "failed" };

export default function Console({ logs, status }) {
  const bottomRef = useRef(null);
  useEffect(() => { bottomRef.current?.scrollIntoView({ block: "end" }); }, [logs]);

  return (
    <div className={`${styles.console} scanlines`}>
      <div className={styles.header}>
        <span>output</span>
        {STATUS[status] && <span className={`${styles.status} ${styles[status]}`}>{STATUS[status]}</span>}
      </div>
      <div className={styles.output} role="log" aria-live="polite">
        {logs.length === 0 && status === "idle" && (
          <div className={styles.empty}>
            <span className={styles.prompt}>$</span> waiting for a script<span className={styles.blink}>_</span>
          </div>
        )}
        {logs.map((l, i) => (
          <div key={i} className={`${styles.line} ${styles[l.type]}`}>
            <span className={styles.glyph}>{GLYPH[l.type]}</span>
            <span className={styles.message}>{l.message}</span>
          </div>
        ))}
        {status === "running" && <div className={styles.line}><span className={styles.glyph}>&gt;</span><span className={styles.blink}>█</span></div>}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
