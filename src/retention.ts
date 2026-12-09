/**
 * Automatic deletion after inactivity (see docs/DATA-RETENTION.md).
 * Pure functions, tested with a fixed clock.
 */
import { RETENTION_SECONDS } from "./limits";

/** Shortest delay for a retention alarm, so alarms never spin. */
export const MIN_ALARM_SECONDS = 60;

/**
 * Whether data has expired, and when to check next. Data is deleted 7 days
 * after its last activity, or when its session reaches its absolute end
 * (`sessionEndsAt`), whichever comes first.
 */
export function expiryCheck(
  lastActivity: number,
  now: number,
  sessionEndsAt: number = Number.POSITIVE_INFINITY
): { expired: boolean; delaySeconds: number } {
  const deadline = Math.min(lastActivity + RETENTION_SECONDS, sessionEndsAt);
  const remaining = deadline - now;
  return remaining <= 0
    ? { expired: true, delaySeconds: 0 }
    : { expired: false, delaySeconds: Math.max(MIN_ALARM_SECONDS, remaining) };
}

export function nowSeconds(): number {
  return Math.floor(Date.now() / 1000);
}
