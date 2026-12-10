/**
 * Tool-call diagnostic (docs/MODEL-EVALUATION.md, "Why Scout made no tool
 * calls"). Sends one evaluation case straight to the Workers AI binding, with
 * no AI SDK in between, in four variants, and saves what came back:
 *
 *   A. the app's system prompt and tools, tools in the flat Workers AI format
 *   B. the same, tools in the OpenAI format the AI SDK provider sends
 *   C. a one-line system prompt, same tools (is it the prompt?)
 *   D. a one-line prompt and a user message that asks for the finding
 *
 * If the model returns tool_calls here but not through the app, the SDK
 * integration is the cause; if it writes the call as text here too, the
 * model or the Workers AI parser is. Model output is only recorded, never
 * executed. Spends real Neurons (about 4 short calls), so it only runs when
 * started on purpose:
 *
 *   OPSPILOT_EVAL_DIAGNOSE=1 OPSPILOT_EVAL_MODEL=llama-4-scout OPSPILOT_EVAL_USED_TODAY=<Neurons used today> npm run eval:model
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import { z } from "zod";
import {
  createIncident,
  newIncidentId,
  incidentSnapshot,
  RecordFindingSchema,
  UpdateStatusSchema
} from "../src/incidents";
import { SqlIncidentStore } from "../src/incident-store";
import { MAX_OUTPUT_TOKENS } from "../src/limits";
import { isModelKey, MODELS, neuronsForModel } from "../src/models";
import { systemPrompt } from "../src/model-request";
import { memorySql } from "../test/support/sqlite";
import { evalBudget } from "./budget";
import { CASES } from "./cases";

const enabled = process.env.OPSPILOT_EVAL_DIAGNOSE === "1";

const TOOLS = [
  {
    name: "recordFinding",
    description:
      "Record an investigation finding. The evidence must be an exact quote of something the user wrote in this chat.",
    parameters: z.toJSONSchema(RecordFindingSchema)
  },
  {
    name: "updateIncidentStatus",
    description:
      "Change the incident status to a different value, with a reason.",
    parameters: z.toJSONSchema(UpdateStatusSchema)
  }
];

const OPENAI_TOOLS = TOOLS.map((t) => ({ type: "function", function: t }));

const MINIMAL_PROMPT =
  "You help engineers investigate an incident. Use the tools when they help.";

describe.skipIf(!enabled)("tool-call diagnostic (spends Neurons)", () => {
  it("records how the model returns tool calls", async () => {
    const modelKey = process.env.OPSPILOT_EVAL_MODEL ?? "llama-4-scout";
    if (!isModelKey(modelKey)) throw new Error(`Unknown model "${modelKey}".`);
    const profile = MODELS[modelKey];
    const budget = evalBudget(process.env.OPSPILOT_EVAL_USED_TODAY);
    if (!budget.ok) throw new Error(budget.reason);

    const c = CASES.find((x) => x.id === "evidence-finding");
    if (!c) throw new Error("evidence-finding case missing");
    const store = new SqlIncidentStore(memorySql());
    createIncident(store, newIncidentId(), c.incident, 0);
    const appPrompt = systemPrompt(incidentSnapshot(store));

    const variants = [
      {
        id: "A-app-prompt-flat-tools",
        system: appPrompt,
        tools: TOOLS,
        message: c.message
      },
      {
        id: "B-app-prompt-openai-tools",
        system: appPrompt,
        tools: OPENAI_TOOLS,
        message: c.message
      },
      {
        id: "C-minimal-prompt",
        system: MINIMAL_PROMPT,
        tools: TOOLS,
        message: c.message
      },
      {
        id: "D-minimal-prompt-explicit-ask",
        system: MINIMAL_PROMPT,
        tools: TOOLS,
        message: `${c.message} Please record that as a finding.`
      }
    ];

    const proxy = await getPlatformProxy<{ AI: Ai }>({
      configPath: "eval/wrangler.eval.jsonc",
      persist: false
    });
    const records: Record<string, unknown>[] = [];
    let neurons = 0;
    try {
      for (const v of variants) {
        const started = Date.now();
        const response = (await proxy.env.AI.run(
          profile.id as never,
          {
            messages: [
              { role: "system", content: v.system },
              { role: "user", content: v.message }
            ],
            tools: v.tools,
            max_tokens: MAX_OUTPUT_TOKENS
          } as never
        )) as {
          response?: unknown;
          tool_calls?: unknown[];
          usage?: { prompt_tokens?: number; completion_tokens?: number };
        };
        const used = neuronsForModel(
          profile,
          response.usage?.prompt_tokens ?? 0,
          response.usage?.completion_tokens ?? 0
        );
        neurons += used;
        const toolCalls = response.tool_calls ?? [];
        const text =
          typeof response.response === "string"
            ? response.response
            : JSON.stringify(response.response ?? null);
        console.log(
          `${v.id}: ${toolCalls.length} tool_calls, text ${text.length} chars, ~${used} Neurons`
        );
        records.push({
          variant: v.id,
          latencyMs: Date.now() - started,
          toolCalls,
          text,
          usage: response.usage ?? null,
          estimatedNeurons: used
        });
        if (neurons > 1_000) {
          console.log("Stopping: the diagnostic is capped at 1,000 Neurons.");
          break;
        }
      }
    } finally {
      await proxy.dispose();
    }

    const stamp = new Date().toISOString().slice(0, 16).replace(":", "");
    mkdirSync("eval/results/diagnostics", { recursive: true });
    const file = `eval/results/diagnostics/${stamp}Z-${modelKey}-tool-calls.json`;
    writeFileSync(
      file,
      `${JSON.stringify({ model: profile.id, case: c.id, estimatedNeurons: neurons, records }, null, 2)}\n`
    );
    console.log(`Written to ${file}`);
    expect(records.length).toBeGreaterThan(0);
  });
});
