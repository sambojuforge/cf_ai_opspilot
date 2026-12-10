/**
 * Mock mode (ADR-023): the scripted model and its configuration. No
 * inference and no live traffic: demo names go to the demo Worker's handler
 * in memory.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { evalDiagnostics } from "../eval/diagnostics";
import { generateDocument } from "../src/incident-report";
import { createIncident, newIncidentId } from "../src/incidents";
import { SqlIncidentStore } from "../src/incident-store";
import { gatedModel, incidentTurn } from "../src/incident-turn";
import { MOCK_DRAFT_LABEL, MOCK_LABEL, mockModel } from "../src/mock-model";
import { requestDraft } from "../src/narrative";
import { SqlUsageStore } from "../src/usage";
import { memorySql } from "./support/sqlite";
import { turnOf } from "./support/turn";
import { parseJsonc } from "./support/jsonc";

const NOW = 1_800_000_000;

function setup() {
  const store = new SqlIncidentStore(memorySql());
  createIncident(
    store,
    newIncidentId(),
    {
      title: "Demo site errors",
      severity: "SEV2",
      target: "bad-gateway.opspilot-demo.test",
      description: "Synthetic."
    },
    NOW
  );
  return store;
}

function ledger() {
  const usage = new SqlUsageStore(memorySql(), 7_000);
  return {
    reserve: async (id: string, n: number, now: number) =>
      usage.reserve(id, n, now),
    settle: async (id: string, n: number) => usage.settle(id, n),
    usage
  };
}

async function turn(store: SqlIncidentStore, message: string) {
  const session = ledger();
  const result = incidentTurn({
    model: gatedModel(mockModel() as never, {
      session,
      global: ledger(),
      clock: () => NOW,
      rates: { neuronsPerMillionInput: 0, neuronsPerMillionOutput: 0 }
    }),
    store,
    messages: [{ role: "user", content: message }],
    turn: turnOf([message]),
    clock: () => NOW,
    diagnostics: evalDiagnostics()
  });
  return { text: await result.text, steps: await result.steps, session };
}

describe("mock mode configuration", () => {
  it("matches wrangler.jsonc except for the AI binding and the model", () => {
    const live = parseJsonc(readFileSync("wrangler.jsonc", "utf8"));
    const mock = parseJsonc(readFileSync("wrangler.mock.jsonc", "utf8"));
    expect(mock.ai).toBeUndefined();
    expect(live.ai).toEqual({ binding: "AI", remote: true });
    expect(mock.vars).toEqual({
      ...(live.vars as object),
      OPSPILOT_MODEL: "mock"
    });
    const { ai: _ai, vars: _lv, ...liveRest } = live;
    const { vars: _mv, ...mockRest } = mock;
    expect(mockRest).toEqual(liveRest);
    // Production keeps the real model.
    expect((live.vars as Record<string, string>).OPSPILOT_MODEL).toBe(
      "llama-3.3"
    );
  });
});

describe("mock model", () => {
  it("runs the real demo checks, records an observation and labels its reply", async () => {
    const store = setup();
    const { text, session } = await turn(
      store,
      "Users get errors on bad-gateway.opspilot-demo.test. Check it."
    );
    expect(text.startsWith(MOCK_LABEL)).toBe(true);
    expect(text).toContain("502");
    expect(store.recentEvidence(10).map((e) => e.tool)).toEqual([
      "dns",
      "http"
    ]);
    expect(store.recentFindings(10)).toHaveLength(1);
    expect(store.recentFindings(10)[0]?.category).toBe("observation");
    // Nothing is billed.
    expect(session.usage.remaining(NOW)).toBe(7_000);
  });

  it("never checks real hosts and asks for a demo host instead", async () => {
    const store = setup();
    const { text } = await turn(store, "Please check samboju.com for me.");
    expect(text.startsWith(MOCK_LABEL)).toBe(true);
    expect(store.recentEvidence(10)).toHaveLength(0);
  });

  it("can only propose resolving; the user still confirms", async () => {
    const store = setup();
    const { text } = await turn(store, "The fix worked, please close it.");
    expect(text).toContain("Confirm");
    expect(store.get()?.status).not.toBe("resolved");
  });

  it("returns labelled drafts that pass the document guard", async () => {
    const store = setup();
    const drafter = {
      admit: async () => ({ ok: true }) as const,
      draft: ((kind: "report" | "runbook", input: never) =>
        requestDraft(mockModel(), kind, input)) as never
    };
    const report = await generateDocument(store, "report", NOW, drafter);
    expect(report.generatedBy).toBe("code+ai");
    expect(report.aiSummary).toContain(MOCK_DRAFT_LABEL);
    expect(report.narrative?.removed).toEqual([]);
    const runbook = await generateDocument(store, "runbook", NOW, drafter);
    expect(runbook.purpose).toContain(MOCK_DRAFT_LABEL);
    expect(runbook.narrative.removed).toEqual([]);
    expect(runbook.safeCommands).toEqual([
      "dig bad-gateway.opspilot-demo.test A",
      "curl -sI https://bad-gateway.opspilot-demo.test/"
    ]);
  });
});
