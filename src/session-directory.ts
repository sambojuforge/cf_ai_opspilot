/**
 * SessionDirectory: one per anonymous session, never routable from a browser.
 * Holds the session's incident index, its daily Neuron budget, its chat
 * message rate limit and its daily diagnostic limit. All are keyed by this object, which is named by the
 * session id, so renewing the session cookie never resets them. The Worker and the session's own
 * IncidentAgents reach it through internal stubs only.
 * Cleanup uses this object's own Durable Object alarm (no cron, no polling).
 */
import { Agent } from "agents";
import { SqlDirectoryStore } from "./directory-store";
import {
  type CounterAdmission,
  SESSION_DRAFT_RULES,
  SESSION_RULES,
  SqlDiagnosticCounters
} from "./diagnostics/counters";
import type { IncidentSummary } from "./incidents";
import {
  MIN_SECONDS_BETWEEN_MESSAGES,
  SESSION_DAILY_MESSAGES,
  SESSION_DAILY_NEURONS
} from "./limits";
import { expiryCheck, nowSeconds } from "./retention";
import {
  type Admission,
  type Reservation,
  SqlMessageLimiter,
  SqlUsageStore
} from "./usage";

export class SessionDirectory extends Agent<Env> {
  private storeInstance: SqlDirectoryStore | undefined;

  private get store(): SqlDirectoryStore {
    this.storeInstance ??= new SqlDirectoryStore(this.ctx.storage.sql);
    return this.storeInstance;
  }

  private usageInstance: SqlUsageStore | undefined;
  private limiterInstance: SqlMessageLimiter | undefined;

  private get usage(): SqlUsageStore {
    this.usageInstance ??= new SqlUsageStore(
      this.ctx.storage.sql,
      SESSION_DAILY_NEURONS
    );
    return this.usageInstance;
  }

  private get limiter(): SqlMessageLimiter {
    this.limiterInstance ??= new SqlMessageLimiter(
      this.ctx.storage.sql,
      SESSION_DAILY_MESSAGES,
      MIN_SECONDS_BETWEEN_MESSAGES
    );
    return this.limiterInstance;
  }

  private countersInstance: SqlDiagnosticCounters | undefined;

  private get counters(): SqlDiagnosticCounters {
    this.countersInstance ??= new SqlDiagnosticCounters(this.ctx.storage.sql);
    return this.countersInstance;
  }

  /** Counts one diagnostic against the session's daily limit. */
  admitDiagnostic(now: number): CounterAdmission {
    return this.counters.admit(SESSION_RULES, now);
  }

  /** Counts one AI draft (report or runbook) against the session's daily limit. */
  admitDraft(now: number): CounterAdmission {
    return this.counters.admit(SESSION_DRAFT_RULES, now);
  }

  /** Counts one chat message against the session's rate limits. */
  admitMessage(now: number): Admission {
    return this.limiter.admit(now);
  }

  reserve(id: string, neurons: number, now: number): Reservation {
    return this.usage.reserve(id, neurons, now);
  }

  settle(id: string, neurons: number): void {
    this.usage.settle(id, neurons);
  }

  /** Today's remaining messages and Neurons for this session. Read-only. */
  usageLeft(): { messagesLeft: number; neuronsLeft: number } {
    const now = nowSeconds();
    return {
      messagesLeft: this.limiter.remaining(now),
      neuronsLeft: this.usage.remaining(now)
    };
  }

  list(): IncidentSummary[] {
    return this.store.list();
  }

  has(id: string): boolean {
    return this.store.has(id);
  }

  ids(): string[] {
    return this.store.list().map((s) => s.id);
  }

  hasRoom(): boolean {
    return this.store.hasRoom();
  }

  async add(
    summary: IncidentSummary,
    sessionEndsAt: number
  ): Promise<{ ok: boolean }> {
    this.store.setSessionEnd(sessionEndsAt);
    const ok = this.store.add(summary);
    if (ok) await this.touch();
    return { ok };
  }

  /** Called by the session's IncidentAgent after changes. Ignores removed ids. */
  async sync(summary: IncidentSummary): Promise<void> {
    if (this.store.sync(summary)) await this.touch();
  }

  /** Idempotent. */
  async remove(id: string): Promise<void> {
    this.store.remove(id);
    await this.touch();
  }

  /** Records activity and moves the retention alarm to 7 days from now. */
  private async touch(): Promise<void> {
    const now = nowSeconds();
    this.store.setMeta("last_activity", String(now));
    await this.reschedule(
      expiryCheck(now, now, this.store.sessionEnd()).delaySeconds
    );
  }

  private async reschedule(delaySeconds: number): Promise<void> {
    const previous = this.store.getMeta("expiry_schedule");
    if (previous) await this.cancelSchedule(previous);
    const schedule = await this.schedule(delaySeconds, "expire");
    this.store.setMeta("expiry_schedule", schedule.id);
  }

  /**
   * Retention alarm. Every incident change touches the directory, so 7 days
   * without directory activity means every incident is also past retention
   * (each one deletes itself on its own alarm). The directory then deletes
   * itself, including any entry whose own cleanup failed. No AI calls.
   */
  async expire(): Promise<void> {
    const last = Number(this.store.getMeta("last_activity") ?? 0);
    const check = expiryCheck(last, nowSeconds(), this.store.sessionEnd());
    if (!check.expired) {
      await this.reschedule(check.delaySeconds);
      return;
    }
    await this.destroy();
  }
}
