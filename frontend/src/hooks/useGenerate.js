import { useState, useCallback } from "react";
import { validateCode } from "../lib/validator.js";

const where = (d) => (d.line ? `line ${d.line}${d.column ? `:${d.column}` : ""} — ` : "");
const logType = (severity) => (severity === "error" ? "error" : severity === "warning" ? "warn" : "info");

export function useGenerate() {
  const [status, setStatus] = useState("idle"); // idle | running | success | error
  const [logs, setLogs] = useState([]);
  const [error, setError] = useState(null);      // { category, code, message, line, column, suggestion }

  const log = (message, type = "info") => setLogs((p) => [...p, { message, type, ts: Date.now() }]);
  const logDiagnostic = (d) => {
    log(`${where(d)}${d.message}`, logType(d.severity));
    if (d.suggestion) log(`  ↳ ${d.suggestion}`, "info");
  };

  const generate = useCallback(async (code, filename = "flaude-output", { format } = {}) => {
    setStatus("running");
    setError(null);
    setLogs([]);

    // 1. Same analysis the server runs — fail fast, no request, no rate-limit use.
    log("Checking script…");
    const local = validateCode(code, { format });
    const blocking = local.diagnostics.filter((d) => d.severity === "error");
    if (blocking.length) {
      blocking.forEach(logDiagnostic);
      setError(blocking[0]);
      setStatus("error");
      return;
    }
    log(`Detected ${String(local.format).toUpperCase()} document`);

    try {
      log("Running in an isolated sandbox…");
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, filename, ...(format ? { format } : {}) }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        const err = data?.error ?? { category: "internal", code: "SERVER_ERROR", message: `Server returned ${res.status}.` };
        (data?.diagnostics ?? []).filter((d) => d.severity !== "error").forEach(logDiagnostic);
        logDiagnostic({ ...err, severity: "error" });
        setError(err);
        setStatus("error");
        return;
      }

      // 2. Friendly notes about things Flaude handled for the user.
      const header = res.headers.get("X-Flaude-Notices");
      if (header) {
        try {
          const bytes = Uint8Array.from(atob(header), (c) => c.charCodeAt(0));
          const notices = JSON.parse(new TextDecoder().decode(bytes));
          notices.forEach((n) => log(`${n.line ? `line ${n.line} — ` : ""}${n.message}`, "info"));
        } catch { /* notices are optional */ }
      }

      const blob = await res.blob();
      const name = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") || "")?.[1] ?? `${filename}.bin`;
      log("Downloading file…");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = name; a.click();
      URL.revokeObjectURL(url);

      log(`✓ Downloaded: ${name}`, "success");
      setStatus("success");
    } catch (e) {
      const err = { category: "internal", code: "NETWORK_ERROR", message: "Could not reach the Flaude server.", suggestion: "Check your connection and try again." };
      logDiagnostic({ ...err, severity: "error" });
      setError(err);
      setStatus("error");
    }
  }, []);

  const reset = useCallback(() => { setStatus("idle"); setLogs([]); setError(null); }, []);
  return { generate, status, logs, error, reset };
}
