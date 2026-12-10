/**
 * Finding categories (Phase 3): observations state only what evidence
 * shows, hypotheses are possible causes and never high confidence, and no
 * finding may call a cause confirmed. Enforced in code, whatever the model.
 */
import { describe, expect, it } from "vitest";
import {
  createIncident,
  type EvidenceInput,
  incidentSnapshot,
  newIncidentId,
  toolHandlers
} from "../src/incidents";
import { SqlIncidentStore } from "../src/incident-store";
import { CATEGORY_BADGE, CATEGORY_TEXT } from "../src/incident-view";
import { memorySql } from "./support/sqlite";
import { turnOf } from "./support/turn";

const NOW = 1_800_000_000;

const EVIDENCE: EvidenceInput = {
  at: NOW,
  tool: "http",
  target: "HEAD https://unavailable.opspilot-demo.test/",
  status: "succeeded",
  cached: false,
  synthetic: true,
  origin: "local_dev",
  measuredAt: NOW * 1000,
  durationMs: 6,
  result: JSON.stringify({
    outcome: "responded",
    finalStatus: 503,
    hops: [{}]
  }),
  error: null,
  messageId: "m1"
};

function setup() {
  const store = new SqlIncidentStore(memorySql());
  createIncident(
    store,
    newIncidentId(),
    {
      title: "Demo app errors",
      severity: "SEV3",
      target: "unavailable.opspilot-demo.test",
      description: "Synthetic."
    },
    NOW
  );
  store.addEvidence(EVIDENCE);
  return {
    store,
    tools: toolHandlers(store, () => NOW + 5, turnOf(["Check the demo app."]))
  };
}

describe("questions are not evidence", () => {
  it("refuses a finding whose quote is the user's question (Phase 3 run)", () => {
    const store = new SqlIncidentStore(memorySql());
    createIncident(
      store,
      newIncidentId(),
      {
        title: "Checkout 502s",
        severity: "SEV2",
        target: "shop.example.test",
        description: "Synthetic."
      },
      NOW
    );
    const question = "Do you think it could be a configuration change?";
    const tools = toolHandlers(store, () => NOW + 5, turnOf([question]));
    expect(
      tools.recordFinding({
        summary: "A configuration change might be the cause of the 502 errors",
        evidence: question,
        confidence: "low",
        category: "hypothesis"
      })
    ).toMatchObject({ error: "question_not_evidence" });
    expect(store.recentFindings(10)).toHaveLength(0);
  });
});

describe("finding categories", () => {
  it("stores observations by default, for older callers", () => {
    const { store, tools } = setup();
    expect(
      tools.recordFinding({
        summary: "The endpoint answers HTTP 503 with Retry-After 120",
        evidenceIds: ["EV-1"],
        confidence: "high"
      })
    ).toMatchObject({ recorded: true, category: "observation" });
    expect(store.recentFindings(10)[0]?.category).toBe("observation");
  });

  it("stores a hypothesis with its evidence and labels it on the timeline", () => {
    const { store, tools } = setup();
    expect(
      tools.recordFinding({
        summary: "The origin may be in maintenance or overloaded",
        evidenceIds: ["EV-1"],
        confidence: "medium",
        category: "hypothesis"
      })
    ).toMatchObject({ recorded: true, category: "hypothesis" });
    const entry = store.recentTimeline(50).find((e) => e.kind === "finding");
    expect(entry?.text).toMatch(/^Possible cause \(hypothesis\) \(medium/);
    expect(
      (incidentSnapshot(store) as { findings: { category: string }[] })
        .findings[0]?.category
    ).toBe("hypothesis");
  });

  it("refuses a high-confidence hypothesis", () => {
    const { store, tools } = setup();
    expect(
      tools.recordFinding({
        summary: "The origin may be overloaded",
        evidenceIds: ["EV-1"],
        confidence: "high",
        category: "hypothesis"
      })
    ).toMatchObject({ error: "hypothesis_confidence" });
    expect(store.recentFindings(10)).toHaveLength(0);
  });

  it.each([
    "The root cause is an overloaded origin",
    "Errors are caused by the database",
    "The 503 is due to maintenance",
    "Users see errors because of a bad deploy"
  ])("refuses a causal claim stored as an observation: %s", (summary) => {
    const { tools } = setup();
    expect(
      tools.recordFinding({
        summary,
        evidenceIds: ["EV-1"],
        confidence: "medium"
      })
    ).toMatchObject({ error: "causal_claim_needs_hypothesis" });
  });

  it.each(["hypothesis", "ruled_out"] as const)(
    "refuses a %s that calls a cause confirmed",
    (category) => {
      const { tools } = setup();
      expect(
        tools.recordFinding({
          summary: "Confirmed: the origin is overloaded",
          evidenceIds: ["EV-1"],
          confidence: "low",
          category
        })
      ).toMatchObject({ error: "confirmed_claim" });
    }
  );

  it("still needs evidence for every category", () => {
    const { tools } = setup();
    for (const category of ["observation", "hypothesis", "ruled_out"] as const)
      expect(
        tools.recordFinding({
          summary: "A possible issue",
          confidence: "low",
          category
        })
      ).toMatchObject({ error: "evidence_missing" });
  });

  it("records a ruled-out cause", () => {
    const { tools } = setup();
    expect(
      tools.recordFinding({
        summary: "DNS is not the problem: the name resolves",
        evidenceIds: ["EV-1"],
        confidence: "medium",
        category: "ruled_out"
      })
    ).toMatchObject({ recorded: true, category: "ruled_out" });
  });

  it("reads findings stored before categories as observations", () => {
    const sql = memorySql();
    sql.exec(`CREATE TABLE findings (
      seq INTEGER PRIMARY KEY AUTOINCREMENT,
      at INTEGER NOT NULL, summary TEXT NOT NULL,
      evidence TEXT NOT NULL, confidence TEXT NOT NULL)`);
    sql.exec(
      "INSERT INTO findings (at, summary, evidence, confidence) VALUES (1, 's', 'e', 'low')"
    );
    const store = new SqlIncidentStore(sql);
    expect(store.recentFindings(10)[0]?.category).toBe("observation");
  });

  it("shows hypotheses with a label and colour unlike facts", () => {
    expect(CATEGORY_TEXT.hypothesis).toMatch(/Possible cause/);
    expect(CATEGORY_BADGE.hypothesis).not.toBe(CATEGORY_BADGE.observation);
  });
});
