import { describe, expect, it } from "vitest";
import { simulateReadableStream, streamText, wrapLanguageModel } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import {
  admissionMessage,
  type BudgetLedger,
  budgetGate,
  estimateInputTokens,
  fitPrompt,
  limitMessage,
  measuredNeurons
} from "../src/budget-gate";
import { MAX_INPUT_TOKENS, TURN_NEURONS } from "../src/limits";
import { neuronsFor, SqlUsageStore } from "../src/usage";
import { memorySql } from "./support/sqlite";

const NOON = Date.UTC(2026, 11, 9, 12) / 1000;

function ledger(limit: number) {
  const store = new SqlUsageStore(memorySql(), limit);
  const port: BudgetLedger = {
    reserve: async (id, n, now) => store.reserve(id, n, now),
    settle: async (id, n) => store.settle(id, n)
  };
  return { store, port };
}

function usage(input: number | undefined, output: number | undefined) {
  return {
    inputTokens: {
      total: input,
      noCache: input,
      cacheRead: undefined,
      cacheWrite: undefined
    },
    outputTokens: { total: output, text: output, reasoning: undefined }
  };
}

function replyModel(reported = usage(100, 10)) {
  return new MockLanguageModelV4({
    doStream: async () => ({
      stream: simulateReadableStream({
        chunks: [
          { type: "stream-start" as const, warnings: [] },
          { type: "text-start" as const, id: "t" },
          { type: "text-delta" as const, id: "t", delta: "model reply" },
          { type: "text-end" as const, id: "t" },
          {
            type: "finish" as const,
            usage: reported,
            finishReason: { unified: "stop" as const, raw: undefined }
          }
        ]
      })
    })
  });
}

async function run(
  model: MockLanguageModelV4,
  ledgers: { session: BudgetLedger; global: BudgetLedger },
  prompt = "hello"
) {
  const events: Record<string, unknown>[] = [];
  const wrapped = wrapLanguageModel({
    model,
    middleware: budgetGate({
      ...ledgers,
      clock: () => NOON,
      log: (e) => events.push(e)
    })
  });
  const result = streamText({ model: wrapped, prompt, maxOutputTokens: 512 });
  return { text: await result.text, events };
}

