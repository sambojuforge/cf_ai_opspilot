/**
 * Activity, retention and deletion for one IncidentAgent, written against
 * ports so it is tested in Node with real SQLite and fake alarms.
 *
 * Guarantees:
 * - Deletion is idempotent and leaves a tombstone, so later connections,
 *   messages or stale requests cannot recreate the incident.
 * - Storage teardown (conversation, records, findings, agent state, SQLite)
 *   runs in the agent's own alarm through destroy().
 * - Nothing here calls the model.
 */
import {
  summarize,
  type Incident,
  type IncidentStore,
  type IncidentSummary
} from "./incidents";
import { expiryCheck } from "./retention";

export interface LifecyclePorts {
  store: IncidentStore & { wipe(): void };
  meta: {
    get(key: string): string | null;
    set(key: string, value: string): void;
  };
  schedule(
    delaySeconds: number,
    callback: "expire" | "selfDestruct"
  ): Promise<string>;
  cancel(id: string): Promise<void>;
  directory: {
    sync(summary: IncidentSummary): Promise<void>;
    remove(id: string): Promise<void>;
  };
  /** Stops in-flight model turns and closes every WebSocket to this agent. */
  disconnectAll(): void;
  destroy(): Promise<void>;
  clock(): number;
}

export class IncidentLifecycle {
  constructor(
    private readonly ports: LifecyclePorts,
    private readonly incidentId: string
  ) {}

  isDeleted(): boolean {
    return this.ports.meta.get("deleted") === "1";
  }

  /** The incident exists and was not deleted: the only state that accepts connections. */
  active(): Incident | null {
    return this.isDeleted() ? null : this.ports.store.get();
  }

  /** Records activity, syncs the directory, and moves the retention alarm. */
  async touch(): Promise<void> {
    const current = this.active();
    if (!current) return;
    const incident = { ...current, updatedAt: this.ports.clock() };
    this.ports.store.update(incident);
    await this.ports.directory.sync(summarize(incident));
    await this.scheduleExpiry(incident.updatedAt);
  }

  /** Records the absolute end of the owning session (set once, at creation). */
  setSessionEnd(endsAt: number): void {
    if (this.ports.meta.get("session_ends_at") === null)
      this.ports.meta.set("session_ends_at", String(endsAt));
  }

  private sessionEnd(): number | undefined {
    const value = this.ports.meta.get("session_ends_at");
    return value === null ? undefined : Number(value);
  }

  async scheduleExpiry(lastActivity: number): Promise<void> {
    const previous = this.ports.meta.get("expiry_schedule");
    if (previous) await this.ports.cancel(previous);
    const { delaySeconds } = expiryCheck(
      lastActivity,
      this.ports.clock(),
      this.sessionEnd()
    );
    const id = await this.ports.schedule(delaySeconds, "expire");
    this.ports.meta.set("expiry_schedule", id);
  }

  /** User deletion. Safe to call any number of times. */
  async purge(): Promise<void> {
    const first = !this.isDeleted();
    this.ports.meta.set("deleted", "1");
    this.ports.disconnectAll();
    this.ports.store.wipe();
    if (first || this.ports.meta.get("destroy_scheduled") !== "1") {
      await this.ports.schedule(0, "selfDestruct");
      this.ports.meta.set("destroy_scheduled", "1");
    }
  }

  /** Retention alarm. */
  async expire(): Promise<"kept" | "deleted"> {
    const incident = this.active();
    if (incident) {
      const check = expiryCheck(
        incident.updatedAt,
        this.ports.clock(),
        this.sessionEnd()
      );
      if (!check.expired) {
        await this.scheduleExpiry(incident.updatedAt);
        return "kept";
      }
      try {
        await this.ports.directory.remove(this.incidentId);
      } catch {
        // The directory deletes itself after the same period of inactivity,
        // and its stale entry cannot reopen a deleted incident. Data deletion
        // must not depend on it.
      }
    }
    this.ports.meta.set("deleted", "1");
    this.ports.disconnectAll();
    this.ports.store.wipe();
    await this.ports.destroy();
    return "deleted";
  }
}
