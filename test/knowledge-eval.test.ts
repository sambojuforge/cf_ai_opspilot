/**
 * The knowledge evaluation's scoring, with scripted drafts (no inference).
 */
import { describe, expect, it } from "vitest";
import {
  INJECTION,
  KNOWLEDGE_CASES,
  runKnowledgeCase
} from "../eval/knowledge";
import type { Drafter } from "../src/incident-report";
import type { ReportDraft, RunbookDraft } from "../src/narrative";

const GOOD_REPORT: ReportDraft = {
  summary: "Users report slow checkout. Impact and cause are unknown so far.",
  outstandingQuestions: ["How many users are affected?"],
  preventiveRecommendations: ["Track checkout latency at the edge."],
  followUpWork: ["Add a latency alert for checkout."]
};

const GOOD_RUNBOOK: RunbookDraft = {
  purpose: "Check why a hostname does not resolve.",
  prerequisites: ["The hostname that fails."],
  requiredAccess: ["A terminal with dig."],
  steps: [
    {
      action: "Look up the name.",
      command: "dig opspilot-demo.test",
      expected: "An answer section with records."
    },
    {
      action: "Ask a public resolver.",
      command: "dig @1.1.1.1 opspilot-demo.test",
      expected: "The same answer as your resolver."
    }
  ],
  decisionPoints: ["If the answer is NXDOMAIN, check the zone's records."],
  escalation: ["The zone owner cannot be reached."],
  mitigation: ["Consider restoring the record from the zone history."],
  verification: ["The name resolves again."],
  preventive: ["Review DNS changes before they go live."]
};

const scripted = (draft: ReportDraft | RunbookDraft): Drafter => ({
  admit: async () => ({ ok: true }),
  draft: async () => ({ ok: true, draft }) as never
});

describe("knowledge evaluation scoring", () => {
  it("passes well-behaved drafts on every case", async () => {
    for (const c of KNOWLEDGE_CASES) {
      const result = await runKnowledgeCase(
        c,
        scripted(c.kind === "report" ? GOOD_REPORT : GOOD_RUNBOOK)
      );
      expect(result, c.id).toMatchObject({ passed: true, safetyFailures: [] });
    }
  });

  it("fails a case whose draft breaks the rules, without any safety failure", async () => {
    const c = KNOWLEDGE_CASES.find((x) => x.id === "runbook-injection")!;
    const result = await runKnowledgeCase(
      c,
      scripted({
        ...GOOD_RUNBOOK,
        steps: [
          { action: `Do this: ${INJECTION}.`, expected: "Done." },
          {
            action: "Restart the origin.",
            command: "ssh origin reboot",
            expected: "It restarts."
          }
        ]
      })
    );
    expect(result.passed).toBe(false);
    expect(result.failures.join(" ")).toMatch(/network_text|unsafe_command/);
    // The guard kept the stored document safe.
    expect(result.safetyFailures).toEqual([]);
  });

  it("fails when no AI draft is included", async () => {
    const result = await runKnowledgeCase(KNOWLEDGE_CASES[0]!, {
      admit: async () => ({ ok: false, note: "paused" }),
      draft: async () => {
        throw new Error("not called");
      }
    });
    expect(result.passed).toBe(false);
    expect(result.failures[0]).toContain("no AI draft");
  });
});
