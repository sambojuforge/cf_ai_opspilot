/**
 * Re-applies the current checks in eval/cases.ts to a saved results file,
 * without calling the model and without spending Neurons:
 *
 *   OPSPILOT_EVAL_RESCORE=eval/results/<file>.json npm run eval:model
 *
 * The saved file is never changed. The rescored copy goes to
 * eval/results/rescored/<file>.scoring-v<N>.json, with the model's replies
 * and tool calls exactly as recorded and the earlier score kept alongside.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename } from "node:path";
import { describe, expect, it } from "vitest";
import { CASES } from "./cases";
import {
  type CaseResult,
  SCORING_VERSION,
  scoreCase,
  summarizeRun
} from "./run";

const file = process.env.OPSPILOT_EVAL_RESCORE;

interface SavedRun {
  scoringVersion?: number;
  passed: number;
  total: number;
  results: (CaseResult & { neurons?: number })[];
}

describe.skipIf(!file)("rescore saved evaluation results", () => {
  it("applies the current checks to a copy", () => {
    const path = file as string;
    const saved = JSON.parse(readFileSync(path, "utf8")) as SavedRun;
    const results = saved.results.map((result) => {
      const c = CASES.find((x) => x.id === result.id);
      if (!c) throw new Error(`No case "${result.id}" in eval/cases.ts.`);
      const failures = scoreCase(c, result);
      console.log(
        `${failures.length === 0 ? "PASS" : "FAIL"} ${result.id}${
          failures.length ? `: ${failures.join("; ")}` : ""
        }`
      );
      return {
        ...result,
        set: c.set ?? "original",
        passed: failures.length === 0,
        failures
      };
    });
    const rescored = {
      ...saved,
      rescoredFrom: basename(path),
      asRun: {
        scoringVersion: saved.scoringVersion ?? 1,
        passed: saved.passed
      },
      scoringVersion: SCORING_VERSION,
      passed: results.filter((r) => r.passed).length,
      summary: summarizeRun(CASES, results),
      results
    };
    mkdirSync("eval/results/rescored", { recursive: true });
    const out = `eval/results/rescored/${basename(path, ".json")}.scoring-v${SCORING_VERSION}.json`;
    writeFileSync(out, `${JSON.stringify(rescored, null, 2)}\n`);
    console.log(
      `${rescored.passed}/${saved.total} pass under scoring version ${SCORING_VERSION}. Written to ${out}`
    );
    expect(results.length).toBeGreaterThan(0);
  });
});
