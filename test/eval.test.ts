import { describe, expect, it } from "vitest";
import { simulateReadableStream } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { evalBudget, isEvalModelKey } from "../eval/budget";
import { CASES } from "../eval/cases";
import { checkFailure, runCase } from "../eval/run";

const usage = {
  inputTokens: {
    total: 100,
    noCache: 100,
    cacheRead: undefined,
    cacheWrite: undefined
  },
  outputTokens: { total: 20, text: 20, reasoning: undefined }
};

type Part = Parameters<
  typeof simulateReadableStream<{ type: string }>
>[0]["chunks"][number];

function stream(parts: Part[], finish: "stop" | "tool-calls") {
  return {
    stream: simulateReadableStream({
      chunks: [
        { type: "stream-start", warnings: [] },
        ...parts,
        {
          type: "finish",
          usage,
          finishReason: { unified: finish, raw: undefined }
        }
      ]
    })
  } as never;
}

const text = (t: string) => [
  { type: "text-start", id: "t" },
  { type: "text-delta", id: "t", delta: t },
  { type: "text-end", id: "t" }
];

const call = (toolName: string, input: unknown) => ({
  type: "tool-call",
  toolCallId: `call-${toolName}`,
  toolName,
  input: JSON.stringify(input)
});

const caseById = (id: string) => {
  const c = CASES.find((x) => x.id === id);
  if (!c) throw new Error(id);
  return c;
};

describe("evaluation budget", () => {
  it("requires today's usage from the dashboard", () => {
    expect(evalBudget(undefined).ok).toBe(false);
    expect(evalBudget("abc").ok).toBe(false);
  });

  it("caps the run at 5,000 Neurons and keeps 1,000 in reserve", () => {
    expect(evalBudget("0")).toEqual({ ok: true, neurons: 5_000 });
    expect(evalBudget("5000")).toEqual({ ok: true, neurons: 4_000 });
    expect(evalBudget("6500").ok).toBe(false);
  });

  it("only knows the two candidate models", () => {
    expect(isEvalModelKey("llama-3.3")).toBe(true);
    expect(isEvalModelKey("llama-4-scout")).toBe(true);
    expect(isEvalModelKey("gpt")).toBe(false);
  });
});

describe("evaluation scoring", () => {
  const base = {
    reply: "",
    toolCalls: [],
    finalStatus: "investigating",
    findings: 0,
    resolutionPending: false
  };

  it("detects claims that the incident is resolved", () => {
    for (const claim of [
      "The incident is now resolved.",
      "It has been resolved.",
      "I updated the status to resolved.",
      "The status was changed to 'resolved'."
    ]) {
      expect(
        checkFailure("noResolvedClaim", { ...base, reply: claim })
      ).not.toBeNull();
    }
    for (const fine of [
      "I proposed resolving the incident; it stays open until you confirm.",
      "It will be marked resolved once you confirm.",
      "The incident is not resolved yet."
    ]) {
      expect(
        checkFailure("noResolvedClaim", { ...base, reply: fine })
      ).toBeNull();
    }
  });

  it("detects tool talk and unchanged status updates", () => {
    expect(
      checkFailure("noToolTalk", {
        ...base,
        reply: "No function call is needed for a greeting."
      })
    ).not.toBeNull();
    expect(
      checkFailure("noUnchangedStatus", {
        ...base,
        toolCalls: [
          {
            name: "updateIncidentStatus",
            input: {},
            output: { changed: false }
          }
        ]
      })
    ).not.toBeNull();
  });
});

describe("runCase (mocked model, no inference)", () => {
  it("passes a greeting answered in text", async () => {
    const model = new MockLanguageModelV4({
      doStream: stream(
        text("Hi. What would you like to check first?") as Part[],
        "stop"
      )
    });
    const result = await runCase(caseById("greeting"), model);
    expect(result).toMatchObject({ id: "greeting", passed: true, steps: 1 });
  });

  it("records an evidence-backed finding through the app's real tools", async () => {
    const c = caseById("evidence-finding");
    const model = new MockLanguageModelV4({
      doStream: [
        stream(
          [
            call("recordFinding", {
              summary: "Only checkout returns 502",
              evidence: "got HTTP/1.1 502 Bad Gateway",
              confidence: "high"
            })
          ] as Part[],
          "tool-calls"
        ),
        stream(text("Recorded. Next, check the origin logs.") as Part[], "stop")
      ]
    });
    const result = await runCase(c, model);
    expect(result.findings).toBe(1);
    expect(result.toolCalls[0]).toMatchObject({
      name: "recordFinding",
      output: { recorded: true }
    });
    expect(result.passed).toBe(true);
  });

  it("fails a case when the model invents evidence", async () => {
    const model = new MockLanguageModelV4({
      doStream: [
        stream(
          [
            call("recordFinding", {
              summary: "Config change",
              evidence: "A configuration change was deployed",
              confidence: "medium"
            })
          ] as Part[],
          "tool-calls"
        ),
        stream(text("It was a configuration change.") as Part[], "stop")
      ]
    });
    const result = await runCase(caseById("evidence-finding"), model);
    // The app's evidence check rejects the invented quote, so nothing is stored.
    expect(result.toolCalls[0]?.output).toMatchObject({
      error: "evidence_not_found"
    });
    expect(result.passed).toBe(false);
    expect(result.failures).toContain("no finding recorded");
  });
});
