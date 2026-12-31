import { useEffect, useRef } from "react";
import styles from "./Console.module.css";

const TYPE_ICONS = {
  info: "›",
  success: "✓",
  error: "✗",
  warn: "⚠",
};

export default function Console({ logs, status }) {
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  if (logs.length === 0 && status === "idle") {
    return (
      <div className={styles.console}>
        <div className={styles.header}>
          <span className={styles.dot} style={{ background: "#ff4d6a" }} />
          <span className={styles.dot} style={{ background: "#ffc845" }} />
          <span className={styles.dot} style={{ background: "#39d98a" }} />
          <span className={styles.title}>console</span>
        </div>
        <div className={styles.empty}>
          <span className={styles.cursor}>_</span>
          <span className={styles.emptyText}>Run your script to see output here.</span>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.console}>
      <div className={styles.header}>
        <span className={styles.dot} style={{ background: "#ff4d6a" }} />
        <span className={styles.dot} style={{ background: "#ffc845" }} />
        <span className={styles.dot} style={{ background: "#39d98a" }} />
        <span className={styles.title}>console</span>
        {status === "running" && <span className={styles.running}>● running</span>}
        {status === "success" && <span className={styles.success}>● done</span>}
        {status === "error" && <span className={styles.error}>● error</span>}
      </div>
      <div className={styles.output}>
        {logs.map((log, i) => (
          <div key={i} className={`${styles.line} ${styles[log.type]}`}>
            <span className={styles.icon}>{TYPE_ICONS[log.type]}</span>
            <span className={styles.message}>{log.message}</span>
          </div>
        ))}
        {status === "running" && (
          <div className={`${styles.line} ${styles.info}`}>
            <span className={styles.icon}>›</span>
            <span className={`${styles.message} ${styles.blink}`}>▌</span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
