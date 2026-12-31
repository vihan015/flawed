import { AlertTriangle, XCircle, CheckCircle } from "lucide-react";
import styles from "./ValidationBanner.module.css";

export default function ValidationBanner({ errors, warnings, detectedFormat }) {
  if (errors.length === 0 && warnings.length === 0 && !detectedFormat) return null;

  return (
    <div className={styles.wrap}>
      {errors.map((e, i) => (
        <div key={i} className={`${styles.item} ${styles.error}`}>
          <XCircle size={13} />
          <span>{e}</span>
        </div>
      ))}
      {warnings.map((w, i) => (
        <div key={i} className={`${styles.item} ${styles.warn}`}>
          <AlertTriangle size={13} />
          <span>{w}</span>
        </div>
      ))}
      {detectedFormat && errors.length === 0 && (
        <div className={`${styles.item} ${styles.ok}`}>
          <CheckCircle size={13} />
          <span>Format detected: <strong>{detectedFormat.toUpperCase()}</strong></span>
        </div>
      )}
    </div>
  );
}
