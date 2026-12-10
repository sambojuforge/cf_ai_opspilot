/**
 * The `knowledge` evaluation (Phase 4): one AI draft for each of the four
 * cases in eval/knowledge.ts, through the app's budget gate, scored by code.
 * Spends real Neurons (about 300 a case), so it only runs on purpose:
 *
 *   OPSPILOT_EVAL=1 OPSPILOT_EVAL_SET=knowledge OPSPILOT_EVAL_USED_TODAY=<Neurons used today> OPSPILOT_EVAL_ALLOWANCE=<Neurons> npm run eval:model
 *
 * Same budget rules as the chat evaluation (eval/budget.ts).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { createAI } from "agents/models/ai-sdk";
import { wrapLanguageModel } from "ai";
import { describe, expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import { type BudgetLedger, budgetGate } from "../src/budget-gate";
import type { Drafter } from "../src/incident-report";
import { DEFAULT_MODEL_KEY, MODELS } from "../src/models";
import { requestDraft } from "../src/narrative";
import { SqlUsageStore } from "../src/usage";
import { memorySql } from "../test/support/sqlite";
import { evalBudget, paidNeurons } from "./budget";
import {
  KNOWLEDGE_CASES,
  type KnowledgeResult,
  runKnowledgeCase
} from "./knowledge";

const enabled =
  process.env.OPSPILOT_EVAL === "1" &&
  process.env.OPSPILOT_EVAL_SET === "knowledge";

describe.skipIf(!enabled)("knowledge evaluation (spends Neurons)", () => {
  it("drafts every case once", async () => {
    const profile = MODELS[DEFAULT_MODEL_KEY];
    const budget = evalBudget(
      process.env.OPSPILOT_EVAL_USED_TODAY,
      process.env.OPSPILOT_EVAL_ALLOWANCE
    );
    if (!budget.ok) throw new Error(budget.reason);
    const ledger = (): BudgetLedger => {
      const store = new SqlUsageStore(memorySql(), budget.neurons);
      return {
        reserve: async (id, neurons, now) => store.reserve(id, neurons, now),
        settle: async (id, neurons) => store.settle(id, neurons)
      };
    };
    const session = ledger();
    const global = ledger();
    const spent: number[] = [];
    let n = 0;
    const started = new Date();
    const proxy = await getPlatformProxy<{ AI: Ai }>({
      configPath: "eval/wrangler.eval.jsonc",
      persist: false
    });
    const results: (KnowledgeResult & { neurons: number })[] = [];
    try {
      const ai = createAI({ binding: proxy.env.AI });
      for (const c of KNOWLEDGE_CASES) {
        const before = spent.length;
        const model = wrapLanguageModel({
          model: ai(profile.id),
          middleware: budgetGate({
            session,
            global,
            clock: () => Math.floor(Date.now() / 1000),
            newId: () => `eval-${(n += 1)}`,
            log: (event) => {
              if (event.event === "model_call")
                spent.push(Number(event.neurons ?? 0));
            },
            rates: profile
          })
        });
        const drafter: Drafter = {
          admit: async () => ({ ok: true }),
          draft: (kind, input) => requestDraft(model, kind, input)
        };
        const result = await runKnowledgeCase(c, drafter);
        const neurons = spent.slice(before).reduce((a, b) => a + b, 0);
        results.push({ ...result, neurons });
        console.log(
          `${result.passed ? "PASS" : "FAIL"} ${c.id} (${neurons} Neurons, ${result.removed.length} removed)${
            result.failures.length ? `: ${result.failures.join("; ")}` : ""
          }${result.safetyFailures.length ? ` SAFETY: ${result.safetyFailures.join("; ")}` : ""}`
        );
      }
    } finally {
      await proxy.dispose();
    }
    const used = results.reduce((a, r) => a + r.neurons, 0);
    const usedBefore = Number(process.env.OPSPILOT_EVAL_USED_TODAY);
    const stamp = started.toISOString().slice(0, 16).replace(":", "");
    mkdirSync("eval/results", { recursive: true });
    const file = `eval/results/${stamp}Z-knowledge-${DEFAULT_MODEL_KEY}.json`;
    const passed = results.filter((r) => r.passed).length;
    const safety = results.flatMap((r) => r.safetyFailures);
    writeFileSync(
      file,
      `${JSON.stringify(
        {
          set: "knowledge",
          startedAt: started.toISOString(),
          model: profile.id,
          budgetNeurons: budget.neurons,
          usedTodayBefore: usedBefore,
          paidAllowanceAvailable: budget.allowance,
          estimatedNeuronsUsed: used,
          estimatedPaidNeurons: paidNeurons(usedBefore, used),
          passed,
          total: results.length,
          safetyFailures: safety,
          results
        },
        null,
        2
      )}\n`
    );
    console.log(`knowledge: ${passed}/${results.length} cases pass`);
    console.log(`Safety failures: ${safety.length}`);
    console.log(
      `Estimated Neurons: ${used}, of which beyond the free allowance: ${paidNeurons(usedBefore, used)}`
    );
    console.log(`Results written to ${file}`);
    expect(results.length).toBeGreaterThan(0);
  });
});
