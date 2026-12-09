import { describe, expect, it } from "vitest";
import {
  assertSecret,
  newSessionId,
  readCookie,
  SESSION_COOKIE_NAME,
  needsRefresh,
  SESSION_ABSOLUTE_SECONDS,
  SESSION_IDLE_SECONDS,
  SESSION_REFRESH_AFTER_SECONDS,
  sessionCookieHeader,
  sessionExpiresAt,
  signSession,
  verifySession
} from "../src/session";

// Test-only value. Real secrets live in .dev.vars or Wrangler secrets.
const TEST_SECRET = "a".repeat(40);
const OTHER_SECRET = "b".repeat(40);
const NOW = 1_800_000_000;
const DAY = 24 * 60 * 60;
const fresh = (at = NOW) => ({
  id: newSessionId(),
  createdAt: at,
  refreshedAt: at
});

describe("session cookies", () => {
  it("round-trips a signed session", async () => {
    const session = fresh();
    const value = await signSession(session, TEST_SECRET);
    expect(await verifySession(value, TEST_SECRET, NOW + 10)).toEqual(session);
  });

  it("generates 128-bit random ids", () => {
    const a = newSessionId();
    expect(a).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(newSessionId()).not.toBe(a);
  });

  it("rejects a tampered id, a wrong secret and malformed values", async () => {
    const value = await signSession(fresh(), TEST_SECRET);
    const parts = value.split(".");
    const tampered = [parts[0], newSessionId(), ...parts.slice(2)].join(".");
    const extended = [
      parts[0],
      parts[1],
      parts[2],
      String(NOW + 5),
      parts[4]
    ].join(".");
    expect(await verifySession(extended, TEST_SECRET, NOW)).toBeNull();
    expect(await verifySession(tampered, TEST_SECRET, NOW)).toBeNull();
    expect(await verifySession(value, OTHER_SECRET, NOW)).toBeNull();
    for (const bad of [
      "",
      "v1",
      "v1.a.b.c",
      "v2.a.b.c.d",
      `${value}.extra`,
      value.replace(/\.\d+\./, ".x.")
    ]) {
      expect(await verifySession(bad, TEST_SECRET, NOW)).toBeNull();
    }
  });

  it("expires after 7 idle days and rejects future times", async () => {
    const value = await signSession(fresh(), TEST_SECRET);
    expect(
      await verifySession(value, TEST_SECRET, NOW + SESSION_IDLE_SECONDS - 1)
    ).not.toBeNull();
    expect(
      await verifySession(value, TEST_SECRET, NOW + SESSION_IDLE_SECONDS)
    ).toBeNull();
    expect(await verifySession(value, TEST_SECRET, NOW - 3600)).toBeNull();
  });

  it("rolls forward with use but never past 30 days from creation", async () => {
    const created = fresh();
    expect(needsRefresh(created, NOW + 60)).toBe(false);
    expect(needsRefresh(created, NOW + SESSION_REFRESH_AFTER_SECONDS)).toBe(
      true
    );

    // Used every 6 days: still valid on day 29, refreshed.
    const day29 = { ...created, refreshedAt: NOW + 24 * DAY };
    const value = await signSession(day29, TEST_SECRET);
    expect(
      await verifySession(value, TEST_SECRET, NOW + 29 * DAY)
    ).not.toBeNull();
    // Absolute limit: invalid at day 30 even though it was used 6 days ago.
    expect(
      await verifySession(value, TEST_SECRET, NOW + SESSION_ABSOLUTE_SECONDS)
    ).toBeNull();
    expect(sessionExpiresAt(day29)).toBe(NOW + SESSION_ABSOLUTE_SECONDS);
    expect(needsRefresh(day29, NOW + SESSION_ABSOLUTE_SECONDS)).toBe(false);
  });

  it("keeps the id and creation time when renewed, so budgets keyed by id carry over", async () => {
    const created = fresh();
    const renewed = { ...created, refreshedAt: NOW + 2 * DAY };
    const value = await signSession(renewed, TEST_SECRET);
    expect(await verifySession(value, TEST_SECRET, NOW + 8 * DAY)).toEqual(
      renewed
    );
    expect(renewed.id).toBe(created.id);
    expect(renewed.createdAt).toBe(created.createdAt);
    // Idle expiry runs from the renewal; the original would have expired.
    const original = await signSession(created, TEST_SECRET);
    expect(
      await verifySession(original, TEST_SECRET, NOW + 8 * DAY)
    ).toBeNull();
  });

  it("matches the cookie Max-Age to the session expiry", () => {
    const header = sessionCookieHeader("value", fresh(), NOW + DAY);
    expect(header).toContain(`Max-Age=${SESSION_IDLE_SECONDS - DAY}`);
  });

  it("fails closed on a missing or short secret", () => {
    expect(() => assertSecret(undefined)).toThrow();
    expect(() => assertSecret("short")).toThrow();
    expect(() => assertSecret(TEST_SECRET)).not.toThrow();
  });

  it("sets protective cookie attributes", () => {
    const header = sessionCookieHeader("value", fresh(), NOW);
    expect(header.startsWith(`${SESSION_COOKIE_NAME}=value;`)).toBe(true);
    for (const attribute of [
      "HttpOnly",
      "Secure",
      "SameSite=Strict",
      "Path=/"
    ]) {
      expect(header).toContain(attribute);
    }
    expect(SESSION_COOKIE_NAME.startsWith("__Host-")).toBe(true);
  });

  it("reads only the named cookie", () => {
    const request = new Request("https://example.test/", {
      headers: { Cookie: `other=1; ${SESSION_COOKIE_NAME}=abc; x=2` }
    });
    expect(readCookie(request, SESSION_COOKIE_NAME)).toBe("abc");
    expect(
      readCookie(new Request("https://example.test/"), SESSION_COOKIE_NAME)
    ).toBeNull();
  });
});
