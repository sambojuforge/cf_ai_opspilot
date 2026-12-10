import { describe, expect, it } from "vitest";
import {
  estimateTokens,
  neuronsFor,
  nextUtcMidnight,
  secondsUntilUtcMidnight,
  SqlMessageLimiter,
  SqlUsageStore,
  utcDay
} from "../src/usage";
import { memorySql } from "./support/sqlite";
import {
  GLOBAL_DAILY_NEURONS,
  GLOBAL_MONTHLY_NEURONS,
  MAX_STEPS,
  SESSION_DAILY_MESSAGES,
  SESSION_DAILY_NEURONS,
  TURN_NEURONS
} from "../src/limits";

// 2026-12-09T12:00:00Z
const NOON = Date.UTC(2026, 11, 9, 12) / 1000;
const NEXT_DAY = NOON + 86_400;

describe("estimates", () => {
  it("rounds tokens and Neurons up", () => {
    expect(estimateTokens(10)).toBe(4);
    // 6,000 input + 512 output tokens on Llama 3.3: 160.008 + 104.86 -> 265.
    expect(neuronsFor(6_000, 512)).toBe(265);
    expect(neuronsFor(0, 0)).toBe(0);
  });

  it("uses UTC days", () => {
    expect(utcDay(NOON)).toBe("2026-12-09");
    expect(nextUtcMidnight(NOON)).toBe("2026-12-10T00:00:00.000Z");
    expect(secondsUntilUtcMidnight(NOON)).toBe(12 * 3600);
  });
});

describe("SqlUsageStore", () => {
  it("reserves within the limit and refuses past it", () => {
    const store = new SqlUsageStore(memorySql(), 100);
    expect(store.reserve("a", 60, NOON).ok).toBe(true);
    const refused = store.reserve("b", 50, NOON);
    expect(refused).toEqual({ ok: false, used: 60, limit: 100, scope: "day" });
    expect(store.reserve("c", 40, NOON).ok).toBe(true);
    expect(store.remaining(NOON)).toBe(0);
  });

  it("settling releases the unused part of a reservation", () => {
    const store = new SqlUsageStore(memorySql(), 100);
    store.reserve("a", 90, NOON);
    expect(store.reserve("b", 50, NOON).ok).toBe(false);
    store.settle("a", 30);
    expect(store.remaining(NOON)).toBe(70);
    expect(store.reserve("b", 50, NOON).ok).toBe(true);
  });

  it("settles only once, and records real usage above the estimate", () => {
    const store = new SqlUsageStore(memorySql(), 100);
    store.reserve("a", 20, NOON);
    store.settle("a", 25);
    store.settle("a", 0);
    expect(store.remaining(NOON)).toBe(75);
  });

  it("never reuses a reservation id", () => {
    const store = new SqlUsageStore(memorySql(), 100);
    expect(store.reserve("a", 10, NOON).ok).toBe(true);
    expect(store.reserve("a", 10, NOON).ok).toBe(false);
  });

  it("an unsettled reservation stays charged at its worst case", () => {
    const store = new SqlUsageStore(memorySql(), 100);
    store.reserve("lost", 80, NOON);
    expect(store.remaining(NOON + 3600)).toBe(20);
  });

  it("resets at 00:00 UTC", () => {
    const store = new SqlUsageStore(memorySql(), 100);
    store.reserve("a", 100, NOON);
    expect(store.reserve("b", 1, NOON).ok).toBe(false);
    expect(store.reserve("b", 100, NEXT_DAY).ok).toBe(true);
  });

  it("concurrent reservations cannot overspend", async () => {
    // Each call checks and writes synchronously, as inside a Durable Object.
    const store = new SqlUsageStore(memorySql(), 1_000);
    const results = await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        Promise.resolve().then(() => store.reserve(`r${i}`, 265, NOON))
      )
    );
    expect(results.filter((r) => r.ok)).toHaveLength(3);
    expect(store.remaining(NOON)).toBe(1_000 - 3 * 265);
  });
});

