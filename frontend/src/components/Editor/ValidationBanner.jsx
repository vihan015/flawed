import styles from "./ValidationBanner.module.css";

const GLYPH = { error: "✗", warning: "!", info: "i" };
const ORDER = { error: 0, warning: 1, info: 2 };

export default function ValidationBanner({ diagnostics, format, onJump }) {
  if (!diagnostics.length && !format) return null;
  const items = [...diagnostics].sort((a, b) => ORDER[a.severity] - ORDER[b.severity]);
  const hasError = items.some((d) => d.severity === "error");

  return (
    <div className={styles.wrap}>
      {items.map((d, i) => (
        <div key={i} className={`${styles.item} ${styles[d.severity]}`}>
          <span className={styles.glyph}>{GLYPH[d.severity]}</span>
          <div className={styles.body}>
            <span className={styles.msg}>
              {d.line && (
                <button type="button" className={styles.loc} onClick={() => onJump?.(d)} title="Jump to line">
                  {d.line}{d.column ? `:${d.column}` : ""}
                </button>
              )}
              {d.message}
            </span>
            {d.suggestion && <span className={styles.hint}>↳ {d.suggestion}</span>}
          </div>
        </div>
      ))}
      {format && !hasError && (
        <div className={`${styles.item} ${styles.ok}`}>
          <span className={styles.glyph}>✓</span>
          <span>ready — will generate a <strong>{format.toUpperCase()}</strong> document</span>
        </div>
      )}
    </div>
  );
}
