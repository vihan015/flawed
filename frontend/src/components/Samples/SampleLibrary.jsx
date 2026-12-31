import { useState } from "react";
import { SAMPLES } from "./samples.js";
import SampleCard from "./SampleCard.jsx";
import styles from "./SampleLibrary.module.css";

const FILTERS = ["All", "PDF", "DOCX", "PPTX", "XLSX"];

export default function SampleLibrary() {
  const [active, setActive] = useState("All");

  const filtered =
    active === "All"
      ? SAMPLES
      : SAMPLES.filter((s) => s.badge === active);

  return (
    <div className={styles.wrap}>
      {/* Filter tabs */}
      <div className={styles.filters}>
        {FILTERS.map((f) => (
          <button
            key={f}
            className={`${styles.filterBtn} ${active === f ? styles.active : ""}`}
            onClick={() => setActive(f)}
          >
            {f}
          </button>
        ))}
        <span className={styles.count}>{filtered.length} sample{filtered.length !== 1 ? "s" : ""}</span>
      </div>

      {/* Grid */}
      <div className={styles.grid}>
        {filtered.map((sample) => (
          <SampleCard key={sample.id} sample={sample} />
        ))}
      </div>
    </div>
  );
}
