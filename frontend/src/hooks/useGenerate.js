import { useState, useCallback } from "react";

export function useGenerate() {
  const [status, setStatus] = useState("idle"); // idle | running | success | error
  const [logs, setLogs] = useState([]);
  const [error, setError] = useState(null);

  const addLog = (message, type = "info") => {
    setLogs((prev) => [
      ...prev,
      { message, type, ts: Date.now() },
    ]);
  };

  const generate = useCallback(async (code, filename = "flaude-output") => {
    setStatus("running");
    setError(null);
    setLogs([]);

    addLog("Scanning code for security violations…", "info");
    await delay(300);

    addLog("Detecting document format…", "info");
    await delay(200);

    addLog("Sending to sandboxed VM…", "info");

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, filename }),
      });

      const format = res.headers.get("X-Flaude-Format");
      if (format) {
        addLog(`Format detected: ${format.toUpperCase()}`, "info");
      }

      if (!res.ok) {
        const data = await res.json().catch(() => ({ error: "Server error" }));

        // Handle structured errors
        if (data.details && Array.isArray(data.details)) {
          data.details.forEach((d) => addLog(d, "error"));
        }

        addLog(data.error || "Generation failed", "error");
        if (data.hint) addLog(`Hint: ${data.hint}`, "warn");

        setError(data);
        setStatus("error");
        return;
      }

      addLog("Generating document…", "info");

      const blob = await res.blob();
      const contentDisposition = res.headers.get("Content-Disposition") || "";
      const nameMatch = contentDisposition.match(/filename="([^"]+)"/);
      const downloadName = nameMatch ? nameMatch[1] : `${filename}.bin`;

      addLog("Streaming file to browser…", "info");
      await delay(150);

      // Trigger download
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = downloadName;
      a.click();
      URL.revokeObjectURL(url);

      addLog(`✓ Downloaded: ${downloadName}`, "success");
      setStatus("success");
    } catch (err) {
      addLog(`Network error: ${err.message}`, "error");
      setError({ error: err.message, code: "NETWORK_ERROR" });
      setStatus("error");
    }
  }, []);

  const reset = useCallback(() => {
    setStatus("idle");
    setLogs([]);
    setError(null);
  }, []);

  return { generate, status, logs, error, reset };
}

function delay(ms) {
  return new Promise((r) => setTimeout(r, ms));
}
