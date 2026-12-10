/**
 * Usage accounting for Workers AI (see docs/COSTS.md and ADR-014).
 *
 * Pure helpers and the SQLite storage behind the daily Neuron budgets and the
 * per-session message rate limit. The Durable Objects that own this storage
 * (UsageLedger for the whole app, SessionDirectory per session) process one
 * request at a time, and every method here that checks and writes does so
 * synchronously with no `await` in between, so two concurrent calls can never
 * both pass a check that only one of them should pass.
 */
import { CHARS_PER_TOKEN_ESTIMATE } from "./limits";
import { DEFAULT_MODEL_KEY, MODELS, neuronsForModel } from "./models";

type Row = Record<string, SqlStorageValue>;

/** Estimated tokens for a piece of serialized input. Rounds up. */
export function estimateTokens(chars: number): number {
  return Math.ceil(chars / CHARS_PER_TOKEN_ESTIMATE);
}

/**
 * Estimated Neurons for a call to the default model. Rounds up, so estimates
 * never undercount. The budget gate uses the configured model's own rates
 * (neuronsForModel in models.ts).
 */
export function neuronsFor(inputTokens: number, outputTokens: number): number {
  return neuronsForModel(MODELS[DEFAULT_MODEL_KEY], inputTokens, outputTokens);
}

/** UTC day key, e.g. "2026-12-09". Budgets reset when it changes. */
export function utcDay(nowSeconds: number): string {
  return new Date(nowSeconds * 1000).toISOString().slice(0, 10);
}

/** UTC month key, e.g. "2026-12". The monthly budget resets when it changes. */
export function utcMonth(nowSeconds: number): string {
  return utcDay(nowSeconds).slice(0, 7);
}

/** Seconds until the next 00:00 UTC. */
export function secondsUntilUtcMidnight(nowSeconds: number): number {
  return 86_400 - (nowSeconds % 86_400);
}

export type Reservation =
  | { ok: true; used: number; limit: number }
  | { ok: false; used: number; limit: number; scope?: "day" | "month" };

/**
 * A daily Neuron budget. Each model call reserves its worst case before it
 * runs, then settles to the real usage afterwards, which releases the unused
 * part. A reservation that is never settled (for example if the object is
 * evicted mid-call) stays charged at its worst case, so failures can only
 * make the budget stricter, never looser.
 *
 * With a monthly limit (the global ledger only), every reservation and
 * settlement also moves a running total for the UTC month, in the same
 * synchronous step, so the month can't be exceeded either.
 */
export class SqlUsageStore {
  constructor(
    private readonly sql: SqlStorage,
    private readonly limit: number,
    private readonly monthlyLimit: number = Number.POSITIVE_INFINITY
  ) {
    sql.exec(`CREATE TABLE IF NOT EXISTS usage_reservations (
      id TEXT PRIMARY KEY,
      day TEXT NOT NULL,
      neurons INTEGER NOT NULL,
      settled INTEGER NOT NULL DEFAULT 0
    )`);
    sql.exec(`CREATE TABLE IF NOT EXISTS usage_months (
      month TEXT PRIMARY KEY,
      neurons INTEGER NOT NULL
    )`);
  }

  /** Neurons counted this UTC month (reservations and settled usage). */
  usedThisMonth(now: number): number {
    const row = this.sql
      .exec<Row>(
        "SELECT neurons FROM usage_months WHERE month = ?",
        utcMonth(now)
      )
      .toArray()[0];
    return row ? Number(row.neurons) : 0;
  }

  private addToMonth(month: string, neurons: number): void {
    this.sql.exec(
      `INSERT INTO usage_months (month, neurons) VALUES (?, ?)
       ON CONFLICT(month) DO UPDATE SET neurons = MAX(0, neurons + excluded.neurons)`,
      month,
      neurons
    );
  }

  used(day: string): number {
    return Number(
      this.sql
        .exec<Row>(
          "SELECT COALESCE(SUM(neurons), 0) AS n FROM usage_reservations WHERE day = ?",
          day
        )
        .one().n
    );
  }

  /**
   * Reserves `neurons` for call `id` if the day's total stays within the
   * limit. Check and write happen in one synchronous step.
   */
  reserve(id: string, neurons: number, now: number): Reservation {
    const day = utcDay(now);
    this.prune(day);
    const used = this.used(day);
    if (used + neurons > this.limit || this.exists(id)) {
      return { ok: false, used, limit: this.limit, scope: "day" };
    }
    const month = this.usedThisMonth(now);
    if (month + neurons > this.monthlyLimit) {
      return {
        ok: false,
        used: month,
        limit: this.monthlyLimit,
        scope: "month"
      };
    }
    this.sql.exec(
      "INSERT INTO usage_reservations (id, day, neurons) VALUES (?, ?, ?)",
      id,
      day,
      neurons
    );
    this.addToMonth(utcMonth(now), neurons);
    return { ok: true, used: used + neurons, limit: this.limit };
  }

