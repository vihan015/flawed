import SampleLibrary from "../components/Samples/SampleLibrary.jsx";
import styles from "./SamplesPage.module.css";

export default function SamplesPage() {
  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1 className={styles.title}>Sample Scripts</h1>
        <p className={styles.sub}>
          Real, runnable scripts for every format. Click{" "}
          <span className={styles.highlight}>Run & Download</span> to generate the file,
          or paste the code into the editor to customize it.
        </p>
      </div>
      <SampleLibrary />
    </div>
  );
}
