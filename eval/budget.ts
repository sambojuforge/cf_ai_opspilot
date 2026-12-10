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

/**
 * Most Neurons beyond the daily free allowance that the owner authorized for
 * local development evaluations on the Workers Paid plan (prompt entry 20).
 * Billed at the Workers AI rate. It applies to this local harness only: the
 * app's own budgets (src/limits.ts) are unchanged by it.
 */
export const EVAL_ALLOWANCE_MAX = 50_000;

/** Models the evaluation can run: the app's own registry (src/models.ts). */
export {
  isModelKey as isEvalModelKey,
  MODELS as EVAL_MODELS
} from "../src/models";

/**
 * The run's budget, from the Neurons the dashboard shows as already used
 * today and the paid allowance still unspent (OPSPILOT_EVAL_ALLOWANCE, 0 by
 * default, at most EVAL_ALLOWANCE_MAX). Without an allowance the run never
 * takes the account past 10,000 minus the headroom. A run is still capped at
 * EVAL_MAX_NEURONS either way.
 */
export function evalBudget(
  usedToday: string | undefined,
  allowance: string | undefined = undefined
):
  | { ok: true; neurons: number; allowance: number }
  | { ok: false; reason: string } {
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
  const extra =
    allowance === undefined || allowance.trim() === "" ? 0 : Number(allowance);
  if (!Number.isInteger(extra) || extra < 0 || extra > EVAL_ALLOWANCE_MAX)
    return {
      ok: false,
      reason: `OPSPILOT_EVAL_ALLOWANCE must be a whole number from 0 to ${EVAL_ALLOWANCE_MAX}: the authorized paid allowance still unspent.`
    };
  const neurons = Math.min(
    EVAL_MAX_NEURONS,
    DAILY_FREE_NEURONS + extra - EVAL_HEADROOM_NEURONS - used
  );
  if (neurons < EVAL_MIN_NEURONS)
    return {
      ok: false,
      reason: `Only ${Math.max(0, neurons)} Neurons would be available. Run after 00:00 UTC, when the allowance resets, or within the authorized paid allowance.`
    };
  return { ok: true, neurons, allowance: extra };
}

/**
 * Neurons of a run that fall beyond the daily free allowance, so count
 * against the paid allowance (an estimate: the dashboard is authoritative).
 */
export function paidNeurons(usedTodayBefore: number, spent: number): number {
  // Never more than the run spent: usage before the run was already billed
  // (or free) whatever this run does.
  return Math.min(
    Math.round(spent),
    Math.max(0, Math.round(usedTodayBefore + spent - DAILY_FREE_NEURONS))
  );
}
