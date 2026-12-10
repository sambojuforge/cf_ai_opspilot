import { describe, expect, it } from "vitest";
import {
  GLOBAL_INCIDENT_RULES,
  globalRules,
  SESSION_DRAFT_RULES,
  SESSION_RULES,
  SqlDiagnosticCounters
} from "../src/diagnostics/counters";
import { DIAGNOSTIC_LIMITS, GLOBAL_DAILY_INCIDENTS } from "../src/limits";
import { memorySql } from "./support/sqlite";

// 2027-01-15T10:00:00Z, well inside a UTC day.
const NOON = 1_800_000_000 - (1_800_000_000 % 86_400) + 10 * 3_600;

describe("diagnostic counters", () => {
  it("allows 10 portfolio HTTP requests per rolling hour, for all sessions together", () => {
    const counters = new SqlDiagnosticCounters(memorySql());
    for (let i = 0; i < DIAGNOSTIC_LIMITS.portfolioHttpPerHour; i += 1)
      expect(counters.admit(globalRules(true), NOON + i).ok).toBe(true);
    expect(counters.admit(globalRules(true), NOON + 20)).toEqual({
      ok: false,
      scope: "portfolio_http",
      window: { seconds: 3_600 }
    });
    // DNS lookups and demo checks are not portfolio HTTP requests.
    expect(counters.admit(globalRules(false), NOON + 21).ok).toBe(true);
    // An hour after the first request, one slot is free again.
    expect(counters.admit(globalRules(true), NOON + 3_600).ok).toBe(true);
  });

  it("allows 50 portfolio HTTP requests per UTC day", () => {
    const counters = new SqlDiagnosticCounters(memorySql());
    let t = NOON - 10 * 3_600; // 00:00 UTC
    let admitted = 0;
    while (t < NOON + 13 * 3_600) {
      if (counters.admit(globalRules(true), t).ok) admitted += 1;
      t += 300;
    }
    expect(admitted).toBe(DIAGNOSTIC_LIMITS.portfolioHttpPerDay);
    // The next UTC day starts a new count.
    const tomorrow = NOON + 14 * 3_600 + 60;
    expect(counters.admit(globalRules(true), tomorrow).ok).toBe(true);
  });

  it("caps all diagnostics per UTC day, and a refusal records nothing", () => {
    const counters = new SqlDiagnosticCounters(memorySql());
    for (let i = 0; i < DIAGNOSTIC_LIMITS.globalPerDay; i += 1)
      counters.admit(globalRules(false), NOON + i);
    expect(counters.usedToday("global", NOON)).toBe(
      DIAGNOSTIC_LIMITS.globalPerDay
    );
    expect(counters.admit(globalRules(false), NOON + 5_000)).toMatchObject({
      ok: false,
      scope: "global"
    });
    expect(counters.usedToday("global", NOON)).toBe(
      DIAGNOSTIC_LIMITS.globalPerDay
    );
  });

  it("caps one session's diagnostics per UTC day", () => {
    const counters = new SqlDiagnosticCounters(memorySql());
    for (let i = 0; i < DIAGNOSTIC_LIMITS.sessionPerDay; i += 1)
      expect(counters.admit(SESSION_RULES, NOON + i).ok).toBe(true);
    expect(counters.admit(SESSION_RULES, NOON + 100)).toMatchObject({
      ok: false,
      scope: "session"
    });
  });

  it("serves cached results for five minutes and then expires them", () => {
    const counters = new SqlDiagnosticCounters(memorySql());
    const ttl = DIAGNOSTIC_LIMITS.portfolioCacheSeconds;
    expect(ttl).toBe(300);
    counters.store("dns:samboju.com:A", "v1", NOON, ttl);
    expect(counters.cached("dns:samboju.com:A", NOON + ttl - 1, ttl)).toEqual({
      value: "v1",
      storedAt: NOON
    });
    expect(counters.cached("dns:samboju.com:A", NOON + ttl, ttl)).toBeNull();
    expect(counters.cached("dns:samboju.com:AAAA", NOON, ttl)).toBeNull();
  });
});

describe("global daily incident cap (prompt entry 22)", () => {
  it("refuses new incidents past the daily cap, for every session alike", () => {
    const counters = new SqlDiagnosticCounters(memorySql());
    const day = Date.UTC(2026, 11, 10, 12) / 1000;
    for (let i = 0; i < GLOBAL_DAILY_INCIDENTS; i++)
      expect(counters.admit(GLOBAL_INCIDENT_RULES, day + i).ok).toBe(true);
    expect(counters.admit(GLOBAL_INCIDENT_RULES, day + 400)).toMatchObject({
      ok: false,
      scope: "global_incident"
    });
    // A new UTC day starts a new count.
    expect(counters.admit(GLOBAL_INCIDENT_RULES, day + 86_400).ok).toBe(true);
  });

  it("counts AI drafts per session per day", () => {
    const counters = new SqlDiagnosticCounters(memorySql());
    const day = Date.UTC(2026, 11, 10, 12) / 1000;
    for (let i = 0; i < 3; i++)
      expect(counters.admit(SESSION_DRAFT_RULES, day + i).ok).toBe(true);
    expect(counters.admit(SESSION_DRAFT_RULES, day + 10).ok).toBe(false);
  });
});
