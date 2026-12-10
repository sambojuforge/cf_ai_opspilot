/**
 * The diagnostic tools the model may call (prompt entry 15, ADR-016).
 *
 * The model only picks a tool and fills validated inputs. Everything that
 * decides whether a request is sent (the allowlist, the per-turn budget, the
 * session, global and portfolio limits, the cache) is code here, applied the
 * same way whichever model is configured. Every run, refused ones included,
 * is stored as evidence with an id the app assigns, and on the timeline.
 */
import { tool } from "ai";
import { z } from "zod";
import {
  chargeToolCall,
  type DiagnosticTool,
  type EvidenceInput,
  type EvidenceStatus,
  type IncidentStore,
  type RequestOrigin
} from "../incidents";
import { DIAGNOSTIC_LIMITS } from "../limits";
import type { BudgetRefusal, TurnBudget } from "./budget";
import type { CounterAdmission } from "./counters";
import {
  DNS_LIMITATIONS,
  DNS_TYPE_NAMES,
  type DnsObservation,
  type DnsTransport,
  queryDns
} from "./dns";
import {
  checkHost,
  DEMO_ZONE,
  type HostRejection,
  PORTFOLIO_HOSTS
} from "./hosts";
import {
  HTTP_LIMITATIONS,
  type HttpObservation,
  type HttpTransport,
  parseHttpTarget,
  runHttpCheck,
  type UrlRejection
} from "./http";
import { cleanUntrusted, UNTRUSTED_NOTE } from "./untrusted";

/** The global ledger (UsageLedger "global"), shared by all sessions. */
export interface GlobalDiagnosticsLedger {
  cached(
    key: string,
    now: number
  ): Promise<{ value: string; storedAt: number } | null>;
  admit(portfolioHttp: boolean, now: number): Promise<CounterAdmission>;
  store(key: string, value: string, now: number): Promise<void>;
}

/** The session's own daily limit (its SessionDirectory). */
export interface SessionDiagnosticsLimit {
  admit(now: number): Promise<CounterAdmission>;
}

export interface DiagnosticDeps {
  store: IncidentStore;
  /** Unix seconds. */
  clock: () => number;
  /** Unix milliseconds, for measuring durations. */
  nowMs: () => number;
  budget: TurnBudget;
  global: GlobalDiagnosticsLedger;
  session: SessionDiagnosticsLimit;
  dns: { portfolio: DnsTransport; demo: DnsTransport };
  http: { portfolio: HttpTransport; demo: HttpTransport };
  origin: RequestOrigin;
  /** The id of the user message this turn answers, stored with the evidence. */
  messageId: string | null;
}

type ToolResult = Record<string, unknown>;

export type RefusalReason =
  | HostRejection
  | UrlRejection
  | BudgetRefusal
  | "session_daily_limit"
  | "global_daily_limit"
  | "portfolio_hourly_limit"
  | "portfolio_daily_limit";

const ALLOWED_NAMES = `${PORTFOLIO_HOSTS.join(", ")} and names under ${DEMO_ZONE} (the synthetic demo zone)`;

const REFUSAL_MESSAGES: Record<RefusalReason, string> = {
  hostname_invalid: "Not checked: that is not a valid hostname.",
  ip_literal:
    "Not checked: IP addresses are not accepted, only the allowed hostnames.",
  single_label: "Not checked: that is not a fully qualified hostname.",
  not_allowed: `Not checked: this app may only look up ${ALLOWED_NAMES}. Tell the user this name can't be checked here, and suggest how they can check it themselves.`,
  url_invalid: "Not checked: that is not a valid https URL or hostname.",
  scheme_not_allowed:
    "Not checked: only https is allowed, as a hostname or https:// URL.",
  port_not_allowed: "Not checked: ports can't be specified.",
  path_not_allowed: `Not checked: only the root path "/" can be checked, with no query string.`,
  credentials_not_allowed:
    "Not checked: URLs with user names or passwords are refused.",
  turn_dns_limit:
    "Not checked: the DNS lookup limit for this message was reached. Answer with the evidence you have.",
  turn_http_limit:
    "Not checked: the HTTP check limit for this message was reached. Answer with the evidence you have.",
  turn_subrequest_budget:
    "Not checked: this message used its whole diagnostic request budget. Answer with the evidence you have.",
  turn_time_budget:
    "Not checked: this message's diagnostics used their time limit. Answer with the evidence you have.",
  session_daily_limit:
    "Not checked: this session reached its daily diagnostic limit. Answer with the evidence you have.",
  global_daily_limit:
    "Not checked: the app reached its daily diagnostic limit. Answer with the evidence you have.",
  portfolio_hourly_limit:
    "Not checked: the hourly limit for checks of this site was reached. Answer with the evidence you have.",
  portfolio_daily_limit:
    "Not checked: the daily limit for checks of this site was reached. Answer with the evidence you have."
};

