import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// API_URL is set by docker-compose; local dev talks to uvicorn on :8000.
const apiUrl = process.env.API_URL ?? "http://localhost:8000";

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    proxy: { "/api": apiUrl, "/verify": apiUrl },
  },
});
