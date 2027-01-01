// Local development server. Runs the SAME handler Vercel runs in production.
//   node local-server.js     (or: npm run dev)

import express from "express";
import handler from "./api/generate.js";
import { config } from "./api/_lib/config.js";

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "256kb" }));

app.all("/api/generate", handler);
app.get("/api/health", (_req, res) => res.json({ ok: true }));

// Body-parser failures (bad JSON / too large) → the same structured error format.
app.use((err, _req, res, _next) => {
  const tooLarge = err.type === "entity.too.large";
  res.status(tooLarge ? 413 : 400).json({ success: false, diagnostics: [], error: {
    category: tooLarge ? "limit" : "syntax", code: tooLarge ? "PAYLOAD_TOO_LARGE" : "BAD_REQUEST",
    message: tooLarge ? "Script is too large." : "The request body is not valid JSON." } });
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`\n  ⌬ Flaude API → http://localhost:${PORT}/api/generate  (${config.isProd ? "production" : "development"} mode)\n`);
});
