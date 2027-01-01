import SampleLibrary from "../components/Samples/SampleLibrary.jsx";
import styles from "./SamplesPage.module.css";

export default function SamplesPage() {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}><span className={styles.prompt}>$</span> ls samples/</h1>
        <p className={styles.sub}>
          Real, runnable scripts for every format. Press <span className={styles.key}>▶ run &amp; download</span> to
          generate the file, or copy the code into the editor and make it yours.
        </p>
      </header>
      <SampleLibrary />
    </div>
  );
}
