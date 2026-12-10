/**
 * DNS lookups through one fixed resolver (prompt entry 15, ADR-016).
 *
 * Portfolio names go to Cloudflare's public resolver over DNS over HTTPS
 * (JSON API). Names in the synthetic demo zone go to the local demo Worker
 * through its service binding, which answers in the same JSON format. The
 * observation records which resolver answered and whether it is synthetic.
 */
import { z } from "zod";
import { DIAGNOSTIC_LIMITS } from "../limits";
import { cleanUntrusted, readLimited } from "./untrusted";

/** The record types the tool may query, with their DNS type numbers. */
export const DNS_RECORD_TYPES = {
  A: 1,
  AAAA: 28,
  CNAME: 5,
  MX: 15,
  TXT: 16,
  NS: 2,
  SOA: 6,
  CAA: 257
} as const;
export type DnsRecordType = keyof typeof DNS_RECORD_TYPES;
export const DNS_TYPE_NAMES = Object.keys(DNS_RECORD_TYPES) as [
  DnsRecordType,
  ...DnsRecordType[]
];

/** The only public resolver the app uses. */
export const DOH_ENDPOINT = "https://cloudflare-dns.com/dns-query";

const RCODES: Record<number, string> = {
  0: "NOERROR",
  1: "FORMERR",
  2: "SERVFAIL",
  3: "NXDOMAIN",
  4: "NOTIMP",
  5: "REFUSED"
};

const TYPE_BY_NUMBER = new Map<number, string>(
  Object.entries(DNS_RECORD_TYPES).map(([name, n]) => [n, name])
);

/** The parts of a DNS over HTTPS JSON answer the app reads. Others are ignored. */
const DohAnswerSchema = z.object({
  Status: z.number().int().min(0).max(65_535),
  AD: z.boolean().optional(),
  Answer: z
    .array(
      z.object({
        name: z.string(),
        type: z.number().int(),
        TTL: z.number().int().min(0).optional(),
        data: z.string()
      })
    )
    .optional(),
  Comment: z.union([z.string(), z.array(z.string())]).optional()
});

export interface DnsRecord {
  name: string;
  type: string;
  ttl: number | null;
  data: string;
}

export type DnsOutcome = "answered" | "failed" | "timed_out";

export interface DnsObservation {
  hostname: string;
  type: DnsRecordType;
  outcome: DnsOutcome;
  /** Response code name, such as NOERROR or NXDOMAIN; null if no answer arrived. */
  rcode: string | null;
  /** The resolver's DNSSEC validation flag; null if no answer arrived. */
  dnssecValidated: boolean | null;
  records: DnsRecord[];
  recordsOmitted: number;
  comment: string | null;
  resolver: string;
  synthetic: boolean;
  /** Measured by the app around the request, in milliseconds. */
  durationMs: number;
  /** Unix milliseconds when the request was sent. */
  measuredAt: number;
  error: string | null;
}

/** Where a query goes. Built by the app, never from model input. */
export interface DnsTransport {
  resolver: string;
  synthetic: boolean;
  send(
    name: string,
    type: DnsRecordType,
    signal: AbortSignal
  ): Promise<Response>;
}

/** The public resolver, over plain fetch(). Sends no cookies or credentials. */
export function publicDnsTransport(
  fetcher: typeof fetch = fetch
): DnsTransport {
  return {
    resolver: "cloudflare-dns.com (1.1.1.1, DNS over HTTPS)",
    synthetic: false,
    send: (name, type, signal) =>
      fetcher(`${DOH_ENDPOINT}?name=${encodeURIComponent(name)}&type=${type}`, {
        method: "GET",
        headers: { accept: "application/dns-json" },
        redirect: "manual",
        signal
      })
  };
}

