import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SIMULATED_DEMO } from "../src/simulated-demo-data";
import {
  demoSteps,
  SIMULATED_DEMO_LABEL,
  SIMULATED_DEMO_PATH,
  toolLine
} from "../src/simulated-demo-steps";
import { MOCK_LABEL, MOCK_DRAFT_LABEL } from "../src/mock-model";

const read = (path: string) => readFileSync(path, "utf8");

describe("client-side simulated demo (ADR-023)", () => {
  it("replays the recorded mock-mode run in order", () => {
    const steps = demoSteps();
    expect(steps.map((s) => s.kind)).toEqual([
      "user",
      "tool",
      "tool",
      "tool",
      "assistant"
    ]);
    const lines = steps.flatMap((s) =>
      s.kind === "tool" ? [toolLine(s)] : []
    );
    expect(lines).toEqual([
      "EV-1: DNS lookup answered NOERROR",
      "EV-2: HTTP HEAD answered 502",
      "Finding recorded"
    ]);
  });

  it("is labelled as simulated everywhere it is shown", () => {
    expect(SIMULATED_DEMO_LABEL).toMatch(/^Simulated demo/);
    expect(SIMULATED_DEMO_LABEL).toContain("No AI model is called");
    const last = demoSteps().at(-1);
    expect(last?.kind === "assistant" && last.text).toContain(MOCK_LABEL);
    expect(SIMULATED_DEMO.report).toContain(MOCK_DRAFT_LABEL);
    expect(SIMULATED_DEMO.runbook).toContain(MOCK_DRAFT_LABEL);
  });

  it("uses only synthetic demo hosts and results", () => {
    const text = JSON.stringify(SIMULATED_DEMO);
    const hosts = new Set(
      text.match(/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:test|com|net|org|dev)\b/g)
    );
    for (const host of hosts) {
      expect(host).toMatch(/(\.opspilot-demo\.test|^example\.com)$/);
    }
    for (const step of demoSteps()) {
      if (step.kind === "tool" && step.tool !== "recordFinding") {
        expect((step.output as { synthetic: boolean }).synthetic).toBe(true);
      }
    }
  });

  it("makes no network requests", () => {
    for (const file of [
      "src/simulated-demo.tsx",
      "src/simulated-demo-steps.ts",
      "src/simulated-demo-data.ts"
    ]) {
      expect(read(file)).not.toMatch(
        /\bfetch\(|WebSocket|useAgent|EventSource|XMLHttpRequest|sendBeacon/
      );
    }
  });

  it("is served as a static asset, never by the Worker", () => {
    const config = read("wrangler.jsonc");
    const first = /"run_worker_first":\s*\[([^\]]*)\]/.exec(config)?.[1] ?? "";
    expect(first).not.toContain(SIMULATED_DEMO_PATH);
    expect(first).not.toMatch(/"\/\*"|"\/"/);
    expect(config).toContain('"not_found_handling": "single-page-application"');
  });
});
