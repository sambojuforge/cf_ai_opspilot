import { defineConfig } from "vitest/config";

// The model evaluation calls Workers AI and spends Neurons, so it has its own
// config and npm script and never runs in `npm test` or CI. See
// docs/MODEL-EVALUATION.md.
export default defineConfig({
  test: {
    include: ["eval/**/*.eval.ts"],
    environment: "node",
    testTimeout: 30 * 60 * 1000
  }
});