/** The demo Worker's synthetic zone, reached only through its service binding. */
export function demoDnsTransport(binding: {
  fetch: (request: Request) => Promise<Response>;
}): DnsTransport {
  return {
    resolver: "OpsPilot demo resolver (synthetic)",
    synthetic: true,
    send: (name, type, signal) =>
      binding.fetch(
        new Request(
          `https://app.opspilot-demo.test/dns-query?name=${encodeURIComponent(name)}&type=${type}`,
          {
            method: "GET",
            headers: { accept: "application/dns-json" },
            redirect: "manual",
            signal
          }
        )
      )
  };
}

/** Limitations stated with every DNS result, so they reach the user. */
export const DNS_LIMITATIONS = [
  "One resolver's view from one location; this does not show global propagation.",
  "TTLs are the resolver's remaining cache times, not the authoritative values."
];

function errorText(error: unknown): string {
  return cleanUntrusted(
    error instanceof Error ? `${error.name}: ${error.message}` : error,
    200
  );
}

/**
 * Runs one lookup with a timeout and a response-size cap. Never throws:
 * network errors, timeouts and malformed answers become observations, so the
 * investigation keeps them as evidence and continues.
 */
export async function queryDns(
  hostname: string,
  type: DnsRecordType,
  transport: DnsTransport,
  nowMs: () => number,
  timeoutMs: number = DIAGNOSTIC_LIMITS.dnsTimeoutMs
): Promise<DnsObservation> {
  const measuredAt = nowMs();
  const base = {
    hostname,
    type,
    resolver: transport.resolver,
    synthetic: transport.synthetic,
    measuredAt
  };
  const failed = (outcome: DnsOutcome, error: string): DnsObservation => ({
    ...base,
    outcome,
    rcode: null,
    dnssecValidated: null,
    records: [],
    recordsOmitted: 0,
    comment: null,
    durationMs: nowMs() - measuredAt,
    error
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    let response: Response;
    try {
      response = await transport.send(hostname, type, controller.signal);
    } catch (error) {
      return controller.signal.aborted
        ? failed("timed_out", `No answer within ${timeoutMs} ms.`)
        : failed("failed", errorText(error));
    }
    if (response.status !== 200) {
      await response.body?.cancel().catch(() => undefined);
      return failed("failed", `The resolver answered HTTP ${response.status}.`);
    }
    let body: { text: string; truncated: boolean };
    try {
      body = await readLimited(response, DIAGNOSTIC_LIMITS.maxDnsResponseBytes);
    } catch (error) {
      return controller.signal.aborted
        ? failed("timed_out", `No answer within ${timeoutMs} ms.`)
        : failed("failed", errorText(error));
    }
    if (body.truncated)
      return failed("failed", "The resolver's answer was too large.");
    let json: unknown;
    try {
      json = JSON.parse(body.text);
    } catch {
      return failed("failed", "The resolver's answer was not valid JSON.");
    }
    const parsed = DohAnswerSchema.safeParse(json);
    if (!parsed.success)
      return failed(
        "failed",
        "The resolver's answer had an unexpected format."
      );

    const answers = parsed.data.Answer ?? [];
    const kept = answers.slice(0, DIAGNOSTIC_LIMITS.maxDnsRecords);
    const comment = parsed.data.Comment;
    return {
      ...base,
      outcome: "answered",
      rcode: RCODES[parsed.data.Status] ?? `RCODE ${parsed.data.Status}`,
      dnssecValidated: parsed.data.AD ?? false,
      records: kept.map((record) => ({
        name: cleanUntrusted(record.name, 253),
        type: TYPE_BY_NUMBER.get(record.type) ?? `TYPE${record.type}`,
        ttl: record.TTL ?? null,
        data: cleanUntrusted(record.data, DIAGNOSTIC_LIMITS.maxRecordChars)
      })),
      recordsOmitted: answers.length - kept.length,
      comment:
        comment === undefined
          ? null
          : cleanUntrusted(
              Array.isArray(comment) ? comment.join(" ") : comment,
              300
            ),
      durationMs: nowMs() - measuredAt,
      error: null
    };
  } finally {
    clearTimeout(timer);
  }
}
