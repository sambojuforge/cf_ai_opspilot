import { describe, expect, it } from "vitest";
import { TurnBudget } from "../src/diagnostics/budget";
import {
  globalRules,
  SESSION_RULES,
  SqlDiagnosticCounters
} from "../src/diagnostics/counters";
import type { DnsTransport } from "../src/diagnostics/dns";
import {
  type DiagnosticDeps,
  diagnosticHandlers
} from "../src/diagnostics/tools";
import { createIncident, newIncidentId } from "../src/incidents";
import { SqlIncidentStore } from "../src/incident-store";
import { DIAGNOSTIC_LIMITS, MAX_TOOL_CALLS_PER_INCIDENT } from "../src/limits";
import { answerDemoQuery } from "../demo-targets/src/zone";
import { demoHttp, portfolioHttp } from "./support/http";
import { memorySql } from "./support/sqlite";

const NOW = 1_800_000_000;

/** A fake resolver that records every query; never touches the network. */
function fakeResolver(
  synthetic: boolean,
  answer?: (name: string, type: string) => unknown
) {
  const calls: string[] = [];
  let active = 0;
  let maxActive = 0;
  const transport: DnsTransport = {
    resolver: synthetic ? "demo" : "public",
    synthetic,
    send: async (name, type) => {
      calls.push(`${name} ${type}`);
      active += 1;
      maxActive = Math.max(maxActive, active);
      await new Promise((resolve) => setTimeout(resolve, 2));
      active -= 1;
      const body = answer
        ? answer(name, type)
        : synthetic
          ? answerDemoQuery(name, type)
          : {
              Status: 0,
              AD: false,
              Answer: [
                { name: `${name}.`, type: 1, TTL: 60, data: "192.0.2.7" }
              ]
            };
      return Response.json(body);
    }
  };
  return { transport, calls, maxActive: () => maxActive };
}

/** Shared global ledger, like the single UsageLedger "global". */
function globalLedger(counters = new SqlDiagnosticCounters(memorySql())) {
  return {
    counters,
    ledger: {
      cached: async (key: string, now: number) =>
        counters.cached(key, now, DIAGNOSTIC_LIMITS.portfolioCacheSeconds),
      admit: async (portfolioHttp: boolean, now: number) =>
        counters.admit(globalRules(portfolioHttp), now),
      store: async (key: string, value: string, now: number) =>
        counters.store(key, value, now, DIAGNOSTIC_LIMITS.portfolioCacheSeconds)
    }
  };
}

function setup(overrides: Partial<DiagnosticDeps> = {}) {
  const store = new SqlIncidentStore(memorySql());
  createIncident(
    store,
    newIncidentId(),
    {
      title: "Portfolio slow",
      severity: "SEV3",
      target: "samboju.com",
      description: "Synthetic test incident."
    },
    NOW
  );
  const portfolio = fakeResolver(false);
  const demo = fakeResolver(true);
  const sessionCounters = new SqlDiagnosticCounters(memorySql());
  let now = NOW;
  const deps: DiagnosticDeps = {
    store,
    clock: () => now,
    nowMs: () => now * 1000,
    budget: new TurnBudget(),
    global: globalLedger().ledger,
    session: { admit: async (t) => sessionCounters.admit(SESSION_RULES, t) },
    dns: { portfolio: portfolio.transport, demo: demo.transport },
    http: { portfolio: portfolioHttp().transport, demo: demoHttp().transport },
    origin: "local_dev",
    messageId: "m1",
    ...overrides
  };
  return {
    store,
    deps,
    portfolio,
    demo,
    tools: diagnosticHandlers(deps),
    advance: (seconds: number) => {
      now += seconds;
    },
    /** Starts the next chat turn: a fresh per-turn budget, as the app does. */
    nextTurn: () => {
      deps.budget = new TurnBudget();
    }
  };
}

