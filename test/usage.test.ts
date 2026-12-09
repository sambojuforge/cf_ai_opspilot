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
    expect(refused).toEqual({ ok: false, used: 60, limit: 100 });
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
