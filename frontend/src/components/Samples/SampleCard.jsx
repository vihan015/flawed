import { useState } from "react";
import { Play, ChevronDown, ChevronUp, Copy, Check } from "lucide-react";
import { useGenerate } from "../../hooks/useGenerate.js";
import styles from "./SampleCard.module.css";

export default function SampleCard({ sample }) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const { generate, status, logs } = useGenerate();

  const handleRun = async () => {
    await generate(sample.code, sample.filename);
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(sample.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const isRunning = status === "running";
  const isSuccess = status === "success";
  const isError = status === "error";

  return (
    <div className={styles.card}>
      {/* Header */}
      <div className={styles.header}>
        <span className={styles.badge} style={{ background: sample.badgeColor + "22", color: sample.badgeColor, borderColor: sample.badgeColor + "44" }}>
          {sample.badge}
        </span>
        <h3 className={styles.title}>{sample.title}</h3>
        <p className={styles.desc}>{sample.description}</p>
      </div>

      {/* Explanation */}
      <div className={styles.explanation}>
        <h4 className={styles.explainTitle}>How it works</h4>
        <div className={styles.explainList}>
          {sample.explanation.map((item, i) => (
            <div key={i} className={styles.explainItem}>
              <code className={styles.explainCode}>{item.line}</code>
              <span className={styles.explainText}>{item.text}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Code */}
      <div className={styles.codeWrap}>
        <div className={styles.codeHeader}>
          <span className={styles.codeLang}>javascript</span>
          <div className={styles.codeActions}>
            <button className={styles.iconBtn} onClick={handleCopy} title="Copy code">
              {copied ? <Check size={13} color="var(--green)" /> : <Copy size={13} />}
            </button>
            <button className={styles.expandBtn} onClick={() => setExpanded(!expanded)}>
              {expanded ? <><ChevronUp size={13} /> Collapse</> : <><ChevronDown size={13} /> Expand</>}
            </button>
          </div>
        </div>
        <pre className={`${styles.code} ${expanded ? styles.expanded : ""}`}>
          <code>{sample.code}</code>
        </pre>
      </div>

      {/* Run output */}
      {logs.length > 0 && (
        <div className={styles.miniConsole}>
          {logs.map((log, i) => (
            <div key={i} className={`${styles.logLine} ${styles[log.type]}`}>
              <span>{log.type === "success" ? "✓" : log.type === "error" ? "✗" : "›"}</span>
              <span>{log.message}</span>
            </div>
          ))}
        </div>
      )}

      {/* Footer */}
      <div className={styles.footer}>
        <button
          className={`${styles.runBtn} ${isRunning ? styles.running : ""} ${isSuccess ? styles.success : ""} ${isError ? styles.errBtn : ""}`}
          onClick={handleRun}
          disabled={isRunning}
        >
          {isRunning ? (
            <><span className={styles.spinner} /> Generating…</>
          ) : isSuccess ? (
            <><Check size={14} /> Downloaded!</>
          ) : isError ? (
            <><Play size={14} /> Retry</>
          ) : (
            <><Play size={14} /> Run & Download</>
          )}
        </button>
      </div>
    </div>
  );
}
