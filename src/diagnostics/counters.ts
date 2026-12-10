/**
 * Counters and the result cache behind the diagnostic limits (prompt entry
 * 15, ADR-016). The SQLite here lives in Durable Objects that handle one
 * request at a time: the UsageLedger ("global", shared by every session) for
 * the global and portfolio limits and the cache, and each SessionDirectory
 * for the session's own daily limit. Each check-and-record runs as one
 * synchronous step, so two requests can never both pass a limit only one of
 * them should pass.
 */
import {
  DIAGNOSTIC_LIMITS,
  DOCUMENT_LIMITS,
  GLOBAL_DAILY_INCIDENTS
} from "../limits";
import { utcDay } from "../usage";

type Row = Record<string, SqlStorageValue>;

export type CounterScope =
  | "global"
  | "portfolio_http"
  | "session"
  | "session_ai_draft"
  | "global_incident";

/** A limit on events in one scope, per rolling window or per UTC day. */
export interface CounterRule {
  scope: CounterScope;
  limit: number;
  window: "utc_day" | { seconds: number };
}

export type CounterAdmission =
  | { ok: true }
  | { ok: false; scope: CounterScope; window: CounterRule["window"] };

/** Events older than this are deleted; no rule looks further back. */
const KEEP_SECONDS = 2 * 86_400;

export class SqlDiagnosticCounters {
  constructor(private readonly sql: SqlStorage) {
    sql.exec(`CREATE TABLE IF NOT EXISTS diagnostic_events (
      seq INTEGER PRIMARY KEY AUTOINCREMENT,
      scope TEXT NOT NULL,
      day TEXT NOT NULL,
      at INTEGER NOT NULL
    )`);
    sql.exec(`CREATE TABLE IF NOT EXISTS diagnostic_cache (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      stored_at INTEGER NOT NULL
    )`);
  }

  private count(rule: CounterRule, now: number): number {
    const row =
      rule.window === "utc_day"
        ? this.sql
            .exec<Row>(
              "SELECT COUNT(*) AS n FROM diagnostic_events WHERE scope = ? AND day = ?",
              rule.scope,
              utcDay(now)
            )
            .one()
        : this.sql
            .exec<Row>(
              "SELECT COUNT(*) AS n FROM diagnostic_events WHERE scope = ? AND at > ?",
              rule.scope,
              now - rule.window.seconds
            )
            .one();
    return Number(row.n);
  }

  /**
   * Checks every rule; only if all pass, records one event per distinct
   * scope. A refusal records nothing.
   */
  admit(rules: CounterRule[], now: number): CounterAdmission {
    for (const rule of rules) {
      if (this.count(rule, now) >= rule.limit)
        return { ok: false, scope: rule.scope, window: rule.window };
    }
    const day = utcDay(now);
    for (const scope of new Set(rules.map((rule) => rule.scope))) {
      this.sql.exec(
        "INSERT INTO diagnostic_events (scope, day, at) VALUES (?, ?, ?)",
        scope,
        day,
        now
      );
    }
    this.sql.exec(
      "DELETE FROM diagnostic_events WHERE at < ?",
      now - KEEP_SECONDS
    );
    return { ok: true };
  }

  /** Events counted today in a scope (for tests and usage displays). */
  usedToday(scope: CounterScope, now: number): number {
    return this.count({ scope, limit: 0, window: "utc_day" }, now);
  }

  /** A cached value no older than `maxAgeSeconds`, with the time it was stored. */
  cached(
    key: string,
    now: number,
    maxAgeSeconds: number
  ): { value: string; storedAt: number } | null {
    const row = this.sql
      .exec<Row>(
        "SELECT value, stored_at FROM diagnostic_cache WHERE key = ? AND stored_at > ?",
        key,
        now - maxAgeSeconds
      )
      .toArray()[0];
    return row
      ? { value: String(row.value), storedAt: Number(row.stored_at) }
      : null;
  }

  store(key: string, value: string, now: number, maxAgeSeconds: number): void {
    this.sql.exec(
      "INSERT OR REPLACE INTO diagnostic_cache (key, value, stored_at) VALUES (?, ?, ?)",
      key,
      value,
      now
    );
    this.sql.exec(
      "DELETE FROM diagnostic_cache WHERE stored_at <= ?",
      now - maxAgeSeconds
    );
  }
}

/** Rules the global ledger applies to one diagnostic. */
export function globalRules(portfolioHttp: boolean): CounterRule[] {
  const rules: CounterRule[] = [
    {
      scope: "global",
      limit: DIAGNOSTIC_LIMITS.globalPerDay,
      window: "utc_day"
    }
  ];
  if (portfolioHttp) {
    rules.push(
      {
        scope: "portfolio_http",
        limit: DIAGNOSTIC_LIMITS.portfolioHttpPerHour,
        window: { seconds: 3_600 }
      },
      {
        scope: "portfolio_http",
        limit: DIAGNOSTIC_LIMITS.portfolioHttpPerDay,
        window: "utc_day"
      }
    );
  }
  return rules;
}

/** The rule each session's directory applies. */
export const SESSION_RULES: CounterRule[] = [
  {
    scope: "session",
    limit: DIAGNOSTIC_LIMITS.sessionPerDay,
    window: "utc_day"
  }
];

/** AI drafts of reports and runbooks per session per UTC day (Phase 4, D8). */
export const SESSION_DRAFT_RULES: CounterRule[] = [
  {
    scope: "session_ai_draft",
    limit: DOCUMENT_LIMITS.aiDraftsPerSessionPerDay,
    window: "utc_day"
  }
];

/** New incidents across the whole app per UTC day (prompt entry 22). */
export const GLOBAL_INCIDENT_RULES: CounterRule[] = [
  {
    scope: "global_incident",
    limit: GLOBAL_DAILY_INCIDENTS,
    window: "utc_day"
  }
];
