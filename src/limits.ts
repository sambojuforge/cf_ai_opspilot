/**
 * Usage limits for every model call (see docs/COSTS.md and ADR-011).
 *
 * These caps keep each chat turn small and predictable on the Workers AI
 * free allowance (10,000 Neurons a day). Budgets reset at 00:00 UTC, the same
 * time as the Workers AI daily allowance.
 */

/** Most tokens the model may generate in one turn. */
export const MAX_OUTPUT_TOKENS = 512;

/** Most recent messages sent to the model as context. */
export const MAX_CONTEXT_MESSAGES = 12;

/** Longest text, in characters, kept from any single message. */
export const MAX_MESSAGE_CHARS = 4_000;

/** Most model steps (tool-call rounds) in one turn. */
export const MAX_STEPS = 4;

/** Messages kept in Durable Object storage per conversation. */
export const MAX_PERSISTED_MESSAGES = 50;

/** Most tool calls the agent may make over an incident's lifetime. */
export const MAX_TOOL_CALLS_PER_INCIDENT = 30;

/** Most incidents one anonymous session may hold at a time. */
export const MAX_INCIDENTS_PER_SESSION = 20;

/**
 * Retention: incident data is deleted automatically after this long without
 * activity (see docs/DATA-RETENTION.md). Matches the session cookie lifetime,
 * after which no one can reach the data anyway.
 */
export const RETENTION_SECONDS = 7 * 24 * 60 * 60;

/** Field length limits for incident records (characters). */
export const FIELD_LIMITS = {
  title: 120,
  target: 200,
  description: 2_000,
  reason: 500,
  findingSummary: 300,
  findingEvidence: 1_000,
  /** Each fact the user enters (impact, root cause, mitigation, ...). */
  fact: 2_000
} as const;

/** Characters of each user-entered fact shown to the model in the incident record. */
export const MAX_FACT_CONTEXT_CHARS = 300;

/** Generated documents (reports): versions kept per kind, size, spacing. */
export const DOCUMENT_LIMITS = {
  versionsKept: 5,
  maxChars: 24_000,
  minSecondsBetween: 10,
  /** AI drafts (reports and runbooks together) per session per UTC day (D8). */
  aiDraftsPerSessionPerDay: 3,
  /** Output caps for one draft, in tokens (D8). The chat's cap stays 512. */
  reportOutputTokens: 900,
  runbookOutputTokens: 1_200,
  /** Largest incident data sent with a draft request, in characters (about 4,000 tokens). */
  draftInputChars: 12_000
} as const;

/** Most timeline entries and findings returned to the model at once. */
export const MAX_CONTEXT_ENTRIES = 20;

/** Longest incident record (JSON characters) sent to the model each turn. */
export const MAX_TOOL_RESULT_CHARS = 4_000;

/**
 * Most input tokens (estimated) in one model call: system prompt, tool
 * definitions, history, the user's message and tool results together.
 * Older history is dropped first; if the call still does not fit, the model
 * is not called.
 */
export const MAX_INPUT_TOKENS = 6_000;

/**
 * Conservative characters-per-token ratio for estimating input size before a
 * call. English text averages about 4 characters per token, so 3
 * over-estimates on purpose. Real token counts reported by the model replace
 * the estimate after each call.
 */
export const CHARS_PER_TOKEN_ESTIMATE = 3;

/** Neurons the whole app may use per UTC day (the free allowance is 10,000). */
export const GLOBAL_DAILY_NEURONS = 7_000;

/**
 * Neurons the whole app may use per UTC month (prompt entry 20: a
 * conservative monthly AI budget). At $0.011 per 1,000 Neurons, 90,000 is
 * $0.99 even if none of it fell within the daily free allowance, so the
 * app alone can't pass the $1 monthly Workers AI target.
 */
export const GLOBAL_MONTHLY_NEURONS = 90_000;

/**
 * New incidents across all sessions per UTC day (prompt entry 22). Each
 * incident is a Durable Object with its own storage; this caps what a flood
 * of new anonymous sessions can create, whatever its source.
 */
export const GLOBAL_DAILY_INCIDENTS = 300;

/** Neurons one session may use per UTC day. */
export const SESSION_DAILY_NEURONS = 1_000;

/** Neurons one chat turn (all of its model calls) may use. */
export const TURN_NEURONS = 1_000;

/** Chat messages one session may send per UTC day. */
export const SESSION_DAILY_MESSAGES = 10;

/** Shortest gap between two chat messages from one session, in seconds. */
export const MIN_SECONDS_BETWEEN_MESSAGES = 3;

/**
 * Limits for the network diagnostic tools (Phase 3, prompt entry 15, ADR-016).
 * Enforced in code before any request leaves the app, whichever model calls
 * the tools.
 */
export const DIAGNOSTIC_LIMITS = {
  /**
   * External requests (DNS over HTTPS, HTTP checks, the demo Worker) one chat
   * turn may make, counting every redirect hop. The Workers Free plan allows
   * 50 external subrequests per invocation; model and Durable Object calls
   * count against a separate limit of 1,000. The rest is headroom.
   */
  subrequestsPerTurn: 24,
  /**
   * Wall-clock time the diagnostics of one turn may take before no new check
   * or redirect hop starts, so a turn of slow or timed-out checks can't keep
   * the user waiting for minutes. A request already sent still runs to its
   * own timeout.
   */
  diagnosticMsPerTurn: 20_000,
  dnsLookupsPerTurn: 3,
  httpChecksPerTurn: 2,
  /** Failed requests are never retried automatically. */
  retries: 0,
  dnsTimeoutMs: 3_000,
  httpTimeoutMs: 5_000,
  /** Redirects an HTTP check follows, each one checked like the first request. */
  httpMaxRedirects: 3,
  /** Most bytes read from a DNS over HTTPS response. */
  maxDnsResponseBytes: 65_536,
  maxDnsRecords: 20,
  /** Longest record value kept, in characters. */
  maxRecordChars: 255,
  /** Diagnostics one session may run per UTC day, keyed by session id. */
  sessionPerDay: 40,
  /** Diagnostics all sessions together may run per UTC day. */
  globalPerDay: 1_000,
  /** HTTP requests to the owner's portfolio hosts, across all sessions. */
  portfolioHttpPerHour: 10,
  portfolioHttpPerDay: 50,
  /** Portfolio results are reused for this long, labelled as cached. */
  portfolioCacheSeconds: 300,
  /** Longest diagnostic result (JSON characters) sent to the model. */
  toolResultChars: 1_500
} as const;
