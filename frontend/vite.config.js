import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

export default defineConfig({
  plugins: [react()],
  resolve: {
    // The browser runs the SAME analyzer as the server (api/_parser), so the
    // two can never disagree about what is allowed.
    alias: { "@parser": fileURLToPath(new URL("../api/_parser", import.meta.url)) },
  },
  server: {
    fs: { allow: [".."] },
    proxy: { "/api": { target: "http://localhost:3001", changeOrigin: true } },
  },
});
