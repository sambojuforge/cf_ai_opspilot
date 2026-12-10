import { defineConfig } from "vitest/config";

// Unit tests run in Node without the Cloudflare plugin, so they never start
// workerd, open a remote binding, or call Workers AI. Models are mocked.
export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    environment: "node"
  }
});
