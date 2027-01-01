import { Link } from "react-router-dom";
import { ArrowRight, Shield, Zap, Lock, Code2 } from "lucide-react";
import styles from "./HomePage.module.css";

// ── HERO ─────────────────────────────────────────────────────────────────────
// This section is intentionally left empty for you to fill.
// Add your value prop, headline, and CTA here.
function Hero() {
  return (
    <section className={styles.hero}>
      {/* ↓ Fill in your hero content here ↓ */}
      <div className={styles.heroPlaceholder}>
        <span className={styles.placeholderTag}>// hero section</span>
        <p className={styles.placeholderText}>
          Your headline, sub-copy, and CTA go here.
        </p>
        <Link to="/editor" className={styles.heroCtaTemp}>
          Open Editor <ArrowRight size={16} />
        </Link>
      </div>
      {/* ↑ Fill in your hero content here ↑ */}
    </section>
  );
}

// ── HOW IT WORKS ─────────────────────────────────────────────────────────────
// Left empty — fill with your own explanation steps.
function HowItWorks() {
  return (
    <section className={styles.section}>
      <div className={styles.sectionInner}>
        {/* ↓ Fill in how it works content here ↓ */}
        <div className={styles.heroPlaceholder}>
          <span className={styles.placeholderTag}>// how it works section</span>
          <p className={styles.placeholderText}>
            Explain the steps: write JS → run → download.
          </p>
        </div>
        {/* ↑ Fill in how it works content here ↑ */}
      </div>
    </section>
  );
}

// ── USE CASES ────────────────────────────────────────────────────────────────
// Left empty — fill with your own use cases.
function UseCases() {
  return (
    <section className={styles.section} style={{ background: "var(--bg-1)" }}>
      <div className={styles.sectionInner}>
        {/* ↓ Fill in use cases content here ↓ */}
        <div className={styles.heroPlaceholder}>
          <span className={styles.placeholderTag}>// use cases section</span>
          <p className={styles.placeholderText}>
            Invoices, reports, résumés, certificates, presentations…
          </p>
        </div>
        {/* ↑ Fill in use cases content here ↑ */}
      </div>
    </section>
  );
}

// ── FORMATS ──────────────────────────────────────────────────────────────────
const FORMATS = [
  { ext: "PDF", lib: "pdf-lib", color: "#ff4d6a", desc: "Pixel-perfect layouts, certificates, invoices" },
  { ext: "DOCX", lib: "docx", color: "#4db8ff", desc: "Word-compatible documents, reports, resumes" },
  { ext: "PPTX", lib: "pptxgenjs", color: "#39d98a", desc: "Slide decks, pitch decks, presentations" },
  { ext: "XLSX", lib: "exceljs", color: "#ffc845", desc: "Spreadsheets, financial models, data exports" },
];

function Formats() {
  return (
    <section className={styles.section}>
      <div className={styles.sectionInner}>
        <h2 className={styles.sectionTitle}>Four formats. One API.</h2>
        <p className={styles.sectionSub}>Each format maps to a best-in-class Node.js library, running securely server-side.</p>
        <div className={styles.formatsGrid}>
          {FORMATS.map((f) => (
            <div key={f.ext} className={styles.formatCard}>
              <span className={styles.formatExt} style={{ color: f.color }}>
                .{f.ext.toLowerCase()}
              </span>
              <span className={styles.formatLib}>via {f.lib}</span>
              <p className={styles.formatDesc}>{f.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── SECURITY ─────────────────────────────────────────────────────────────────
const SECURITY_POINTS = [
  { icon: Shield, title: "Parsed, not pattern-matched", desc: "Your script is parsed into a syntax tree and checked for real use of restricted APIs. Words inside your document text or comments never trigger a false alarm." },
  { icon: Lock, title: "Isolated process", desc: "Each script runs in its own short-lived process: no file writes, no child processes, no secrets in its environment, strict memory and time limits. It is killed as soon as your file is ready." },
  { icon: Zap, title: "Ephemeral by design", desc: "Files are generated in memory and streamed back. Nothing ever touches a disk." },
  { icon: Code2, title: "Fair-use limits", desc: "100 KB scripts, a shared per-client rate limit, and a cap on concurrent jobs keep the service fast and abuse-resistant." },
];

function Security() {
  return (
    <section className={styles.section} style={{ background: "var(--bg-1)" }}>
      <div className={styles.sectionInner}>
        <h2 className={styles.sectionTitle}>Built secure from the ground up</h2>
        <p className={styles.sectionSub}>Your code is never stored, never logged, and never executed on the host.</p>
        <div className={styles.securityGrid}>
          {SECURITY_POINTS.map((p) => (
            <div key={p.title} className={styles.securityCard}>
              <p.icon size={20} className={styles.securityIcon} />
              <div>
                <h3 className={styles.securityTitle}>{p.title}</h3>
                <p className={styles.securityDesc}>{p.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── CTA STRIP ────────────────────────────────────────────────────────────────
function CtaStrip() {
  return (
    <section className={styles.ctaStrip}>
      <h2 className={styles.ctaTitle}>Ready to ship?</h2>
      <p className={styles.ctaSub}>Open the editor. Paste your script. Download your file.</p>
      <div className={styles.ctaButtons}>
        <Link to="/editor" className={styles.ctaPrimary}>
          Open Editor <ArrowRight size={16} />
        </Link>
        <Link to="/samples" className={styles.ctaSecondary}>
          View Samples
        </Link>
      </div>
    </section>
  );
}

export default function HomePage() {
  return (
    <>
      <Hero />
      <HowItWorks />
      <UseCases />
      <Formats />
      <Security />
      <CtaStrip />
    </>
  );
}
