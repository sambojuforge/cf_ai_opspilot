import { cloudflare } from "@cloudflare/vite-plugin";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import agents from "agents/vite";

// Local development is loopback-only: the dev and preview servers bind to
// 127.0.0.1, so they are never reachable from the local network or internet.
// Do not change `host` to 0.0.0.0 or `true` without explicit approval.
const LOOPBACK = "127.0.0.1";

export default defineConfig({
  plugins: [agents(), react(), cloudflare(), tailwindcss()],
  server: { host: LOOPBACK, port: 5173, strictPort: true },
  preview: { host: LOOPBACK, port: 4173, strictPort: true }
});
