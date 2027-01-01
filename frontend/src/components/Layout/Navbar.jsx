import { Link, useLocation } from "react-router-dom";
import styles from "./Navbar.module.css";

const LINKS = [
  { to: "/editor", label: "editor" },
  { to: "/samples", label: "samples" },
];

export default function Navbar() {
  const { pathname } = useLocation();
  return (
    <nav className={styles.nav}>
      <Link to="/" className={styles.logo} aria-label="Flaude home">
        <span className={styles.prompt}>$</span>
        <span className={styles.name}>flaude</span>
        <span className={styles.cursor} aria-hidden="true">_</span>
      </Link>
      <div className={styles.links}>
        {LINKS.map((l) => (
          <Link key={l.to} to={l.to} className={`${styles.link} ${pathname === l.to ? styles.active : ""}`}>
            {l.label}
          </Link>
        ))}
        <a href="https://github.com/vihan015/flawed" target="_blank" rel="noopener noreferrer" className={styles.link}>github</a>
      </div>
    </nav>
  );
}
