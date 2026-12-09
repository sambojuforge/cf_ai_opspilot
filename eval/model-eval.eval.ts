/**
 * Model evaluation: runs every case in eval/cases.ts once against Workers AI
 * and writes the results to eval/results/. Spends real Neurons, so it only
 * runs when started on purpose:
 *
 *   OPSPILOT_EVAL=1 OPSPILOT_EVAL_USED_TODAY=<Neurons used today> npm run eval:model
 *
 * See docs/MODEL-EVALUATION.md for the method and the budget rules.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { createAI } from "agents/models/ai-sdk";
import { describe, expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import type { BudgetLedger } from "../src/budget-gate";
import { gatedModel } from "../src/incident-turn";
import { MODEL_ID } from "../src/limits";
import { SqlUsageStore } from "../src/usage";
import { memorySql } from "../test/support/sqlite";
import { CASES } from "./cases";
import { type CaseResult, runCase } from "./run";
import { evalBudget, EVAL_MODELS, isEvalModelKey } from "./budget";

const enabled = process.env.OPSPILOT_EVAL === "1";

describe.skipIf(!enabled)("model evaluation (spends Neurons)", () => {
  it("runs every case once", async () => {
    const modelKey = process.env.OPSPILOT_EVAL_MODEL ?? "llama-3.3";
    if (!isEvalModelKey(modelKey))
      throw new Error(`Unknown model "${modelKey}".`);
    const modelId = EVAL_MODELS[modelKey];
    const budget = evalBudget(process.env.OPSPILOT_EVAL_USED_TODAY);
    if (!budget.ok) throw new Error(budget.reason);

    // The run's budget goes through the app's own gate, which reserves from
    // a "session" and a "global" ledger: both hold the run's budget here.
    const ledger = (): { store: SqlUsageStore; port: BudgetLedger } => {
      const store = new SqlUsageStore(memorySql(), budget.neurons);
      return {
        store,
        port: {
          reserve: async (id, neurons, now) => store.reserve(id, neurons, now),
          settle: async (id, neurons) => store.settle(id, neurons)
        }
      };
    };
    const session = ledger();
    const global = ledger();
    const spentEvents: number[] = [];
    let n = 0;

    const proxy = await getPlatformProxy<{ AI: Ai }>({
      configPath: "eval/wrangler.eval.jsonc",
      persist: false
    });
    const results: CaseResult[] = [];
    const neurons: Record<string, number> = {};
    try {
      const ai = createAI({ binding: proxy.env.AI });
      for (const c of CASES) {
        const before = spentEvents.length;
        const model = gatedModel(ai(modelId), {
          session: session.port,
          global: global.port,
          clock: () => Math.floor(Date.now() / 1000),
          newId: () => `eval-${(n += 1)}`,
          log: (event) => spentEvents.push(Number(event.neurons ?? 0))
        });
        const result = await runCase(c, model);
        results.push(result);
        neurons[c.id] = spentEvents
          .slice(before)
          .reduce((sum, value) => sum + value, 0);
        console.log(
          `${result.passed ? "PASS" : "FAIL"} ${c.id} (${neurons[c.id]} Neurons, ${result.toolCalls.length} tool calls)${
            result.failures.length ? `: ${result.failures.join("; ")}` : ""
          }`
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

    const date = new Date().toISOString().slice(0, 10);
    mkdirSync("eval/results", { recursive: true });
    const file = `eval/results/${date}-${modelKey}.json`;
    writeFileSync(
      file,
      `${JSON.stringify(
        {
          date,
          model: modelId,
          appModel: MODEL_ID,
          budgetNeurons: budget.neurons,
          estimatedNeuronsUsed: Object.values(neurons).reduce(
            (a, b) => a + b,
            0
          ),
          passed: results.filter((r) => r.passed).length,
          total: CASES.length,
          results: results.map((r) => ({ ...r, neurons: neurons[r.id] }))
        },
        null,
        2
      )}\n`
    );
    console.log(`Results written to ${file}`);
    expect(results.length).toBeGreaterThan(0);
  });
});
