import { describe, expect, it } from "vitest";
import {
  assertSecret,
  newSessionId,
  readCookie,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  sessionCookieHeader,
  signSession,
  verifySession
} from "../src/session";

// Test-only value. Real secrets live in .dev.vars or Wrangler secrets.
const TEST_SECRET = "test-only-secret-not-used-anywhere-else-0000";
const OTHER_SECRET = "another-test-only-secret-not-used-anywhere-1";
const NOW = 1_800_000_000;

describe("session cookies", () => {
  it("round-trips a signed session", async () => {
    const session = { id: newSessionId(), issuedAt: NOW };
    const value = await signSession(session, TEST_SECRET);
    expect(await verifySession(value, TEST_SECRET, NOW + 10)).toEqual(session);
  });

  it("generates 128-bit random ids", () => {
    const a = newSessionId();
    expect(a).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(newSessionId()).not.toBe(a);
  });

  it("rejects a tampered id, a wrong secret and malformed values", async () => {
    const value = await signSession(
      { id: newSessionId(), issuedAt: NOW },
      TEST_SECRET
    );
    const parts = value.split(".");
    const tampered = [parts[0], newSessionId(), parts[2], parts[3]].join(".");
    expect(await verifySession(tampered, TEST_SECRET, NOW)).toBeNull();
    expect(await verifySession(value, OTHER_SECRET, NOW)).toBeNull();
    for (const bad of [
      "",
      "v1",
      "v2.a.b.c",
      `${value}.extra`,
      value.replace(/\.\d+\./, ".x.")
    ]) {
      expect(await verifySession(bad, TEST_SECRET, NOW)).toBeNull();
    }
  });

  it("expires after the maximum age and rejects future issue times", async () => {
    const value = await signSession(
      { id: newSessionId(), issuedAt: NOW },
      TEST_SECRET
    );
    expect(
      await verifySession(value, TEST_SECRET, NOW + SESSION_MAX_AGE_SECONDS)
    ).not.toBeNull();
    expect(
      await verifySession(value, TEST_SECRET, NOW + SESSION_MAX_AGE_SECONDS + 1)
    ).toBeNull();
    expect(await verifySession(value, TEST_SECRET, NOW - 3600)).toBeNull();
  });

  it("fails closed on a missing or short secret", () => {
    expect(() => assertSecret(undefined)).toThrow();
    expect(() => assertSecret("short")).toThrow();
    expect(() => assertSecret(TEST_SECRET)).not.toThrow();
  });

  it("sets protective cookie attributes", () => {
    const header = sessionCookieHeader("value");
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