function counterRefusal(admission: CounterAdmission): RefusalReason | null {
  if (admission.ok) return null;
  if (admission.scope === "session") return "session_daily_limit";
  if (admission.scope === "global") return "global_daily_limit";
  return admission.window === "utc_day"
    ? "portfolio_daily_limit"
    : "portfolio_hourly_limit";
}

export const CheckHttpSchema = z.strictObject({
  url: z
    .string()
    .trim()
    .min(1)
    .max(300)
    .describe(
      'A hostname or https URL with path "/" only, such as https://samboju.com/'
    )
});

export const LookupDnsSchema = z.strictObject({
  hostname: z.string().trim().min(1).max(254),
  type: z.enum(DNS_TYPE_NAMES)
});

function dnsStatus(observation: DnsObservation): EvidenceStatus {
  if (observation.outcome === "answered") return "succeeded";
  return observation.outcome === "timed_out" ? "timed_out" : "failed";
}

function dnsSummary(o: DnsObservation): string {
  if (o.outcome === "timed_out") return "no answer (timed out)";
  if (o.outcome === "failed") return `failed (${o.error ?? "unknown error"})`;
  const count = o.records.length + o.recordsOmitted;
  return `${o.rcode}, ${count} record${count === 1 ? "" : "s"}`;
}

/**
 * The result the model sees: the evidence id, the cleaned observation and
 * its limitations, within DIAGNOSTIC_LIMITS.toolResultChars. Records are
 * dropped from the end first, and the count of dropped records is stated.
 */
export function dnsToolResult(
  evidenceId: string,
  observation: DnsObservation,
  cached: boolean
): ToolResult {
  const records = [...observation.records];
  let omitted = observation.recordsOmitted;
  const build = (): ToolResult => ({
    evidenceId,
    status: dnsStatus(observation),
    cached,
    synthetic: observation.synthetic,
    measuredAt: new Date(observation.measuredAt).toISOString(),
    observation: {
      hostname: observation.hostname,
      type: observation.type,
      outcome: observation.outcome,
      rcode: observation.rcode,
      dnssecValidated: observation.dnssecValidated,
      records,
      recordsOmitted: omitted,
      comment: observation.comment,
      resolver: observation.resolver,
      durationMs: observation.durationMs,
      error: observation.error
    },
    limitations: [
      ...DNS_LIMITATIONS,
      ...(observation.synthetic
        ? ["Synthetic demo data from the demo Worker, not a live observation."]
        : []),
      ...(cached
        ? ["Cached result: measured at measuredAt, not just now."]
        : [])
    ],
    note: UNTRUSTED_NOTE
  });
  let result = build();
  while (
    JSON.stringify(result).length > DIAGNOSTIC_LIMITS.toolResultChars &&
    records.length > 0
  ) {
    records.pop();
    omitted += 1;
    result = build();
  }
  return result;
}

function httpStatus(o: HttpObservation): EvidenceStatus {
  if (o.outcome === "timed_out") return "timed_out";
  if (
    o.outcome === "failed" ||
    o.outcome === "address_refused" ||
    o.outcome === "limit_reached"
  )
    return "failed";
  return "succeeded";
}

function httpSummary(o: HttpObservation): string {
  const status =
    o.finalStatus === null ? "no response" : `HTTP ${o.finalStatus}`;
  const redirects =
    o.hops.length > 1 ? ` after ${o.hops.length - 1} redirect(s)` : "";
  if (o.outcome === "responded") return `${status}${redirects}`;
  return `${o.outcome.replace(/_/g, " ")} (${o.error ?? status})`;
}

/**
 * The HTTP result the model sees, bounded like DNS results: hop headers are
 * dropped first (last hop kept longest), then earlier hops.
 */
