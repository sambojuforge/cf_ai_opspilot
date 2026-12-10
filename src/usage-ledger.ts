/**
 * UsageLedger: one instance for the whole app, named "global". Holds the
 * global daily and monthly Neuron budgets (GLOBAL_DAILY_NEURONS,
 * GLOBAL_MONTHLY_NEURONS), and the global
 * diagnostic limits and portfolio result cache (Phase 3, ADR-016). Never
 * routable from a browser; only IncidentAgents reach it, through internal
 * stubs. Stores only random reservation ids, day keys, counts, event times
 * and cached public diagnostic results: no session ids and no conversation
 * content.
 */
import { Agent } from "agents";
import {
  type CounterAdmission,
  GLOBAL_INCIDENT_RULES,
  globalRules,
  SqlDiagnosticCounters
} from "./diagnostics/counters";
import {
  DIAGNOSTIC_LIMITS,
  GLOBAL_DAILY_NEURONS,
  GLOBAL_MONTHLY_NEURONS
} from "./limits";
import { nowSeconds } from "./retention";
import { type Reservation, SqlUsageStore } from "./usage";

export const GLOBAL_LEDGER_NAME = "global";

export class UsageLedger extends Agent<Env> {
  private storeInstance: SqlUsageStore | undefined;

  private get store(): SqlUsageStore {
    this.storeInstance ??= new SqlUsageStore(
      this.ctx.storage.sql,
      GLOBAL_DAILY_NEURONS,
      GLOBAL_MONTHLY_NEURONS
    );
    return this.storeInstance;
  }

  private countersInstance: SqlDiagnosticCounters | undefined;

  private get counters(): SqlDiagnosticCounters {
    this.countersInstance ??= new SqlDiagnosticCounters(this.ctx.storage.sql);
    return this.countersInstance;
  }

  /** Counts one diagnostic against the global (and portfolio HTTP) limits. */
  /** Counts one new incident against the app's daily limit. */
  admitIncident(now: number): CounterAdmission {
    return this.counters.admit(GLOBAL_INCIDENT_RULES, now);
  }

  admitDiagnostic(portfolioHttp: boolean, now: number): CounterAdmission {
    return this.counters.admit(globalRules(portfolioHttp), now);
  }

  /** A portfolio result measured within the cache window, if any. */
  cachedDiagnostic(
    key: string,
    now: number
  ): { value: string; storedAt: number } | null {
    return this.counters.cached(
      key,
      now,
      DIAGNOSTIC_LIMITS.portfolioCacheSeconds
    );
  }

  storeDiagnostic(key: string, value: string, now: number): void {
    this.counters.store(
      key,
      value,
      now,
      DIAGNOSTIC_LIMITS.portfolioCacheSeconds
    );
  }

  reserve(id: string, neurons: number, now: number): Reservation {
    return this.store.reserve(id, neurons, now);
  }

  settle(id: string, neurons: number): void {
    this.store.settle(id, neurons);
  }

  /** Neurons left for the app now: the smaller of today's and this month's. */
  remaining(): number {
    const now = nowSeconds();
    return Math.min(
      this.store.remaining(now),
      this.store.remainingThisMonth(now)
    );
  }
}
