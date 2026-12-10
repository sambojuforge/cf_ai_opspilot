/**
 * HTTP checks (prompt entry 15, ADR-018): a single unauthenticated HEAD
 * request to the root path of an allowlisted host, following redirects only
 * when each hop passes the same checks.
 *
 * - Targets: the portfolio hosts (live) and demo-zone names (synthetic,
 *   through the demo Worker's service binding). Path is always "/", with no
 *   query, fragment, port or credentials.
 * - Before each request to a portfolio host, its addresses are looked up
 *   through the fixed public resolver and must all be public (addresses.ts).
 * - Requests carry fixed headers only; nothing from the user is forwarded.
 * - Only allowlisted response headers are kept, cleaned and length-capped.
 * - The app's limits are applied per request through the gate callbacks,
 *   so every hop counts.
 */
import { DIAGNOSTIC_LIMITS } from "../limits";
import { isPublicAddress } from "./addresses";
import { type DnsTransport, queryDns } from "./dns";
import { checkHost, type HostRejection, type TargetScope } from "./hosts";
import { cleanUntrusted } from "./untrusted";

/** Mirrors the demo Worker's marker for names that do not resolve. */
export const DEMO_UNRESOLVED_HEADER = "x-opspilot-demo-unresolved";

/** Why an HTTP target was refused before any request. */
export type UrlRejection =
  | HostRejection
  | "url_invalid"
  | "scheme_not_allowed"
  | "port_not_allowed"
  | "path_not_allowed"
  | "credentials_not_allowed";

export type HttpTarget =
  | { ok: true; host: string; scope: TargetScope; url: string }
  | { ok: false; reason: UrlRejection };

const MAX_URL_CHARS = 300;

/**
 * Parses what the model asked for: a bare hostname or an https URL whose
 * path is "/" (or empty). Anything else is refused, before the allowlist.
 */