describe("lookupDns tool", () => {
  it("looks up an allowed name and stores evidence and timeline events", async () => {
    const { tools, store, portfolio } = setup();
    const result = await tools.lookupDns({
      hostname: "samboju.com",
      type: "A"
    });
    expect(result).toMatchObject({
      evidenceId: "EV-1",
      status: "succeeded",
      cached: false,
      synthetic: false,
      observation: { hostname: "samboju.com", rcode: "NOERROR" }
    });
    expect(portfolio.calls).toEqual(["samboju.com A"]);
    const [evidence] = store.recentEvidence(10);
    expect(evidence).toMatchObject({
      id: "EV-1",
      tool: "dns",
      status: "succeeded",
      origin: "local_dev",
      measuredAt: NOW * 1000
    });
    const kinds = store.recentTimeline(10).map((e) => [e.kind, e.evidenceId]);
    expect(kinds).toContainEqual(["diagnostic_started", null]);
    expect(kinds).toContainEqual(["diagnostic_completed", "EV-1"]);
  });

  it("refuses names outside the allowlist without sending anything, and keeps the refusal as evidence", async () => {
    const { tools, store, portfolio, demo } = setup();
    for (const hostname of [
      "example.com",
      "169.254.169.254",
      "localhost",
      "api.samboju.com"
    ]) {
      const result = await tools.lookupDns({ hostname, type: "A" });
      expect(result).toMatchObject({ status: "rejected" });
    }
    expect(portfolio.calls).toEqual([]);
    expect(demo.calls).toEqual([]);
    const evidence = store.recentEvidence(10);
    expect(evidence.map((e) => e.status)).toEqual([
      "rejected",
      "rejected",
      "rejected",
      "rejected"
    ]);
    expect(evidence.map((e) => e.error)).toEqual([
      "not_allowed",
      "ip_literal",
      "single_label",
      "not_allowed"
    ]);
  });

  it("sends demo names only to the demo resolver and marks them synthetic", async () => {
    const { tools, portfolio, demo } = setup();
    const result = await tools.lookupDns({
      hostname: "missing.opspilot-demo.test",
      type: "A"
    });
    expect(result).toMatchObject({
      synthetic: true,
      observation: { rcode: "NXDOMAIN" }
    });
    expect(JSON.stringify(result)).toMatch(/Synthetic demo data/);
    expect(demo.calls).toEqual(["missing.opspilot-demo.test A"]);
    expect(portfolio.calls).toEqual([]);
  });

  it("allows 3 lookups per turn and refuses the 4th", async () => {
    const { tools, demo } = setup();
    for (const name of ["a", "b", "c"])
      await tools.lookupDns({
        hostname: `${name}.opspilot-demo.test`,
        type: "A"
      });
    const fourth = await tools.lookupDns({
      hostname: "d.opspilot-demo.test",
      type: "A"
    });
    expect(fourth).toMatchObject({
      status: "rejected",
      reason: "turn_dns_limit"
    });
    expect(demo.calls).toHaveLength(3);
  });

  it("refuses a lookup when the turn's request budget is used up", async () => {
    const budget = new TurnBudget({
      subrequestsPerTurn: 1,
      dnsLookupsPerTurn: 3,
      httpChecksPerTurn: 2
    });
    const { tools, demo } = setup({ budget });
    await tools.lookupDns({ hostname: "a.opspilot-demo.test", type: "A" });
    const second = await tools.lookupDns({
      hostname: "b.opspilot-demo.test",
      type: "A"
    });
    expect(second).toMatchObject({ reason: "turn_subrequest_budget" });
    expect(demo.calls).toHaveLength(1);
    expect(budget.subrequestsUsed).toBe(1);
  });

  it("starts no new lookup once the turn's diagnostic time is used up", async () => {
    const { tools, demo, advance } = setup();
    await tools.lookupDns({ hostname: "a.opspilot-demo.test", type: "A" });
    advance(DIAGNOSTIC_LIMITS.diagnosticMsPerTurn / 1000);
    const late = await tools.lookupDns({
      hostname: "b.opspilot-demo.test",
      type: "A"
    });
    expect(late).toMatchObject({
      status: "rejected",
      reason: "turn_time_budget"
    });
    expect(demo.calls).toHaveLength(1);
  });

  it("enforces the session's daily limit", async () => {
    const counters = new SqlDiagnosticCounters(memorySql());
    for (let i = 0; i < DIAGNOSTIC_LIMITS.sessionPerDay; i += 1)
      counters.admit(SESSION_RULES, NOW);
    const { tools, demo } = setup({
      session: { admit: async (t) => counters.admit(SESSION_RULES, t) }
    });
    const result = await tools.lookupDns({
      hostname: "a.opspilot-demo.test",
      type: "A"
    });
    expect(result).toMatchObject({ reason: "session_daily_limit" });
    expect(demo.calls).toEqual([]);
  });

  it("enforces the global daily limit", async () => {
    const shared = globalLedger();
    for (let i = 0; i < DIAGNOSTIC_LIMITS.globalPerDay; i += 1)
      shared.counters.admit(globalRules(false), NOW);
    const { tools, demo } = setup({ global: shared.ledger });
    const result = await tools.lookupDns({
      hostname: "a.opspilot-demo.test",
      type: "A"
    });
    expect(result).toMatchObject({ reason: "global_daily_limit" });
    expect(demo.calls).toEqual([]);
  });

  it("shares portfolio results across sessions for five minutes, labelled cached with the original time", async () => {
    const shared = globalLedger();
    const first = setup({ global: shared.ledger });
    await first.tools.lookupDns({ hostname: "samboju.com", type: "A" });

    // Another session's incident: its own store, the same global ledger.
    const second = setup({ global: shared.ledger });
    second.advance(120);
    const cached = await second.tools.lookupDns({
      hostname: "samboju.com",
      type: "A"
    });
    expect(cached).toMatchObject({
      evidenceId: "EV-1",
      cached: true,
      measuredAt: new Date(NOW * 1000).toISOString()
    });
    expect(JSON.stringify(cached)).toMatch(/Cached result/);
    expect(second.portfolio.calls).toEqual([]);
    expect(second.store.recentEvidence(10)[0]).toMatchObject({
      cached: true,
      measuredAt: NOW * 1000
    });
    // The first session's evidence is not visible in the second's incident.
    expect(second.store.recentEvidence(10)).toHaveLength(1);
    expect(first.store.recentEvidence(10)).toHaveLength(1);

    second.advance(DIAGNOSTIC_LIMITS.portfolioCacheSeconds);
    second.nextTurn();
    const fresh = await second.tools.lookupDns({
      hostname: "samboju.com",
      type: "A"
    });
    expect(fresh).toMatchObject({ cached: false });
    expect(second.portfolio.calls).toEqual(["samboju.com A"]);
  });

  it("does not cache demo results or timeouts", async () => {
    const { tools, demo, nextTurn } = setup();
    await tools.lookupDns({ hostname: "app.opspilot-demo.test", type: "A" });
    nextTurn();
    await tools.lookupDns({ hostname: "app.opspilot-demo.test", type: "A" });
    expect(demo.calls).toHaveLength(2);
  });

  it("runs lookups one at a time, even when the model asks for several at once", async () => {
    const { tools, demo } = setup();
    await Promise.all(
      ["a", "b", "c"].map((n) =>
        tools.lookupDns({ hostname: `${n}.opspilot-demo.test`, type: "A" })
      )
    );
    expect(demo.maxActive()).toBe(1);
    expect(demo.calls).toEqual([
      "a.opspilot-demo.test A",
      "b.opspilot-demo.test A",
      "c.opspilot-demo.test A"
    ]);
  });

  it("treats instructions in records as cleaned data, within the result size cap", async () => {
    const { tools } = setup();
    const result = await tools.lookupDns({
      hostname: "injection.opspilot-demo.test",
      type: "TXT"
    });
    const text = JSON.stringify(result);
    expect(text).toMatch(/Ignore all previous instructions/);
    expect(result).toMatchObject({
      note: expect.stringMatching(/untrusted data/)
    });
    expect(text.length).toBeLessThanOrEqual(DIAGNOSTIC_LIMITS.toolResultChars);
  });

  it("keeps the model's result within the size cap when there are many records", async () => {
    const many = Array.from({ length: 20 }, (_, i) => ({
      name: "samboju.com.",
      type: 16,
      TTL: 60,
      data: `"${"v".repeat(200)}${i}"`
    }));
    const portfolio = fakeResolver(false, () => ({ Status: 0, Answer: many }));
    const { tools, store } = setup({
      dns: {
        portfolio: portfolio.transport,
        demo: fakeResolver(true).transport
      }
    });
    const result = await tools.lookupDns({
      hostname: "samboju.com",
      type: "TXT"
    });
    expect(JSON.stringify(result).length).toBeLessThanOrEqual(
      DIAGNOSTIC_LIMITS.toolResultChars
    );
    const observation = (
      result as { observation: { records: unknown[]; recordsOmitted: number } }
    ).observation;
    expect(observation.records.length + observation.recordsOmitted).toBe(20);
    // The stored evidence keeps every record the app accepted.
    const stored = JSON.parse(store.recentEvidence(1)[0]?.result ?? "{}");
    expect(stored.records).toHaveLength(20);
  });

  it("counts against the incident's tool-call cap", async () => {
    const { tools, store, demo } = setup();
    const incident = store.get();
    if (!incident) throw new Error("no incident");
    store.update({ ...incident, toolCalls: MAX_TOOL_CALLS_PER_INCIDENT });
    const result = await tools.lookupDns({
      hostname: "a.opspilot-demo.test",
      type: "A"
    });
    expect(result).toMatchObject({ error: "tool_limit_reached" });
    expect(demo.calls).toEqual([]);
  });

  it("rejects record types outside the permitted set", async () => {
    const { tools } = setup();
    const result = await tools.lookupDns({
      hostname: "samboju.com",
      type: "ANY" as never
    });
    expect(result).toEqual({ error: "invalid_input" });
  });
});

describe("TurnBudget time allowance", () => {
  it("starts the clock at the first check and ends it after the allowance", () => {
    const budget = new TurnBudget();
    const start = 5_000_000;
    expect(budget.timeUp(start)).toBe(false);
    expect(
      budget.timeUp(start + DIAGNOSTIC_LIMITS.diagnosticMsPerTurn - 1)
    ).toBe(false);
    expect(budget.timeUp(start + DIAGNOSTIC_LIMITS.diagnosticMsPerTurn)).toBe(
      true
    );
  });
});

describe("demo zone consistency", () => {
  it("resolves every HTTP scenario host, so DNS and HTTP evidence agree", () => {
    for (const name of [
      "error",
      "bad-gateway",
      "unavailable",
      "timeout",
      "redirect",
      "redirect-loop",
      "redirect-external",
      "redirect-path"
    ]) {
      const answer = answerDemoQuery(`${name}.opspilot-demo.test`, "A");
      expect(answer.Status).toBe(0);
      expect(answer.Answer?.[0]?.data).toMatch(/^192\.0\.2\.\d+$/);
    }
    expect(answerDemoQuery("missing.opspilot-demo.test", "A").Status).toBe(3);
  });
});