describe("SqlUsageStore monthly limit (global ledger)", () => {
  // 2026-12-31T23:00:00Z and the next month.
  const LAST_HOUR = Date.UTC(2026, 11, 31, 23) / 1000;
  const NEXT_MONTH = LAST_HOUR + 7_200;

  it("refuses past the month's total even with daily budget left", () => {
    const store = new SqlUsageStore(memorySql(), 100, 150);
    expect(store.reserve("a", 90, NOON).ok).toBe(true);
    expect(store.reserve("b", 90, NEXT_DAY).ok).toBe(false);
    expect(store.reserve("b", 90, NEXT_DAY)).toMatchObject({
      ok: false,
      scope: "month",
      used: 90,
      limit: 150
    });
    expect(store.reserve("c", 60, NEXT_DAY).ok).toBe(true);
    expect(store.remainingThisMonth(NEXT_DAY)).toBe(0);
  });

  it("settles into the month: releases the unused part, adds overruns", () => {
    const store = new SqlUsageStore(memorySql(), 1_000, 1_000);
    store.reserve("a", 500, NOON);
    store.settle("a", 100);
    expect(store.usedThisMonth(NOON)).toBe(100);
    store.reserve("b", 100, NOON);
    store.settle("b", 300);
    expect(store.usedThisMonth(NOON)).toBe(400);
    // A second settle changes nothing.
    store.settle("b", 0);
    expect(store.usedThisMonth(NOON)).toBe(400);
  });

  it("keeps earlier days in the month after the daily rows are pruned", () => {
    const store = new SqlUsageStore(memorySql(), 100, 1_000);
    store.reserve("a", 80, NOON);
    store.settle("a", 80);
    store.reserve("b", 10, NEXT_DAY);
    expect(store.usedThisMonth(NEXT_DAY)).toBe(90);
    expect(store.remaining(NEXT_DAY)).toBe(90);
  });

  it("an unsettled reservation stays charged to the month", () => {
    const store = new SqlUsageStore(memorySql(), 100, 1_000);
    store.reserve("a", 100, NOON);
    store.reserve("b", 1, NEXT_DAY);
    expect(store.usedThisMonth(NEXT_DAY)).toBe(101);
  });

  it("resets on the first of the month (UTC)", () => {
    const store = new SqlUsageStore(memorySql(), 1_000, 100);
    expect(store.reserve("a", 100, LAST_HOUR).ok).toBe(true);
    expect(store.reserve("b", 1, LAST_HOUR).ok).toBe(false);
    expect(store.reserve("b", 100, NEXT_MONTH).ok).toBe(true);
  });

  it("concurrent reservations cannot overspend the month", async () => {
    const store = new SqlUsageStore(memorySql(), 10_000, 500);
    const results = await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        Promise.resolve().then(() => store.reserve(`r${i}`, 100, NOON))
      )
    );
    expect(results.filter((r) => r.ok)).toHaveLength(5);
    expect(store.usedThisMonth(NOON)).toBe(500);
  });

  it("the app's monthly budget is at most $1 of Workers AI", () => {
    expect((GLOBAL_MONTHLY_NEURONS / 1_000) * 0.011).toBeLessThanOrEqual(1);
    expect(GLOBAL_DAILY_NEURONS).toBe(7_000);
    // Public-demo limits (prompt entry 22).
    expect(SESSION_DAILY_NEURONS).toBe(1_000);
    expect(SESSION_DAILY_MESSAGES).toBe(10);
    expect(TURN_NEURONS).toBe(1_000);
    expect(MAX_STEPS).toBe(4);
  });
});

describe("SqlMessageLimiter", () => {
  it("enforces the gap between messages", () => {
    const limiter = new SqlMessageLimiter(memorySql(), 20, 3);
    expect(limiter.admit(NOON).ok).toBe(true);
    expect(limiter.admit(NOON + 1)).toEqual({
      ok: false,
      reason: "too_fast",
      retryAfterSeconds: 2
    });
    expect(limiter.admit(NOON + 3).ok).toBe(true);
  });

  it("enforces the daily count and resets at 00:00 UTC", () => {
    const limiter = new SqlMessageLimiter(memorySql(), 2, 3);
    expect(limiter.admit(NOON).ok).toBe(true);
    expect(limiter.admit(NOON + 10).ok).toBe(true);
    expect(limiter.admit(NOON + 20)).toEqual({
      ok: false,
      reason: "daily_messages",
      retryAfterSeconds: 12 * 3600 - 20
    });
    expect(limiter.admit(NEXT_DAY).ok).toBe(true);
  });

  it("reports remaining messages without counting a message", () => {
    const limiter = new SqlMessageLimiter(memorySql(), 20, 3);
    expect(limiter.remaining(NOON)).toBe(20);
    limiter.admit(NOON);
    expect(limiter.remaining(NOON + 1)).toBe(19);
    expect(limiter.remaining(NOON + 1)).toBe(19);
    expect(limiter.remaining(NEXT_DAY)).toBe(20);
  });

  it("refused messages do not count", () => {
    const limiter = new SqlMessageLimiter(memorySql(), 2, 3);
    limiter.admit(NOON);
    limiter.admit(NOON + 1);
    limiter.admit(NOON + 2);
    expect(limiter.admit(NOON + 3).ok).toBe(true);
  });
});
