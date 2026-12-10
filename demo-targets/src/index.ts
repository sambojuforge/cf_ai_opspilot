/**
 * OpsPilot demo-target Worker: synthetic scenarios for the diagnostic tools
 * (Phase 3, ADR-017). Reached only through the main Worker's DEMO_TARGETS
 * service binding. Read-only: it accepts GET and HEAD only, stores nothing
 * and calls nothing.
 */
import { answerDemoHttp } from "./http";
import { answerDemoQuery, DEMO_ZONE, isSlowName } from "./zone";

/** Longer than the app's DNS timeout, so the timeout scenario is real. */
const SLOW_DNS_DELAY_MS = 4_000;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== "GET" && request.method !== "HEAD")
      return new Response(null, {
        status: 405,
        headers: { allow: "GET, HEAD" }
      });
    const url = new URL(request.url);

    if (url.pathname === "/dns-query") {
      const name = url.searchParams.get("name") ?? "";
      const type = url.searchParams.get("type") ?? "A";
      if (isSlowName(name)) await wait(SLOW_DNS_DELAY_MS);
      return Response.json(answerDemoQuery(name, type), {
        headers: { "content-type": "application/dns-json" }
      });
    }

    // HTTP scenarios: HEAD to "/" on a demo-zone name only.
    if (
      request.method === "HEAD" &&
      url.pathname === "/" &&
      url.search === "" &&
      url.hostname.endsWith(`.${DEMO_ZONE}`)
    ) {
      const answer = answerDemoHttp(url.hostname);
      if (answer.delayMs > 0) await wait(answer.delayMs);
      return new Response(null, {
        status: answer.status,
        headers: answer.headers
      });
    }

    return new Response("Not found (synthetic demo target).", { status: 404 });
  }
} satisfies ExportedHandler;