export function parseHttpTarget(raw: string): HttpTarget {
  const text = raw.trim();
  if (text.length === 0 || text.length > MAX_URL_CHARS)
    return { ok: false, reason: "url_invalid" };
  // Characters URL parsers treat inconsistently, or that hide a different host.
  if (/[\s\\%]/.test(text) || /[^\x21-\x7e]/.test(text))
    return { ok: false, reason: "url_invalid" };
  const schemeMatch = /^([a-z][a-z0-9+.-]*):/i.exec(text);
  const withScheme = text.includes("://") ? text : `https://${text}`;
  if (schemeMatch && !text.includes("://"))
    // "host:port" or "javascript:..." without "//".
    return {
      ok: false,
      reason: /^[a-z0-9.-]+:\d+/i.test(text)
        ? "port_not_allowed"
        : "scheme_not_allowed"
    };
  if (text.includes("@"))
    return { ok: false, reason: "credentials_not_allowed" };
  // IPv6 literals are written in brackets.
  if (/^[a-z]+:\/\/\[/i.test(withScheme))
    return { ok: false, reason: "ip_literal" };
  if (/^https:\/\/[^/?#]*:/i.test(withScheme))
    return { ok: false, reason: "port_not_allowed" };
  // The path as typed, before URL normalization turns "/.." into "/".
  const typedPath = /^https?:\/\/[^/?#]*(.*)$/i.exec(withScheme)?.[1] ?? "";
  if (typedPath !== "" && typedPath !== "/")
    return { ok: false, reason: "path_not_allowed" };
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return { ok: false, reason: "url_invalid" };
  }
  return checkUrl(url);
}

/**
 * The checks every request URL must pass, the first one and each redirect
 * target alike, after URL parsing.
 */
export function checkUrl(url: URL): HttpTarget {
  if (url.protocol !== "https:")
    return { ok: false, reason: "scheme_not_allowed" };
  if (url.username !== "" || url.password !== "")
    return { ok: false, reason: "credentials_not_allowed" };
  if (url.port !== "") return { ok: false, reason: "port_not_allowed" };
  if (url.pathname !== "/" || url.search !== "" || url.hash !== "")
    return { ok: false, reason: "path_not_allowed" };
  const host = checkHost(url.hostname);
  if (!host.ok) return host;
  return {
    ok: true,
    host: host.host,
    scope: host.scope,
    url: `https://${host.host}/`
  };
}

/** The only response headers kept. Everything else, Set-Cookie included, is dropped. */
export const HTTP_HEADER_ALLOWLIST = [
  "age",
  "cache-control",
  "cf-cache-status",
  "content-length",
  "content-type",
  "last-modified",
  "location",
  "retry-after",
  "server",
  "strict-transport-security"
] as const;

const MAX_HEADER_CHARS = 200;

/** Fixed request headers; the user's own headers are never forwarded. */
export const HTTP_REQUEST_HEADERS: Record<string, string> = {
  "user-agent":
    "OpsPilot-AI-diagnostics/0.1 (+https://github.com/sambojuforge/cloudflare-opspilot-ai)",
  accept: "*/*"
};

export interface HttpHop {
  url: string;
  status: number | null;
  durationMs: number;
  headers: Record<string, string>;
  /** Public addresses checked before the request (portfolio hosts only). */
  addresses: string[];
}

export type HttpOutcome =
  | "responded"
  | "redirect_not_followed"
  | "redirect_loop"
  | "too_many_redirects"
  | "address_refused"
  | "limit_reached"
  | "failed"
  | "timed_out";

export interface HttpObservation {
  url: string;
  method: "HEAD";
  outcome: HttpOutcome;
  /** Status of the last response received, if any. */
  finalStatus: number | null;
  hops: HttpHop[];
  /** A redirect target that was not followed, cleaned. */
  redirectNotFollowed: string | null;
  synthetic: boolean;
  /** Unix milliseconds when the first request was sent. */
  measuredAt: number;
  durationMs: number;
  error: string | null;
}

/** Where requests go. Built by the app, never from model input. */
export interface HttpTransport {
  synthetic: boolean;
  send(url: string, signal: AbortSignal): Promise<Response>;
  /** Resolver for the address check; absent for the demo binding. */
  resolver?: DnsTransport;
}

/** Live HEAD requests, redirects never followed automatically. */
export function publicHttpTransport(
  resolver: DnsTransport,
  fetcher: typeof fetch = fetch
): HttpTransport {
  return {
    synthetic: false,
    resolver,
    send: (url, signal) =>
      fetcher(url, {
        method: "HEAD",
        headers: HTTP_REQUEST_HEADERS,
        redirect: "manual",
        signal
      })
  };
}

/** The demo Worker, through its service binding. */
export function demoHttpTransport(binding: {
  fetch: (request: Request) => Promise<Response>;
}): HttpTransport {
  return {
    synthetic: true,
    send: async (url, signal) => {
      const response = await binding.fetch(
        new Request(url, {
          method: "HEAD",
          headers: HTTP_REQUEST_HEADERS,
          redirect: "manual",
          signal
        })
      );
      // The demo zone's stand-in for a name that does not resolve.
      if (response.headers.has(DEMO_UNRESOLVED_HEADER))
        throw new Error("The name does not resolve (synthetic demo zone).");
      return response;
    }
  };
}

export const HTTP_LIMITATIONS = [
  "One HEAD request to / from one location; other paths, methods and regions were not checked.",
  "A status code shows what the server answered, not why."
];

/** Callbacks through which the tool applies its limits to every request. */
export interface HttpGate {
  /** Before each hop: the per-request limits (portfolio caps). Null admits. */
  admitHop(index: number): Promise<string | null>;
  /** Before each network request, address lookups included. */
  takeSubrequest(): boolean;
}

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

function keptHeaders(response: Response): Record<string, string> {
  const kept: Record<string, string> = {};
  for (const name of HTTP_HEADER_ALLOWLIST) {
    const value = response.headers.get(name);
    if (value !== null) kept[name] = cleanUntrusted(value, MAX_HEADER_CHARS);
  }
  return kept;
}

function errorText(error: unknown): string {
  return cleanUntrusted(
    error instanceof Error ? `${error.name}: ${error.message}` : error,
    200
  );
}

/** Looks up A and AAAA records; refuses unless every address is public. */
async function checkAddresses(
  host: string,
  resolver: DnsTransport,
  gate: HttpGate,
  nowMs: () => number
): Promise<
  | { ok: true; addresses: string[] }
  | { ok: false; outcome: HttpOutcome; error: string }
> {
  const addresses: string[] = [];
  let answered = false;
  for (const type of ["A", "AAAA"] as const) {
    if (!gate.takeSubrequest())
      return {
        ok: false,
        outcome: "limit_reached",
        error: "turn_subrequest_budget"
      };
    const observation = await queryDns(host, type, resolver, nowMs);
    if (observation.outcome !== "answered") continue;
    answered = true;
    for (const record of observation.records)
      if (record.type === type) addresses.push(record.data);
  }
  if (!answered)
    return {
      ok: false,
      outcome: "failed",
      error: "The address lookup failed."
    };
  if (addresses.length === 0)
    return {
      ok: false,
      outcome: "failed",
      error: "The name has no addresses."
    };
  const blocked = addresses.filter((a) => !isPublicAddress(a));
  if (blocked.length > 0)
    return {
      ok: false,
      outcome: "address_refused",
      error: `Not requested: the name resolves to a non-public address (${blocked.slice(0, 3).join(", ")}).`
    };
  return { ok: true, addresses };
}

/**
 * Runs one check. Never throws. Returns null only if the first hop was not
 * admitted, so nothing was sent and the tool can record a refusal instead.
 */
export async function runHttpCheck(
  target: { url: string; host: string; scope: TargetScope },
  transport: HttpTransport,
  gate: HttpGate,
  nowMs: () => number,
  timeoutMs: number = DIAGNOSTIC_LIMITS.httpTimeoutMs,
  maxRedirects: number = DIAGNOSTIC_LIMITS.httpMaxRedirects
): Promise<{ refused: string } | HttpObservation> {
  const measuredAt = nowMs();
  const hops: HttpHop[] = [];
  const visited = new Set<string>();
  let current = target;
  const done = (
    outcome: HttpOutcome,
    extra: { error?: string | null; redirectNotFollowed?: string | null } = {}
  ): HttpObservation => ({
    url: target.url,
    method: "HEAD",
    outcome,
    finalStatus: hops.at(-1)?.status ?? null,
    hops,
    redirectNotFollowed: extra.redirectNotFollowed ?? null,
    synthetic: transport.synthetic,
    measuredAt,
    durationMs: nowMs() - measuredAt,
    error: extra.error ?? null
  });

  for (let index = 0; ; index += 1) {
    const refusal = await gate.admitHop(index);
    if (refusal) {
      if (index === 0) return { refused: refusal };
      return done("limit_reached", { error: refusal });
    }
    visited.add(current.url);

    let addresses: string[] = [];
    if (transport.resolver) {
      const check = await checkAddresses(
        current.host,
        transport.resolver,
        gate,
        nowMs
      );
      if (!check.ok) return done(check.outcome, { error: check.error });
      addresses = check.addresses;
    }

    if (!gate.takeSubrequest())
      return done("limit_reached", { error: "turn_subrequest_budget" });
    const started = nowMs();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let response: Response;
    try {
      response = await transport.send(current.url, controller.signal);
    } catch (error) {
      hops.push({
        url: current.url,
        status: null,
        durationMs: nowMs() - started,
        headers: {},
        addresses
      });
      return controller.signal.aborted
        ? done("timed_out", { error: `No response within ${timeoutMs} ms.` })
        : done("failed", { error: errorText(error) });
    } finally {
      clearTimeout(timer);
    }
    // HEAD has no body, but never read one if a server sends it anyway.
    await response.body?.cancel().catch(() => undefined);
    const headers = keptHeaders(response);
    hops.push({
      url: current.url,
      status: response.status,
      durationMs: nowMs() - started,
      headers,
      addresses
    });

    const location = response.headers.get("location");
    if (!REDIRECT_STATUSES.has(response.status) || location === null)
      return done("responded");

    let next: HttpTarget;
    try {
      next = checkUrl(new URL(location, current.url));
    } catch {
      next = { ok: false, reason: "url_invalid" };
    }
    const shown = cleanUntrusted(location, MAX_HEADER_CHARS);
    if (!next.ok || next.scope !== target.scope)
      return done("redirect_not_followed", {
        redirectNotFollowed: shown,
        error: `Redirect not followed: ${next.ok ? "outside the checked target" : next.reason.replace(/_/g, " ")}.`
      });
    if (visited.has(next.url))
      return done("redirect_loop", {
        redirectNotFollowed: shown,
        error: "The redirects form a loop."
      });
    if (index + 1 > maxRedirects)
      return done("too_many_redirects", {
        redirectNotFollowed: shown,
        error: `More than ${maxRedirects} redirects.`
      });
    current = next;
  }
}
