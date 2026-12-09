/**
 * Budget rules for the one-off model evaluation (docs/MODEL-EVALUATION.md).
 * Pure, so they are unit-tested.
 */

/** Approved maximum spend for one evaluation run (Phase 2 approval). */
export const EVAL_MAX_NEURONS = 5_000;

/** The free daily allowance shared by everything on the account. */
export const DAILY_FREE_NEURONS = 10_000;

/** Left untouched for the app and development on the same day. */
export const EVAL_HEADROOM_NEURONS = 1_000;

/** Below this the run would be cut short, so it is refused instead. */
export const EVAL_MIN_NEURONS = 3_000;

export const EVAL_MODELS = {
  "llama-3.3": "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
  "llama-4-scout": "@cf/meta/llama-4-scout-17b-16e-instruct"
} as const;

export type EvalModelKey = keyof typeof EVAL_MODELS;

export function isEvalModelKey(value: string): value is EvalModelKey {
  return Object.hasOwn(EVAL_MODELS, value);
}

/**
 * The run's budget, from the Neurons the dashboard shows as already used
 * today. The run never takes the account past 10,000 minus the headroom.
 */
export function evalBudget(
  usedToday: string | undefined
): { ok: true; neurons: number } | { ok: false; reason: string } {
  const used = Number(usedToday);
  if (
    usedToday === undefined ||
    usedToday.trim() === "" ||
    !Number.isFinite(used) ||
    used < 0
  )
    return {
      ok: false,
      reason:
        "Set OPSPILOT_EVAL_USED_TODAY to the Neurons the Cloudflare dashboard shows as used today."
    };
  const neurons = Math.min(
    EVAL_MAX_NEURONS,
    DAILY_FREE_NEURONS - EVAL_HEADROOM_NEURONS - used
  );
  if (neurons < EVAL_MIN_NEURONS)
    return {
      ok: false,
      reason: `Only ${Math.max(0, neurons)} Neurons would be available. Run after 00:00 UTC, when the allowance resets.`
    };
  return { ok: true, neurons };
}
