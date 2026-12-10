/**
 * Test helpers for HTTP checks: fake transports that never touch the
 * network. The demo transport runs the demo Worker's own fetch handler, as
 * the service binding would.
 */
import demoWorker from "../../demo-targets/src/index";
import type { DnsTransport } from "../../src/diagnostics/dns";
import {
  demoHttpTransport,
  type HttpTransport
} from "../../src/diagnostics/http";

export interface FakeHttp {
  transport: HttpTransport;
  /** Every request sent, as "METHOD url". */
  calls: string[];
  /** Headers of every request sent. */
  sentHeaders: Headers[];
}

/** The demo Worker through a fake binding. Slow scenarios really wait. */
export function demoHttp(): FakeHttp {
  const calls: string[] = [];
  const sentHeaders: Headers[] = [];
  const transport = demoHttpTransport({
    fetch: async (request: Request) => {
      calls.push(`${request.method} ${request.url}`);
      sentHeaders.push(request.headers);
      const answer = demoWorker.fetch(request);
      // Honour aborts like a real binding would.
      return Promise.race([
        answer,
        new Promise<Response>((_, reject) => {
          request.signal.addEventListener("abort", () =>
            reject(new DOMException("aborted", "AbortError"))
          );
        })
      ]);
    }
  });
  return { transport, calls, sentHeaders };
}

/** A resolver answering every A/AAAA query with the given addresses. */
export function fakeResolver(
  addresses: { A?: string[]; AAAA?: string[] },
  calls: string[] = []
): DnsTransport {
  return {
    resolver: "fake",
    synthetic: false,
    send: async (name, type) => {
      calls.push(`${name} ${type}`);
      const data =
        type === "A" ? addresses.A : type === "AAAA" ? addresses.AAAA : [];
      return Response.json({
        Status: 0,
        AD: true,
        Answer: (data ?? []).map((value) => ({
          name: `${name}.`,
          type: type === "A" ? 1 : 28,
          TTL: 60,
          data: value
        }))
      });
    }
  };
}

/** A live-style transport whose responses come from `respond`. */
export function portfolioHttp(
  respond: (url: string) => Response | Promise<Response> = () =>
    new Response(null, { status: 200, headers: { server: "cloudflare" } }),
  addresses: { A?: string[]; AAAA?: string[] } = {
    A: ["104.21.0.10"],
    AAAA: ["2606:4700::6810:a"]
  }
): FakeHttp & { dnsCalls: string[] } {
  const calls: string[] = [];
  const sentHeaders: Headers[] = [];
  const dnsCalls: string[] = [];
  const transport: HttpTransport = {
    synthetic: false,
    resolver: fakeResolver(addresses, dnsCalls),
    send: async (url, signal) => {
      calls.push(`HEAD ${url}`);
      void signal;
      return respond(url);
    }
  };
  return { transport, calls, sentHeaders, dnsCalls };
}