export function httpToolResult(
  evidenceId: string,
  observation: HttpObservation,
  cached: boolean
): ToolResult {
  let hops = observation.hops.map((hop) => ({ ...hop }));
  let hopsOmitted = 0;
  const build = (): ToolResult => ({
    evidenceId,
    status: httpStatus(observation),
    cached,
    synthetic: observation.synthetic,
    measuredAt: new Date(observation.measuredAt).toISOString(),
    observation: {
      url: observation.url,
      method: observation.method,
      outcome: observation.outcome,
      finalStatus: observation.finalStatus,
      hops,
      hopsOmitted,
      redirectNotFollowed: observation.redirectNotFollowed,
      durationMs: observation.durationMs,
      error: observation.error
    },
    limitations: [
      ...HTTP_LIMITATIONS,
      ...(observation.synthetic
        ? ["Synthetic demo data from the demo Worker, not a live observation."]
        : []),
      ...(cached
        ? ["Cached result: measured at measuredAt, not just now."]
        : [])
    ],
    note: UNTRUSTED_NOTE
  });
  let result = build();
  const tooLong = () =>
    JSON.stringify(result).length > DIAGNOSTIC_LIMITS.toolResultChars;
  for (let i = 0; tooLong() && i < hops.length; i += 1) {
    const hop = hops[i];
    if (hop) hops[i] = { ...hop, headers: {}, addresses: [] };
    result = build();
  }
  while (tooLong() && hops.length > 1) {
    hops = hops.slice(1);
    hopsOmitted += 1;
    result = build();
  }
  return result;
}

function parseCachedHttp(value: string): HttpObservation | null {
  try {
    const parsed = JSON.parse(value) as HttpObservation;
    return typeof parsed?.url === "string" &&
      typeof parsed.measuredAt === "number" &&
      Array.isArray(parsed.hops)
      ? parsed
      : null;
  } catch {
    return null;
  }
}

/** Parses a cached observation; anything malformed counts as a cache miss. */
function parseCached(value: string): DnsObservation | null {
  try {
    const parsed = JSON.parse(value) as DnsObservation;
    return typeof parsed?.hostname === "string" &&
      typeof parsed.measuredAt === "number" &&
      Array.isArray(parsed.records)
      ? parsed
      : null;
  } catch {
    return null;
  }
}

