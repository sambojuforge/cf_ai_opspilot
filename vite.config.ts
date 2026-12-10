import { cloudflare } from "@cloudflare/vite-plugin";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import agents from "agents/vite";

// Local development is loopback-only: the dev and preview servers bind to
// 127.0.0.1, so they are never reachable from the local network or internet.
// Do not change `host` to 0.0.0.0 or `true` without explicit approval.
const LOOPBACK = "127.0.0.1";

// `vite dev --mode mock` (npm run dev:mock) runs the app with
// wrangler.mock.jsonc: no Workers AI binding and a scripted, labelled mock
// model, so it needs no Cloudflare account (ADR-023).
export default defineConfig(({ mode }) => ({
  plugins: [
    agents(),
    react(),
    cloudflare({
      configPath:
        mode === "mock" ? "./wrangler.mock.jsonc" : "./wrangler.jsonc",
      // The synthetic demo-target Worker (ADR-017). It runs in the same local
      // session and is reachable only through the DEMO_TARGETS service
      // binding; the dev server does not route browser requests to it.
      auxiliaryWorkers: [{ configPath: "./demo-targets/wrangler.jsonc" }]
    }),
    tailwindcss()
  ],
  server: { host: LOOPBACK, port: 5173, strictPort: true },
  preview: { host: LOOPBACK, port: 4173, strictPort: true }
}));
