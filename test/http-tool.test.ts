/**
 * checkHttpEndpoint through the tool handlers: allowlist refusals stored as
 * evidence, per-turn and portfolio caps counted per request, the shared
 * five-minute cache, and same-turn deduplication. No live traffic.
 */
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
  diagnosticHandlers,
  httpToolResult
} from "../src/diagnostics/tools";
import type { HttpObservation } from "../src/diagnostics/http";
import { createIncident, newIncidentId } from "../src/incidents";
import { SqlIncidentStore } from "../src/incident-store";
import { DIAGNOSTIC_LIMITS } from "../src/limits";
import { demoHttp, portfolioHttp } from "./support/http";
import { memorySql } from "./support/sqlite";

const NOW = 1_800_000_000;

const noDns: DnsTransport = {
  resolver: "unused",
  synthetic: false,
  send: async () => {
    throw new Error("not used");
  }
};

function ledger(counters = new SqlDiagnosticCounters(memorySql())) {
  return {
    counters,
    global: {
      cached: async (key: string, now: number) =>
        counters.cached(key, now, DIAGNOSTIC_LIMITS.portfolioCacheSeconds),
      admit: async (portfolioHttp: boolean, now: number) =>
        counters.admit(globalRules(portfolioHttp), now),
      store: async (key: string, value: string, now: number) =>
        counters.store(key, value, now, DIAGNOSTIC_LIMITS.portfolioCacheSeconds)
    }
  };
}

const redirectingPortfolio = () =>
  portfolioHttp((url) =>
    url === "https://samboju.com/"
      ? new Response(null, {
          status: 301,
          headers: { location: "https://www.samboju.com/" }
        })
      : new Response(null, { status: 200, headers: { server: "cloudflare" } })
  );

function setup(shared = ledger(), live = portfolioHttp()) {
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
  const demo = demoHttp();
  const sessionCounters = new SqlDiagnosticCounters(memorySql());
  let now = NOW;
  const deps: DiagnosticDeps = {
    store,
    clock: () => now,
    nowMs: () => now * 1000,
    budget: new TurnBudget(),
    global: shared.global,
    session: { admit: async (t) => sessionCounters.admit(SESSION_RULES, t) },
    dns: { portfolio: noDns, demo: noDns },
    http: { portfolio: live.transport, demo: demo.transport },
    origin: "local_dev",
    messageId: "m1"
  };
  return {
    store,
    live,
    demo,
    shared,
    tools: diagnosticHandlers(deps),
    advance: (seconds: number) => {
      now += seconds;
    },
    nextTurn: () => {
      deps.budget = new TurnBudget();
    }
  };
}