export function diagnosticHandlers(deps: DiagnosticDeps) {
  const { store } = deps;

  function addEvidence(
    tool: DiagnosticTool,
    fields: Omit<EvidenceInput, "at" | "origin" | "tool" | "messageId">
  ): string {
    return store.addEvidence({
      at: deps.clock(),
      tool,
      origin: deps.origin,
      messageId: deps.messageId,
      ...fields
    });
  }

  function refuse(
    target: string,
    reason: RefusalReason,
    tool: DiagnosticTool = "dns"
  ): ToolResult {
    const evidenceId = addEvidence(tool, {
      target,
      status: "rejected",
      cached: false,
      synthetic: false,
      measuredAt: null,
      durationMs: null,
      result: null,
      error: reason
    });
    store.addTimeline({
      at: deps.clock(),
      author: "agent",
      kind: "diagnostic_rejected",
      text: `${tool === "dns" ? "DNS lookup" : "HTTP check"} of ${target} not run: ${reason.replace(/_/g, " ")}.`,
      evidenceId
    });
    return {
      evidenceId,
      status: "rejected",
      reason,
      message: REFUSAL_MESSAGES[reason]
    };
  }

  function record(observation: DnsObservation, cached: boolean): ToolResult {
    const evidenceId = addEvidence("dns", {
      target: `${observation.hostname} ${observation.type}`,
      status: dnsStatus(observation),
      cached,
      synthetic: observation.synthetic,
      measuredAt: observation.measuredAt,
      durationMs: observation.durationMs,
      result: JSON.stringify(observation),
      error: observation.error
    });
    const label = cached
      ? ` (cached result measured at ${new Date(observation.measuredAt).toISOString()})`
      : "";
    store.addTimeline({
      at: deps.clock(),
      author: "agent",
      kind: "diagnostic_completed",
      text: `DNS ${observation.type} lookup of ${observation.hostname}: ${dnsSummary(observation)}${label}.`,
      evidenceId
    });
    return dnsToolResult(evidenceId, observation, cached);
  }

  async function lookup(
    host: ReturnType<typeof checkHost>,
    target: string,
    type: z.infer<typeof LookupDnsSchema>["type"]
  ): Promise<ToolResult> {
    const charged = chargeToolCall(store, deps.clock());
    if ("error" in charged) return charged.error;
    if (!host.ok) return refuse(target, host.reason);

    const now = deps.clock();
    const cacheKey = `dns:${host.host}:${type}`;
    if (host.scope === "portfolio") {
      const hit = await deps.global.cached(cacheKey, now);
      const observation = hit ? parseCached(hit.value) : null;
      if (observation) {
        const refusal = deps.budget.startCheck("dns");
        if (refusal) return refuse(host.host, refusal);
        return record(observation, true);
      }
    }

    if (deps.budget.timeUp(deps.nowMs()))
      return refuse(host.host, "turn_time_budget");
    const turnRefusal = deps.budget.startCheck("dns");
    if (turnRefusal) return refuse(host.host, turnRefusal);
    if (!deps.budget.takeSubrequest())
      return refuse(host.host, "turn_subrequest_budget");
    const sessionRefusal = counterRefusal(await deps.session.admit(now));
    if (sessionRefusal) return refuse(host.host, sessionRefusal);
    const globalRefusal = counterRefusal(await deps.global.admit(false, now));
    if (globalRefusal) return refuse(host.host, globalRefusal);

    store.addTimeline({
      at: now,
      author: "agent",
      kind: "diagnostic_started",
      text: `DNS ${type} lookup of ${host.host} started.`
    });
    const transport =
      host.scope === "portfolio" ? deps.dns.portfolio : deps.dns.demo;
    const observation = await queryDns(host.host, type, transport, deps.nowMs);
    // Timeouts are not cached, so the next check measures again.
    if (host.scope === "portfolio" && observation.outcome !== "timed_out")
      await deps.global.store(cacheKey, JSON.stringify(observation), now);
    return record(observation, false);
  }

  function recordHttp(
    observation: HttpObservation,
    cached: boolean
  ): ToolResult {
    const evidenceId = addEvidence("http", {
      target: `HEAD ${observation.url}`,
      status: httpStatus(observation),
      cached,
      synthetic: observation.synthetic,
      measuredAt: observation.measuredAt,
      durationMs: observation.durationMs,
      result: JSON.stringify(observation),
      error: observation.error
    });
    const label = cached
      ? ` (cached result measured at ${new Date(observation.measuredAt).toISOString()})`
      : "";
    store.addTimeline({
      at: deps.clock(),
      author: "agent",
      kind: "diagnostic_completed",
      text: `HTTP check of ${observation.url}: ${httpSummary(observation)}${label}.`,
      evidenceId
    });
    return httpToolResult(evidenceId, observation, cached);
  }

  async function checkHttp(
    target: ReturnType<typeof parseHttpTarget>,
    shown: string
  ): Promise<ToolResult> {
    const charged = chargeToolCall(store, deps.clock());
    if ("error" in charged) return charged.error;
    if (!target.ok) return refuse(shown, target.reason, "http");

    const now = deps.clock();
    const cacheKey = `http:${target.host}`;
    if (target.scope === "portfolio") {
      const hit = await deps.global.cached(cacheKey, now);
      const observation = hit ? parseCachedHttp(hit.value) : null;
      if (observation) {
        const refusal = deps.budget.startCheck("http");
        if (refusal) return refuse(target.url, refusal, "http");
        return recordHttp(observation, true);
      }
    }

    if (deps.budget.timeUp(deps.nowMs()))
      return refuse(target.url, "turn_time_budget", "http");
    const turnRefusal = deps.budget.startCheck("http");
    if (turnRefusal) return refuse(target.url, turnRefusal, "http");
    const sessionRefusal = counterRefusal(await deps.session.admit(now));
    if (sessionRefusal) return refuse(target.url, sessionRefusal, "http");
    const portfolio = target.scope === "portfolio";
    if (!portfolio) {
      const globalRefusal = counterRefusal(await deps.global.admit(false, now));
      if (globalRefusal) return refuse(target.url, globalRefusal, "http");
    }

    let started = false;
    const outcome = await runHttpCheck(
      target,
      portfolio ? deps.http.portfolio : deps.http.demo,
      {
        // Every request to a portfolio host counts against the global and
        // portfolio caps, redirect hops included.
        admitHop: async (index) => {
          // A redirect hop starts only while the turn has time left.
          if (index > 0 && deps.budget.timeUp(deps.nowMs()))
            return "turn_time_budget";
          if (portfolio) {
            const refusal = counterRefusal(
              await deps.global.admit(true, deps.clock())
            );
            if (refusal) return refusal;
          }
          if (!started) {
            started = true;
            store.addTimeline({
              at: deps.clock(),
              author: "agent",
              kind: "diagnostic_started",
              text: `HTTP check of ${target.url} started.`
            });
          }
          return null;
        },
        takeSubrequest: () => deps.budget.takeSubrequest()
      },
      deps.nowMs
    );
    if ("refused" in outcome)
      return refuse(target.url, outcome.refused as RefusalReason, "http");
    // Only completed answers are cached; failures are measured again next time.
    if (
      portfolio &&
      (outcome.outcome === "responded" ||
        outcome.outcome.startsWith("redirect") ||
        outcome.outcome === "too_many_redirects")
    )
      await deps.global.store(cacheKey, JSON.stringify(outcome), now);
    return recordHttp(outcome, false);
  }

  return {
    async checkHttpEndpoint(
      input: z.infer<typeof CheckHttpSchema>
    ): Promise<ToolResult> {
      const parsed = CheckHttpSchema.safeParse(input);
      if (!parsed.success) return { error: "invalid_input" };
      const target = parseHttpTarget(parsed.data.url);
      const shown = target.ok
        ? target.url
        : cleanUntrusted(parsed.data.url, 300);
      // Same-turn deduplication, as for DNS (prompt entry 16).
      const turnKey = `http:${target.ok ? "ok" : "refused"}:${shown}`;
      return deps.budget.serial(async () => {
        const earlier = deps.budget.recall(turnKey);
        if (earlier) return reused(earlier);
        const result = await checkHttp(target, shown);
        deps.budget.remember(turnKey, result);
        return result;
      });
    },

    async lookupDns(
      input: z.infer<typeof LookupDnsSchema>
    ): Promise<ToolResult> {
      const parsed = LookupDnsSchema.safeParse(input);
      if (!parsed.success) return { error: "invalid_input" };

      const { type } = parsed.data;
      const host = checkHost(parsed.data.hostname);
      const target = host.ok
        ? host.host
        : cleanUntrusted(parsed.data.hostname, 254);
      // The same lookup again in this turn returns the first result: no new
      // request, evidence record or timeline entry (prompt entry 16).
      const turnKey = `dns:${host.ok ? "ok" : "refused"}:${target}:${type}`;

      return deps.budget.serial(async () => {
        const earlier = deps.budget.recall(turnKey);
        if (earlier) return reused(earlier);
        const result = await lookup(host, target, type);
        deps.budget.remember(turnKey, result);
        return result;
      });
    }
  };
}

