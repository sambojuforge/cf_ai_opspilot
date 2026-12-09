/**
 * Usage limits for every model call (see docs/COSTS.md and ADR-011).
 *
 * These caps keep each chat turn small and predictable on the Workers AI
 * free allowance. Budgets per session and per day are added in Phase 2.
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
