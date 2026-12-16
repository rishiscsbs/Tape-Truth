import basicSsl from "@vitejs/plugin-basic-ssl";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

// API_URL is set by docker-compose; local dev talks to uvicorn on :8000.
const target = process.env.API_URL ?? "http://localhost:8000";
const proxy = { "/api": target, "/verify": target };
// Tunnels that give a phone a trusted https address.
const allowedHosts = [".ngrok-free.app", ".ngrok-free.dev", ".trycloudflare.com"];

// `--mode phone` serves https with a self-signed certificate (the camera needs https).
export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    mode === "phone" && basicSsl(),
    VitePWA({
      registerType: "autoUpdate",
      manifest: {
        name: "Tape-Truth",
        short_name: "Tape-Truth",
        description: "Will this truck be seen tonight?",
        theme_color: "#0a0f1e",
        background_color: "#05070f",
        display: "standalone",
        icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,woff2}"],
        navigateFallbackDenylist: [/^\/api/, /^\/verify/],
      },
    }),
  ],
  server: { host: true, port: 5173, proxy, allowedHosts },
  preview: { host: true, port: 4173, proxy, allowedHosts },
}));
