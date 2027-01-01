import { AlertTriangle, XCircle, CheckCircle, Info } from "lucide-react";
import styles from "./ValidationBanner.module.css";

const ICONS = { error: XCircle, warning: AlertTriangle, info: Info };
const ORDER = { error: 0, warning: 1, info: 2 };

export default function ValidationBanner({ diagnostics, format, onJump }) {
  if (!diagnostics.length && !format) return null;
  const items = [...diagnostics].sort((a, b) => ORDER[a.severity] - ORDER[b.severity]);
  const hasError = items.some((d) => d.severity === "error");

  return (
    <div className={styles.wrap}>
      {items.map((d, i) => {
        const Icon = ICONS[d.severity];
        return (
          <div key={i} className={`${styles.item} ${styles[d.severity]}`}>
            <Icon size={13} className={styles.icon} />
            <div className={styles.body}>
              <span>
                {d.line && (
                  <button className={styles.loc} onClick={() => onJump?.(d)} title="Jump to line">
                    {d.line}{d.column ? `:${d.column}` : ""}
                  </button>
                )}
                {d.message}
              </span>
              {d.suggestion && <span className={styles.hint}>{d.suggestion}</span>}
            </div>
          </div>
        );
      })}
      {format && !hasError && (
        <div className={`${styles.item} ${styles.ok}`}>
          <CheckCircle size={13} className={styles.icon} />
          <span>Ready — will generate a <strong>{format.toUpperCase()}</strong> document</span>
        </div>
      )}
    </div>
  );
}
