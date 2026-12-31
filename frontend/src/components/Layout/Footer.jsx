import styles from "./Footer.module.css";

export default function Footer() {
  return (
    <footer className={styles.footer}>
      <span className={styles.left}>
        <span className={styles.mono}>⌬ flaude</span>
        <span className={styles.sep}>·</span>
        Code runs in a sandboxed VM. Files are never stored.
      </span>
      <span className={styles.right}>
        <a href="https://github.com" target="_blank" rel="noopener noreferrer">GitHub</a>
        <span className={styles.sep}>·</span>
        MIT License
      </span>
    </footer>
  );
}