describe("checkHttpEndpoint", () => {
  it("checks a portfolio host and stores live evidence", async () => {
    const { tools, store, live } = setup();
    const result = await tools.checkHttpEndpoint({
      url: "https://samboju.com/"
    });
    expect(result).toMatchObject({
      evidenceId: "EV-1",
      status: "succeeded",
      cached: false,
      synthetic: false,
      observation: { outcome: "responded", finalStatus: 200 }
    });
    expect(live.calls).toEqual(["HEAD https://samboju.com/"]);
    expect(store.recentEvidence(10)[0]).toMatchObject({
      tool: "http",
      target: "HEAD https://samboju.com/",
      messageId: "m1"
    });
    expect(store.recentTimeline(50).map((e) => e.kind)).toContain(
      "diagnostic_started"
    );
  });

  it.each([
    "https://example.com/",
    "http://samboju.com/",
    "https://samboju.com/admin",
    "https://169.254.169.254/"
  ])("refuses %s without a request and stores the refusal", async (url) => {
    const { tools, store, live } = setup();
    const result = await tools.checkHttpEndpoint({ url });
    expect(result).toMatchObject({ evidenceId: "EV-1", status: "rejected" });
    expect(live.calls).toEqual([]);
    expect(store.recentEvidence(10)[0]).toMatchObject({
      tool: "http",
      status: "rejected"
    });
  });

  it("counts every portfolio request, redirect hops included", async () => {
    const shared = ledger();
    const { tools } = setup(shared, redirectingPortfolio());
    await tools.checkHttpEndpoint({ url: "samboju.com" });
    expect(shared.counters.usedToday("portfolio_http", NOW)).toBe(2);
  });

  it("follows no redirect once the turn's diagnostic time is used up", async () => {
    let advance: (seconds: number) => void = () => undefined;
    const slowRedirect = portfolioHttp((url) => {
      // The first request takes the whole time allowance.
      advance(DIAGNOSTIC_LIMITS.diagnosticMsPerTurn / 1000);
      return url === "https://samboju.com/"
        ? new Response(null, {
            status: 301,
            headers: { location: "https://www.samboju.com/" }
          })
        : new Response(null, { status: 200 });
    });
    const s = setup(ledger(), slowRedirect);
    advance = s.advance;
    const result = await s.tools.checkHttpEndpoint({ url: "samboju.com" });
    expect(result).toMatchObject({
      status: "failed",
      observation: { outcome: "limit_reached", error: "turn_time_budget" }
    });
    expect(s.live.calls).toEqual(["HEAD https://samboju.com/"]);
    const next = await s.tools.checkHttpEndpoint({
      url: "https://healthy.opspilot-demo.test/"
    });
    expect(next).toMatchObject({ reason: "turn_time_budget" });
  });

  it("stops at the portfolio's hourly cap across sessions, then at the daily cap", async () => {
    const shared = ledger();
    let sent = 0;
    for (let i = 0; i < DIAGNOSTIC_LIMITS.portfolioHttpPerHour; i += 1) {
      // A new session each time, past the cache, so each check is live.
      const s = setup(shared);
      s.advance(i * (DIAGNOSTIC_LIMITS.portfolioCacheSeconds + 1));
      await s.tools.checkHttpEndpoint({ url: "samboju.com" });
      sent += s.live.calls.length;
    }
    expect(sent).toBe(10);
    const late = setup(shared);
    late.advance(
      (DIAGNOSTIC_LIMITS.portfolioHttpPerHour - 1) *
        (DIAGNOSTIC_LIMITS.portfolioCacheSeconds + 1) +
        DIAGNOSTIC_LIMITS.portfolioCacheSeconds +
        1
    );
    const refused = await late.tools.checkHttpEndpoint({
      url: "www.samboju.com"
    });
    expect(refused).toMatchObject({
      status: "rejected",
      reason: "portfolio_hourly_limit"
    });
    expect(late.live.calls).toEqual([]);
    expect(late.live.dnsCalls).toEqual([]);

    // Fill the rest of the day's 50 directly, then a new hour is still refused.
    for (let i = 10; i < DIAGNOSTIC_LIMITS.portfolioHttpPerDay; i += 1)
      shared.counters.admit(globalRules(true), NOW + 7_200 + i * 400);
    const nextHour = setup(shared);
    nextHour.advance(7_200 + 50 * 400);
    expect(
      await nextHour.tools.checkHttpEndpoint({ url: "samboju.com" })
    ).toMatchObject({ reason: "portfolio_daily_limit" });
  });

  it("shares portfolio results across sessions for five minutes, labelled cached", async () => {
    const shared = ledger();
    const first = setup(shared);
    await first.tools.checkHttpEndpoint({ url: "samboju.com" });
    const second = setup(shared);
    second.advance(60);
    const cached = await second.tools.checkHttpEndpoint({
      url: "https://samboju.com/"
    });
    expect(cached).toMatchObject({
      cached: true,
      measuredAt: new Date(NOW * 1000).toISOString()
    });
    expect(second.live.calls).toEqual([]);
    expect(shared.counters.usedToday("portfolio_http", NOW)).toBe(1);

    second.advance(DIAGNOSTIC_LIMITS.portfolioCacheSeconds);
    second.nextTurn();
    expect(
      await second.tools.checkHttpEndpoint({ url: "samboju.com" })
    ).toMatchObject({ cached: false });
    expect(second.live.calls).toHaveLength(1);
  });

  it("does not cache failures", async () => {
    const shared = ledger();
    const first = setup(shared, portfolioHttp(undefined, { A: ["10.0.0.1"] }));
    const refused = await first.tools.checkHttpEndpoint({ url: "samboju.com" });
    expect(refused).toMatchObject({
      status: "failed",
      observation: { outcome: "address_refused" }
    });
    const second = setup(shared);
    expect(
      await second.tools.checkHttpEndpoint({ url: "samboju.com" })
    ).toMatchObject({ cached: false, status: "succeeded" });
  });

  it("reuses an identical check in the same turn", async () => {
    const { tools, store, demo } = setup();
    const a = await tools.checkHttpEndpoint({
      url: "unavailable.opspilot-demo.test"
    });
    const b = await tools.checkHttpEndpoint({
      url: "https://Unavailable.opspilot-demo.test/"
    });
    expect(a).toMatchObject({ evidenceId: "EV-1", synthetic: true });
    expect(b).toMatchObject({ evidenceId: "EV-1", reusedInTurn: true });
    expect(demo.calls).toHaveLength(1);
    expect(store.recentEvidence(10)).toHaveLength(1);
  });

  it("allows two HTTP checks per turn", async () => {
    const { tools, demo } = setup();
    await tools.checkHttpEndpoint({ url: "healthy.opspilot-demo.test" });
    await tools.checkHttpEndpoint({ url: "error.opspilot-demo.test" });
    expect(
      await tools.checkHttpEndpoint({ url: "unavailable.opspilot-demo.test" })
    ).toMatchObject({ status: "rejected", reason: "turn_http_limit" });
    expect(demo.calls).toHaveLength(2);
  });

  it("keeps a long result within the size cap, with the last hop", () => {
    const hop = (n: number) => ({
      url: `https://h${n}.opspilot-demo.test/`,
      status: 301,
      durationMs: 1,
      headers: { server: "x".repeat(200), "cache-control": "y".repeat(200) },
      addresses: []
    });
    const observation: HttpObservation = {
      url: "https://h0.opspilot-demo.test/",
      method: "HEAD",
      outcome: "too_many_redirects",
      finalStatus: 301,
      hops: [hop(0), hop(1), hop(2), hop(3)],
      redirectNotFollowed: "https://h4.opspilot-demo.test/",
      synthetic: true,
      measuredAt: NOW * 1000,
      durationMs: 4,
      error: "More than 3 redirects."
    };
    const result = httpToolResult("EV-1", observation, false);
    expect(JSON.stringify(result).length).toBeLessThanOrEqual(
      DIAGNOSTIC_LIMITS.toolResultChars
    );
    expect(JSON.stringify(result)).toContain("h3.opspilot-demo.test");
  });
});