  /**
   * Replaces a reservation with the measured usage. Idempotent: only the
   * first settle of a reservation counts. Unknown ids are ignored.
   */
  settle(id: string, neurons: number): void {
    const row = this.sql
      .exec<Row>(
        "SELECT day, neurons FROM usage_reservations WHERE id = ? AND settled = 0",
        id
      )
      .toArray()[0];
    if (!row) return;
    const measured = Math.max(0, Math.ceil(neurons));
    this.sql.exec(
      "UPDATE usage_reservations SET neurons = ?, settled = 1 WHERE id = ? AND settled = 0",
      measured,
      id
    );
    // The month keeps the measured amount in place of the reservation. A
    // call that used more than reserved raises the total, so the next
    // reservation sees the real figure.
    this.addToMonth(
      String(row.day).slice(0, 7),
      measured - Number(row.neurons)
    );
  }

  /** Remaining Neurons this month, or Infinity without a monthly limit. */
  remainingThisMonth(now: number): number {
    return Math.max(0, this.monthlyLimit - this.usedThisMonth(now));
  }

  /** Remaining Neurons today. */
  remaining(now: number): number {
    return Math.max(0, this.limit - this.used(utcDay(now)));
  }

  private exists(id: string): boolean {
    return (
      this.sql
        .exec("SELECT 1 FROM usage_reservations WHERE id = ?", id)
        .toArray().length > 0
    );
  }

  /**
   * Keeps only today's reservation rows (earlier days no longer affect the
   * daily budget; their amounts stay in the month's total) and the last
   * two months' totals.
   */
  private prune(day: string): void {
    this.sql.exec("DELETE FROM usage_reservations WHERE day <> ?", day);
    this.sql.exec(
      "DELETE FROM usage_months WHERE month < ?",
      previousMonth(day.slice(0, 7))
    );
  }
}

/** "2026-01" -> "2025-12". */
function previousMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 2, 1));
  return d.toISOString().slice(0, 7);
}

export type Admission =
  | { ok: true }
  | { ok: false; reason: "too_fast"; retryAfterSeconds: number }
  | { ok: false; reason: "daily_messages"; retryAfterSeconds: number };

/**
 * Per-session chat message limit: a minimum gap between messages and a daily
 * count. Admission is checked and recorded in one synchronous step.
 */
export class SqlMessageLimiter {
  constructor(
    private readonly sql: SqlStorage,
    private readonly dailyLimit: number,
    private readonly minGapSeconds: number
  ) {
    sql.exec(`CREATE TABLE IF NOT EXISTS message_limit (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      day TEXT NOT NULL,
      count INTEGER NOT NULL,
      last_at INTEGER NOT NULL
    )`);
  }

  /** Messages still allowed today. Read-only. */
  remaining(now: number): number {
    const row = this.sql
      .exec<Row>("SELECT day, count FROM message_limit WHERE id = 1")
      .toArray()[0];
    const count =
      row && String(row.day) === utcDay(now) ? Number(row.count) : 0;
    return Math.max(0, this.dailyLimit - count);
  }

  admit(now: number): Admission {
    const day = utcDay(now);
    const row = this.sql
      .exec<Row>("SELECT day, count, last_at FROM message_limit WHERE id = 1")
      .toArray()[0];
    const lastAt = row ? Number(row.last_at) : Number.NEGATIVE_INFINITY;
    const count = row && String(row.day) === day ? Number(row.count) : 0;

    if (now - lastAt < this.minGapSeconds) {
      return {
        ok: false,
        reason: "too_fast",
        retryAfterSeconds: this.minGapSeconds - (now - lastAt)
      };
    }
    if (count >= this.dailyLimit) {
      return {
        ok: false,
        reason: "daily_messages",
        retryAfterSeconds: secondsUntilUtcMidnight(now)
      };
    }
    this.sql.exec(
      `INSERT INTO message_limit (id, day, count, last_at) VALUES (1, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET day = excluded.day, count = excluded.count,
         last_at = excluded.last_at`,
      day,
      count + 1,
      now
    );
    return { ok: true };
  }
}

/** What the UI shows about today's usage. Counts only, no content. */
export interface UsageSummary {
  messagesLeft: number;
  messagesPerDay: number;
  sessionNeuronsLeft: number;
  sessionNeuronsPerDay: number;
  demoNeuronsLeft: number;
  demoNeuronsPerDay: number;
  /** ISO time of the next 00:00 UTC, when every budget resets. */
  resetsAt: string;
  /** True in mock mode: replies are simulated and no Neurons are used. */
  mock?: boolean;
  /** True when the kill switch has paused AI (OPSPILOT_MODE=AI_PAUSED). */
  aiPaused?: boolean;
}

export function nextUtcMidnight(now: number): string {
  return new Date((now + secondsUntilUtcMidnight(now)) * 1000).toISOString();
}
