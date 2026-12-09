/**
 * Usage limits for every model call (see docs/COSTS.md and ADR-011).
 *
 * These caps keep each chat turn small and predictable on the Workers AI
 * free allowance (10,000 Neurons a day). Budgets reset at 00:00 UTC, the same
 * time as the Workers AI daily allowance.
 */

/** Workers AI model. Llama 3.3 70B supports function calling (beta). */
export const MODEL_ID = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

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
  findingEvidence: 1_000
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

/**
 * Workers AI Neurons per million tokens for MODEL_ID, from the official
 * pricing page (checked 2026-12-09; see docs/COSTS.md).
 */
export const NEURONS_PER_MILLION_INPUT_TOKENS = 26_668;
export const NEURONS_PER_MILLION_OUTPUT_TOKENS = 204_805;

/** Neurons the whole app may use per UTC day (the free allowance is 10,000). */
export const GLOBAL_DAILY_NEURONS = 7_000;

/** Neurons one session may use per UTC day. */
export const SESSION_DAILY_NEURONS = 2_000;

/** Neurons one chat turn (all of its model calls) may use. */
export const TURN_NEURONS = 1_000;

/** Chat messages one session may send per UTC day. */
export const SESSION_DAILY_MESSAGES = 20;

/** Shortest gap between two chat messages from one session, in seconds. */
export const MIN_SECONDS_BETWEEN_MESSAGES = 3;
