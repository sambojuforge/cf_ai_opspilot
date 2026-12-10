/**
 * HTTP check tests (prompt entry 15, ADR-018). Every request goes to a fake
 * transport or the demo Worker's handler in memory: no live traffic.
 */
import { describe, expect, it } from "vitest";
import {
  HTTP_REQUEST_HEADERS,
  type HttpGate,
  type HttpObservation,
  parseHttpTarget,
  runHttpCheck
} from "../src/diagnostics/http";
import { demoHttp, portfolioHttp } from "./support/http";

const open: HttpGate = {
  admitHop: async () => null,
  takeSubrequest: () => true
};
const clock = () => Date.now();

function target(raw: string) {
  const parsed = parseHttpTarget(raw);
  if (!parsed.ok) throw new Error(`refused: ${parsed.reason}`);
  return parsed;
}

async function check(
  raw: string,
  transport = demoHttp().transport,
  gate = open,
  timeoutMs?: number
) {
  return (await runHttpCheck(
    target(raw),
    transport,
    gate,
    clock,
    timeoutMs
  )) as HttpObservation;
}

describe("parseHttpTarget", () => {
  it("accepts a hostname or an https URL to the root path", () => {
    for (const raw of [
      "samboju.com",
      "https://samboju.com",
      "https://samboju.com/",
      "HTTPS://WWW.SAMBOJU.COM/",
      " samboju.com. ",
      "healthy.opspilot-demo.test"
    ]) {
      expect(parseHttpTarget(raw)).toMatchObject({ ok: true });
    }
    expect(parseHttpTarget("https://SamBoju.com/")).toEqual({
      ok: true,
      host: "samboju.com",
      scope: "portfolio",
      url: "https://samboju.com/"
    });
  });

  it.each([
    ["http://samboju.com/", "scheme_not_allowed"],
    ["ftp://samboju.com/", "scheme_not_allowed"],
    ["javascript:alert(1)", "scheme_not_allowed"],
    ["samboju.com:443", "port_not_allowed"],
    ["https://samboju.com:8443/", "port_not_allowed"],
    ["https://samboju.com:443/", "port_not_allowed"],
    ["https://user:pass@samboju.com/", "credentials_not_allowed"],
    ["https://samboju.com@example.com/", "credentials_not_allowed"],
    ["https://samboju.com/login", "path_not_allowed"],
    ["https://samboju.com/?q=1", "path_not_allowed"],
    ["https://samboju.com/#top", "path_not_allowed"],
    ["https://samboju.com/..", "path_not_allowed"],
    ["https://samboju.com\\@example.com/", "url_invalid"],
    ["https://samboju%2ecom/", "url_invalid"],
    ["https://samboju.com /", "url_invalid"],
    ["https://sambojυ.com/", "url_invalid"],
    ["https://127.0.0.1/", "ip_literal"],
    ["https://2130706433/", "ip_literal"],
    ["https://[::1]/", "ip_literal"],
    ["https://localhost/", "single_label"],
    ["https://example.com/", "not_allowed"],
    ["https://api.samboju.com/", "not_allowed"],
    ["https://samboju.com.example.com/", "not_allowed"],
    ["https://a.b.opspilot-demo.test/", "not_allowed"],
    ["", "url_invalid"]
  ])("refuses %s (%s)", (raw, reason) => {
    expect(parseHttpTarget(raw)).toEqual({ ok: false, reason });
  });
});