/**
 * A repeated lookup gets the earlier result unchanged (same evidence id,
 * measurement time and live, cached or synthetic flags), marked as reused.
 */
function reused(earlier: ToolResult): ToolResult {
  return {
    ...earlier,
    reusedInTurn: true,
    duplicateNote:
      "Same check as earlier in this message: this is that result again, not a new measurement. Do not repeat this check."
  };
}

export function diagnosticTools(
  handlers: ReturnType<typeof diagnosticHandlers>
) {
  return {
    checkHttpEndpoint: tool({
      description: `Send one HEAD request to the root path "/" of a host and report the status, redirects and selected headers. Only https://samboju.com/, https://www.samboju.com/ and names under ${DEMO_ZONE} (synthetic demo scenarios) can be checked; other hosts, paths, ports and schemes are refused. Results are stored as evidence with an evidence id. Report only what the result shows, with its evidence id, and never claim it proves a root cause. Names under ${DEMO_ZONE} return synthetic demo data: say so.`,
      inputSchema: CheckHttpSchema,
      execute: async (input) => handlers.checkHttpEndpoint(input)
    }),
    lookupDns: tool({
      description: `Look up DNS records for one hostname through a fixed resolver. Only ${ALLOWED_NAMES} can be looked up; anything else is refused. Results are stored as evidence with an evidence id. Report only what the result shows, with its evidence id, and never claim it proves a root cause on its own. Names under ${DEMO_ZONE} return synthetic demo data: say so.`,
      inputSchema: LookupDnsSchema,
      execute: async (input) => handlers.lookupDns(input)
    })
  };
}
