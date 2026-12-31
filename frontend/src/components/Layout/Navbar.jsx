import { Link, useLocation } from "react-router-dom";
import { Code2, BookOpen, Zap } from "lucide-react";
import styles from "./Navbar.module.css";

export default function Navbar() {
  const { pathname } = useLocation();

  return (
    <nav className={styles.nav}>
      <Link to="/" className={styles.logo}>
        <span className={styles.logoIcon}>⌬</span>
        <span className={styles.logoText}>flaude</span>
      </Link>

      <div className={styles.links}>
        <Link
          to="/editor"
          className={`${styles.link} ${pathname === "/editor" ? styles.active : ""}`}
        >
          <Code2 size={15} />
          Editor
        </Link>
        <Link
          to="/samples"
          className={`${styles.link} ${pathname === "/samples" ? styles.active : ""}`}
        >
          <BookOpen size={15} />
          Samples
        </Link>
        <a
          href="https://github.com"
          target="_blank"
          rel="noopener noreferrer"
          className={styles.link}
        >
          GitHub
        </a>
      </div>

      <Link to="/editor" className={styles.cta}>
        <Zap size={14} />
        Try now
      </Link>
    </nav>
  );
}
