import { describe, expect, it } from "vitest";
import {
  checkHost,
  DEMO_ZONE,
  normalizeHostname,
  PORTFOLIO_HOSTS
} from "../src/diagnostics/hosts";
import { DEMO_ZONE as WORKER_ZONE } from "../demo-targets/src/zone";

describe("diagnostic host allowlist", () => {
  it("allows exactly the two portfolio hosts", () => {
    expect(PORTFOLIO_HOSTS).toEqual(["samboju.com", "www.samboju.com"]);
    expect(checkHost("samboju.com")).toEqual({
      ok: true,
      host: "samboju.com",
      scope: "portfolio"
    });
    expect(checkHost("WWW.Samboju.COM.")).toEqual({
      ok: true,
      host: "www.samboju.com",
      scope: "portfolio"
    });
  });

  it("allows one label under the synthetic demo zone, and nothing else there", () => {
    expect(checkHost(`missing.${DEMO_ZONE}`)).toMatchObject({
      ok: true,
      scope: "demo"
    });
    expect(checkHost(DEMO_ZONE)).toEqual({ ok: false, reason: "not_allowed" });
    expect(checkHost(`a.b.${DEMO_ZONE}`)).toEqual({
      ok: false,
      reason: "not_allowed"
    });
    expect(WORKER_ZONE).toBe(DEMO_ZONE);
  });

  it.each([
    "api.samboju.com",
    "samboju.com.attacker.test",
    "samboju.co",
    "evil-samboju.com",
    "sambojucom",
    "xn--samboju-9ya.com",
    "example.com",
    "metadata.google.internal",
    "opspilot-demo.test.example.com"
  ])("refuses %s, which is not on the allowlist", (host) => {
    expect(checkHost(host).ok).toBe(false);
  });

  it.each([
    ["127.0.0.1", "ip_literal"],
    ["127.1", "ip_literal"],
    ["0x7f.1", "ip_literal"],
    ["2130706433", "ip_literal"],
    ["169.254.169.254", "ip_literal"],
    ["10.0.0.1", "ip_literal"],
    ["[::1]", "hostname_invalid"],
    ["::1", "hostname_invalid"],
    ["localhost", "single_label"],
    ["", "hostname_invalid"],
    ["samboju.com:443", "hostname_invalid"],
    ["user@samboju.com", "hostname_invalid"],
    ["samboju.com/admin", "hostname_invalid"],
    ["%73amboju.com", "hostname_invalid"],
    ["samboju.com ", "hostname_invalid"],
    [" samboju.com", "hostname_invalid"],
    ["samboju..com", "hostname_invalid"],
    ["-samboju.com", "hostname_invalid"],
    ["samboju_com.test", "hostname_invalid"],
    ["s\u0430mboju.com", "hostname_invalid"],
    ["samboju.com\u200b", "hostname_invalid"],
    ["samboju.com\n", "hostname_invalid"]
  ])("refuses the malformed or IP form %j (%s)", (raw, reason) => {
    expect(checkHost(raw)).toEqual({ ok: false, reason });
  });

  it("refuses names longer than DNS allows", () => {
    const long = `${"a".repeat(63)}.`.repeat(4) + "test";
    expect(normalizeHostname(long).ok).toBe(false);
  });
});
