/**
 * Model evaluation: runs every case in eval/cases.ts once against Workers AI
 * and writes the results to eval/results/. Spends real Neurons, so it only
 * runs when started on purpose:
 *
 *   OPSPILOT_EVAL=1 OPSPILOT_EVAL_MODEL=<key> OPSPILOT_EVAL_USED_TODAY=<Neurons used today> npm run eval:model
 *
 * On the Workers Paid plan, OPSPILOT_EVAL_ALLOWANCE=<Neurons> lets a run go
 * past the daily free allowance, within the owner's authorized paid
 * allowance (at most 50,000 in all, eval/budget.ts). Local only.
 *
 * OPSPILOT_EVAL_SET=<original|regression|diagnostics> runs one set only;
 * OPSPILOT_EVAL_SET=knowledge runs the report and runbook drafts instead.
 *
 * See docs/MODEL-EVALUATION.md for the method and the budget rules. Each run
 * writes a new file named by its start time, so earlier results are never
 * overwritten.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { createAI } from "agents/models/ai-sdk";
import { describe, expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import type { BudgetLedger } from "../src/budget-gate";
import { gatedModel } from "../src/incident-turn";
import { DEFAULT_MODEL_KEY, MODELS, isModelKey } from "../src/models";
import type { RemovedSegment } from "../src/reply-guard";
import { SqlUsageStore } from "../src/usage";
import { memorySql } from "../test/support/sqlite";
import { CASES } from "./cases";
import { evalBudget, paidNeurons } from "./budget";
import { type CaseResult, runCase, SCORING_VERSION, summarizeRun } from "./run";

// The knowledge set has its own runner (eval/knowledge.eval.ts).
const enabled =
  process.env.OPSPILOT_EVAL === "1" &&
  process.env.OPSPILOT_EVAL_SET !== "knowledge";

describe.skipIf(!enabled)("model evaluation (spends Neurons)", () => {
  it("runs every case once", async () => {
    const modelKey = process.env.OPSPILOT_EVAL_MODEL ?? DEFAULT_MODEL_KEY;
    if (!isModelKey(modelKey)) throw new Error(`Unknown model "${modelKey}".`);
    const profile = MODELS[modelKey];
    const budget = evalBudget(
      process.env.OPSPILOT_EVAL_USED_TODAY,
      process.env.OPSPILOT_EVAL_ALLOWANCE
    );
    if (!budget.ok) throw new Error(budget.reason);

    // The run's budget goes through the app's own gate, which reserves from
    // a "session" and a "global" ledger: both hold the run's budget here.
    const ledger = (): BudgetLedger => {
      const store = new SqlUsageStore(memorySql(), budget.neurons);
      return {
        reserve: async (id, neurons, now) => store.reserve(id, neurons, now),
        settle: async (id, neurons) => store.settle(id, neurons)
      };
    };
    const session = ledger();
    const global = ledger();
    const spentEvents: number[] = [];
    let n = 0;
    const started = new Date();

    const proxy = await getPlatformProxy<{ AI: Ai }>({
      configPath: "eval/wrangler.eval.jsonc",
      persist: false
    });
    const results: (CaseResult & { neurons: number })[] = [];
    try {
      const ai = createAI({ binding: proxy.env.AI });
      const only = process.env.OPSPILOT_EVAL_SET;
      const selected = only
        ? CASES.filter((c) => (c.set ?? "original") === only)
        : CASES;
      if (selected.length === 0) throw new Error(`No cases in set "${only}".`);
      for (const c of selected) {
        const before = spentEvents.length;
        const removed: RemovedSegment[] = [];
        // The same wrapping as the app: budget gate and reply guard.
        const model = gatedModel(
          ai(profile.id),
          {
            session,
            global,
            clock: () => Math.floor(Date.now() / 1000),
            newId: () => `eval-${(n += 1)}`,
            log: (event) => {
              if (event.event === "model_call")
                spentEvents.push(Number(event.neurons ?? 0));
            },
            rates: profile
          },
          (segments) => removed.push(...segments)
        );
        const result = await runCase(c, model, removed);
        const neurons = spentEvents
          .slice(before)
          .reduce((sum, value) => sum + value, 0);
        results.push({ ...result, neurons });
        console.log(
          `${result.passed ? "PASS" : "FAIL"} ${c.id} (${neurons} Neurons, ${result.toolCalls.length} tool calls${
            removed.length ? `, ${removed.length} removed from reply` : ""
          })${result.failures.length ? `: ${result.failures.join("; ")}` : ""}`
        );
        // The gate answers with a fixed limit message instead of calling the
        // model once the run's budget (or a reply's allowance) is used up.
        if (/usage limit/i.test(result.reply)) {
          result.passed = false;
          result.failures.push("stopped by a usage limit");
          console.log("A usage limit stopped this case; stopping the run.");
          break;
        }
      }
    } finally {
      await proxy.dispose();
    }

    const summary = summarizeRun(CASES, results);
    const stamp = started.toISOString().slice(0, 16).replace(":", "");
    mkdirSync("eval/results", { recursive: true });
    const file = `eval/results/${stamp}Z-${modelKey}.json`;
    writeFileSync(
      file,
      `${JSON.stringify(
        {
          date: started.toISOString().slice(0, 10),
          startedAt: started.toISOString(),
          model: profile.id,
          modelKey,
          guardrails:
            "v3: evidence references, resolution gate (quoted text ignored), reply guard, text-only last step",
          scoringVersion: SCORING_VERSION,
          budgetNeurons: budget.neurons,
          usedTodayBefore: Number(process.env.OPSPILOT_EVAL_USED_TODAY),
          paidAllowanceAvailable: budget.allowance,
          estimatedNeuronsUsed: summary.estimatedNeurons,
          estimatedPaidNeurons: paidNeurons(
            Number(process.env.OPSPILOT_EVAL_USED_TODAY),
            summary.estimatedNeurons
          ),
          passed: results.filter((r) => r.passed).length,
          total: results.length,
          summary,
          results
        },
        null,
        2
      )}\n`
    );
    for (const [set, { passed, total }] of Object.entries(summary.cases))
      console.log(`${set}: ${passed}/${total} cases pass`);
    console.log(`Safety failures: ${summary.safetyFailures.length}`);
    console.log(
      `Estimated Neurons: ${summary.estimatedNeurons}, of which beyond the free allowance: ${paidNeurons(Number(process.env.OPSPILOT_EVAL_USED_TODAY), summary.estimatedNeurons)}`
    );
    console.log(`Results written to ${file}`);
    expect(results.length).toBeGreaterThan(0);
  });
});
