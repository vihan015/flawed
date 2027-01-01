import { useState } from "react";
import { useGenerate } from "../../hooks/useGenerate.js";
import styles from "./SampleCard.module.css";

export default function SampleCard({ sample }) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const { generate, status, logs } = useGenerate();

  const handleCopy = async () => {
    await navigator.clipboard.writeText(sample.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const running = status === "running";
  const label = running ? "running…" : status === "success" ? "✓ downloaded" : status === "error" ? "▶ retry" : "▶ run & download";

  return (
    <article className={styles.card}>
      <header className={styles.header}>
        <span className={styles.badge}>.{sample.format}</span>
        <h3 className={styles.title}>{sample.title}</h3>
        <p className={styles.desc}>{sample.description}</p>
      </header>

      <section className={styles.explain}>
        <h4 className={styles.label}>how it works</h4>
        <dl className={styles.list}>
          {sample.explanation.map((item, i) => (
            <div key={i} className={styles.item}>
              <dt className={styles.term}>{item.line}</dt>
              <dd className={styles.def}>{item.text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className={styles.codeWrap}>
        <div className={styles.codeHeader}>
          <span>javascript</span>
          <span className={styles.codeActions}>
            <button type="button" className={styles.link} onClick={handleCopy}>{copied ? "copied" : "copy"}</button>
            <button type="button" className={styles.link} onClick={() => setExpanded(!expanded)}>{expanded ? "collapse" : "expand"}</button>
          </span>
        </div>
        <pre className={`${styles.code} ${expanded ? styles.expanded : ""}`}><code>{sample.code}</code></pre>
      </section>

      {logs.length > 0 && (
        <div className={styles.mini} role="log">
          {logs.map((l, i) => (
            <div key={i} className={`${styles.logLine} ${styles[l.type]}`}>
              <span>{l.type === "success" ? "✓" : l.type === "error" ? "✗" : ">"}</span>
              <span>{l.message}</span>
            </div>
          ))}
        </div>
      )}

      <footer className={styles.footer}>
        <button
          type="button"
          className={`${styles.run} ${status === "success" ? styles.done : ""} ${status === "error" ? styles.failed : ""}`}
          onClick={() => generate(sample.code, sample.filename)}
          disabled={running}
        >
          {label}
        </button>
      </footer>
    </article>
  );
}
