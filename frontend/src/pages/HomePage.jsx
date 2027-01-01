import Terminal from "../components/Terminal/Terminal.jsx";
import styles from "./HomePage.module.css";

export default function HomePage() {
  return (
    <div className={styles.page}>
      <Terminal />
    </div>
  );
}