describe("budget gate (mocked model, no inference)", () => {
  it("reserves before the call and settles to the reported usage", async () => {
    const session = ledger(2_000);
    const global = ledger(7_000);
    const model = replyModel();
    const { text, events } = await run(model, {
      session: session.port,
      global: global.port
    });
    expect(text).toBe("model reply");
    expect(model.doStreamCalls).toHaveLength(1);
    const used = neuronsFor(100, 10);
    expect(session.store.remaining(NOON)).toBe(2_000 - used);
    expect(global.store.remaining(NOON)).toBe(7_000 - used);
    expect(events[0]).toMatchObject({
      event: "model_call",
      inputTokens: 100,
      outputTokens: 10,
      neurons: used
    });
    // The log line never carries prompt or reply text.
    expect(JSON.stringify(events)).not.toContain("hello");
    expect(JSON.stringify(events)).not.toContain("model reply");
  });

  it("does not call the model when the session budget is spent", async () => {
    const session = ledger(10);
    const global = ledger(7_000);
    const model = replyModel();
    const { text } = await run(model, {
      session: session.port,
      global: global.port
    });
    expect(model.doStreamCalls).toHaveLength(0);
    expect(text).toBe(limitMessage("session", NOON));
    expect(global.store.remaining(NOON)).toBe(7_000);
  });

  it("releases the session reservation when the global budget refuses", async () => {
    const session = ledger(2_000);
    const global = ledger(10);
    const model = replyModel();
    const { text } = await run(model, {
      session: session.port,
      global: global.port
    });
    expect(model.doStreamCalls).toHaveLength(0);
    expect(text).toBe(limitMessage("global", NOON));
    expect(session.store.remaining(NOON)).toBe(2_000);
  });

  it("answers with the monthly message when the month is spent", async () => {
    const session = ledger(2_000);
    const store = new SqlUsageStore(memorySql(), 7_000, 10);
    const global: BudgetLedger = {
      reserve: async (id, n, now) => store.reserve(id, n, now),
      settle: async (id, n) => store.settle(id, n)
    };
    const model = replyModel();
    const { text } = await run(model, { session: session.port, global });
    expect(model.doStreamCalls).toHaveLength(0);
    expect(text).toBe(limitMessage("month", NOON));
    expect(session.store.remaining(NOON)).toBe(2_000);
  });

  it("fails closed: no model call when a ledger can't be reached", async () => {
    const session = ledger(2_000);
    const broken: BudgetLedger = {
      reserve: async () => {
        throw new Error("storage unavailable");
      },
      settle: async () => undefined
    };
    const model = replyModel();
    await run(model, { session: session.port, global: broken }).catch(
      () => undefined
    );
    expect(model.doStreamCalls).toHaveLength(0);
  });

  it("keeps the worst case charged when the model reports no usage", async () => {
    const session = ledger(2_000);
    const global = ledger(7_000);
    const { events } = await run(replyModel(usage(undefined, undefined)), {
      session: session.port,
      global: global.port
    });
    const reserved = events[0]?.reservedNeurons as number;
    expect(reserved).toBeGreaterThan(0);
    expect(events[0]?.neurons).toBe(reserved);
    expect(session.store.remaining(NOON)).toBe(2_000 - reserved);
  });

  it("refuses a message too large for the input cap", async () => {
    const session = ledger(2_000);
    const global = ledger(7_000);
    const model = replyModel();
    const { text } = await run(
      model,
      { session: session.port, global: global.port },
      "x".repeat(MAX_INPUT_TOKENS * 4)
    );
    expect(model.doStreamCalls).toHaveLength(0);
    expect(text).toBe(limitMessage("input", NOON));
    expect(session.store.remaining(NOON)).toBe(2_000);
  });

  it("stops a turn once its allowance is used", async () => {
    const session = ledger(100_000);
    const global = ledger(100_000);
    const gate = budgetGate({
      session: session.port,
      global: global.port,
      clock: () => NOON
    });
    // A large prompt and no reported usage: each call stays charged at its
    // worst case, so the turn allowance runs out after a few calls.
    const params = {
      prompt: [
        {
          role: "user" as const,
          content: [
            { type: "text" as const, text: "x".repeat(MAX_INPUT_TOKENS * 2.5) }
          ]
        }
      ],
      maxOutputTokens: 512
    };
    const model = replyModel(usage(undefined, undefined));
    const texts: string[] = [];
    let calls = 0;
    for (let i = 0; i < 5; i++) {
      const result = await gate.wrapStream!({
        doStream: async () => {
          calls += 1;
          return model.doStream(params);
        },
        doGenerate: async () => {
          throw new Error("unused");
        },
        params,
        model
      });
      const reader = result.stream.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value.type === "text-delta") texts.push(value.delta);
      }
    }
    const perCall = neuronsFor(estimateInputTokens(params), 512);
    const allowed = Math.floor(TURN_NEURONS / perCall);
    expect(calls).toBe(allowed);
    expect(texts.filter((t) => t === limitMessage("turn", NOON))).toHaveLength(
      5 - allowed
    );
  });

  it("refuses non-streaming calls", async () => {
    const gate = budgetGate({
      session: ledger(1).port,
      global: ledger(1).port,
      clock: () => NOON
    });
    await expect(
      gate.wrapGenerate!({
        doGenerate: async () => {
          throw new Error("must not run");
        },
        doStream: async () => {
          throw new Error("must not run");
        },
        params: { prompt: [] },
        model: replyModel()
      })
    ).rejects.toThrow("only streaming");
  });
});

describe("fitPrompt", () => {
  const msg = (role: "user" | "assistant", text: string) =>
    role === "user"
      ? { role, content: [{ type: "text" as const, text }] }
      : { role, content: [{ type: "text" as const, text }] };

  it("drops the oldest turns first and keeps the system prompt", () => {
    const big = "y".repeat(MAX_INPUT_TOKENS * 2);
    const params = {
      prompt: [
        { role: "system" as const, content: "rules" },
        msg("user", big),
        msg("assistant", big),
        msg("user", "latest question")
      ]
    };
    const fitted = fitPrompt(params);
    expect(fitted?.prompt.map((m) => m.role)).toEqual(["system", "user"]);
    expect(JSON.stringify(fitted?.prompt)).toContain("latest question");
  });

  it("leaves a prompt that fits unchanged", () => {
    const params = { prompt: [msg("user", "a"), msg("assistant", "b")] };
    expect(fitPrompt(params)?.prompt).toEqual(params.prompt);
  });

  it("returns null when the latest message alone is too large", () => {
    const params = { prompt: [msg("user", "z".repeat(MAX_INPUT_TOKENS * 4))] };
    expect(fitPrompt(params)).toBeNull();
  });
});

describe("measuredNeurons", () => {
  it("uses reported tokens, or the reservation when they are missing", () => {
    expect(measuredNeurons(usage(1_000, 100), 500)).toBe(
      neuronsFor(1_000, 100)
    );
    expect(measuredNeurons(usage(undefined, 100), 500)).toBe(500);
    expect(measuredNeurons(undefined, 500)).toBe(500);
  });
});

describe("admissionMessage", () => {
  it("explains each refusal and allows admitted messages", () => {
    expect(admissionMessage({ ok: true })).toBeNull();
    expect(
      admissionMessage({ ok: false, reason: "too_fast", retryAfterSeconds: 2 })
    ).toBe("Please wait 2 seconds before sending another message.");
    expect(
      admissionMessage({
        ok: false,
        reason: "daily_messages",
        retryAfterSeconds: 3_000
      })
    ).toContain(
      "daily message limit. It resets at 00:00 UTC, in about 1 hour."
    );
  });
});