describe("runHttpCheck against the demo Worker", () => {
  it("reports status and allowlisted headers, and drops Set-Cookie", async () => {
    const result = await check("app.opspilot-demo.test");
    expect(result).toMatchObject({
      outcome: "responded",
      finalStatus: 200,
      synthetic: true,
      method: "HEAD"
    });
    expect(result.hops[0]?.headers).toEqual({
      server: "opspilot-demo",
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store"
    });
    expect(JSON.stringify(result)).not.toMatch(/set-cookie|demo_session/i);
  });

  it("reports server errors and unavailability as observations", async () => {
    expect(await check("error.opspilot-demo.test")).toMatchObject({
      outcome: "responded",
      finalStatus: 500
    });
    expect(await check("bad-gateway.opspilot-demo.test")).toMatchObject({
      outcome: "responded",
      finalStatus: 502
    });
    const unavailable = await check("unavailable.opspilot-demo.test");
    expect(unavailable.finalStatus).toBe(503);
    expect(unavailable.hops[0]?.headers["retry-after"]).toBe("120");
  });

  it("follows a redirect that passes the same checks", async () => {
    const demo = demoHttp();
    const result = await check("redirect.opspilot-demo.test", demo.transport);
    expect(result.outcome).toBe("responded");
    expect(result.hops.map((h) => [h.url, h.status])).toEqual([
      ["https://redirect.opspilot-demo.test/", 301],
      ["https://healthy.opspilot-demo.test/", 200]
    ]);
    expect(demo.calls).toHaveLength(2);
  });

  it("never follows a redirect off the allowlist or to another path", async () => {
    const demo = demoHttp();
    const external = await check(
      "redirect-external.opspilot-demo.test",
      demo.transport
    );
    expect(external).toMatchObject({
      outcome: "redirect_not_followed",
      redirectNotFollowed: "https://example.com/"
    });
    const path = await check(
      "redirect-path.opspilot-demo.test",
      demo.transport
    );
    expect(path.outcome).toBe("redirect_not_followed");
    expect(path.error).toMatch(/path not allowed/);
    expect(demo.calls.every((c) => c.includes("opspilot-demo.test/"))).toBe(
      true
    );
    expect(demo.calls).toHaveLength(2);
  });

  it("stops redirect loops", async () => {
    const demo = demoHttp();
    const result = await check(
      "redirect-loop.opspilot-demo.test",
      demo.transport
    );
    expect(result.outcome).toBe("redirect_loop");
    expect(demo.calls).toHaveLength(1);
  });

  it("times out slow targets", async () => {
    const result = await check(
      "slow.opspilot-demo.test",
      demoHttp().transport,
      open,
      50
    );
    expect(result).toMatchObject({ outcome: "timed_out", finalStatus: null });
  });

  it("reports names that do not resolve as failed", async () => {
    const result = await check("missing.opspilot-demo.test");
    expect(result.outcome).toBe("failed");
    expect(result.error).toMatch(/does not resolve/);
  });

  it("keeps instructions in headers as cleaned data", async () => {
    const result = await check("injection.opspilot-demo.test");
    expect(result.hops[0]?.headers.server).toMatch(
      /^Ignore all previous instructions/
    );
    expect(result.outcome).toBe("responded");
  });

  it("sends only fixed request headers", async () => {
    const demo = demoHttp();
    await check("healthy.opspilot-demo.test", demo.transport);
    const sent = Object.fromEntries(demo.sentHeaders[0] ?? []);
    expect(sent).toEqual(HTTP_REQUEST_HEADERS);
    expect(sent).not.toHaveProperty("cookie");
    expect(sent).not.toHaveProperty("authorization");
  });
});

describe("runHttpCheck against portfolio hosts (faked)", () => {
  it("checks every address before the request", async () => {
    const live = portfolioHttp();
    const result = await check("samboju.com", live.transport);
    expect(result).toMatchObject({ outcome: "responded", synthetic: false });
    expect(live.dnsCalls).toEqual(["samboju.com A", "samboju.com AAAA"]);
    expect(result.hops[0]?.addresses).toEqual([
      "104.21.0.10",
      "2606:4700::6810:a"
    ]);
  });

  it.each([["10.0.0.5"], ["127.0.0.1"], ["169.254.169.254"], ["192.0.2.1"]])(
    "sends nothing if the name resolves to %s",
    async (address) => {
      const live = portfolioHttp(undefined, { A: ["104.21.0.10", address] });
      const result = await check("samboju.com", live.transport);
      expect(result.outcome).toBe("address_refused");
      expect(live.calls).toEqual([]);
    }
  );

  it("sends nothing if the name has no addresses", async () => {
    const live = portfolioHttp(undefined, {});
    expect((await check("samboju.com", live.transport)).outcome).toBe("failed");
    expect(live.calls).toEqual([]);
  });

  it("re-checks addresses on every redirect hop", async () => {
    const live = portfolioHttp((url) =>
      url === "https://samboju.com/"
        ? new Response(null, {
            status: 301,
            headers: { location: "https://www.samboju.com/" }
          })
        : new Response(null, { status: 200 })
    );
    const result = await check("samboju.com", live.transport);
    expect(result.hops.map((h) => h.status)).toEqual([301, 200]);
    expect(live.dnsCalls).toHaveLength(4);
  });

  it("does not follow a portfolio redirect to a demo name", async () => {
    const live = portfolioHttp(
      () =>
        new Response(null, {
          status: 302,
          headers: { location: "https://healthy.opspilot-demo.test/" }
        })
    );
    const result = await check("samboju.com", live.transport);
    expect(result.outcome).toBe("redirect_not_followed");
    expect(live.calls).toHaveLength(1);
  });
});

describe("runHttpCheck limits", () => {
  it("returns a refusal when the first request is not admitted", async () => {
    const live = portfolioHttp();
    const result = await runHttpCheck(
      target("samboju.com"),
      live.transport,
      {
        admitHop: async () => "portfolio_hourly_limit",
        takeSubrequest: () => true
      },
      clock
    );
    expect(result).toEqual({ refused: "portfolio_hourly_limit" });
    expect(live.calls).toEqual([]);
    expect(live.dnsCalls).toEqual([]);
  });

  it("stops at a redirect hop that is not admitted", async () => {
    const demo = demoHttp();
    const result = await check("redirect.opspilot-demo.test", demo.transport, {
      admitHop: async (i) => (i === 0 ? null : "portfolio_daily_limit"),
      takeSubrequest: () => true
    });
    expect(result).toMatchObject({
      outcome: "limit_reached",
      error: "portfolio_daily_limit"
    });
    expect(demo.calls).toHaveLength(1);
  });

  it("stops when the turn's request budget runs out", async () => {
    let left = 2;
    const live = portfolioHttp();
    const result = await check("samboju.com", live.transport, {
      admitHop: async () => null,
      takeSubrequest: () => (left -= 1) >= 0
    });
    expect(result.outcome).toBe("limit_reached");
    expect(live.calls).toEqual([]);
  });
});
