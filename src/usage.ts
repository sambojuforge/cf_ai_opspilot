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

/** Seconds until the next 00:00 UTC. */
export function secondsUntilUtcMidnight(nowSeconds: number): number {
  return 86_400 - (nowSeconds % 86_400);
}

export type Reservation =
  | { ok: true; used: number; limit: number }
  | { ok: false; used: number; limit: number };

/**
 * A daily Neuron budget. Each model call reserves its worst case before it
 * runs, then settles to the real usage afterwards, which releases the unused
 * part. A reservation that is never settled (for example if the object is
 * evicted mid-call) stays charged at its worst case, so failures can only
 * make the budget stricter, never looser.
 */
export class SqlUsageStore {
  constructor(
    private readonly sql: SqlStorage,
    private readonly limit: number
  ) {
    sql.exec(`CREATE TABLE IF NOT EXISTS usage_reservations (
      id TEXT PRIMARY KEY,
      day TEXT NOT NULL,
      neurons INTEGER NOT NULL,
      settled INTEGER NOT NULL DEFAULT 0
    )`);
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
      return { ok: false, used, limit: this.limit };
    }
    this.sql.exec(
      "INSERT INTO usage_reservations (id, day, neurons) VALUES (?, ?, ?)",
      id,
      day,
      neurons
    );
    return { ok: true, used: used + neurons, limit: this.limit };
  }

  /**
   * Replaces a reservation with the measured usage. Idempotent: only the
   * first settle of a reservation counts. Unknown ids are ignored.
   */
  settle(id: string, neurons: number): void {
    this.sql.exec(
      "UPDATE usage_reservations SET neurons = ?, settled = 1 WHERE id = ? AND settled = 0",
      Math.max(0, Math.ceil(neurons)),
      id
    );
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

  /** Keeps only today's rows; earlier days no longer affect any budget. */
  private prune(day: string): void {
    this.sql.exec("DELETE FROM usage_reservations WHERE day <> ?", day);
  }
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
}

export function nextUtcMidnight(now: number): string {
  return new Date((now + secondsUntilUtcMidnight(now)) * 1000).toISOString();
}
