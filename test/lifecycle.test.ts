import { describe, expect, it, vi } from "vitest";
import {
  createIncident,
  incidentSnapshot,
  toolHandlers
} from "../src/incidents";
import {
  IncidentLifecycle,
  type LifecyclePorts
} from "../src/incident-lifecycle";
import { SqlIncidentStore, SqlMeta } from "../src/incident-store";
import { RETENTION_SECONDS } from "../src/limits";
import { expiryCheck, MIN_ALARM_SECONDS } from "../src/retention";
import { SESSION_IDLE_SECONDS } from "../src/session";
import { memorySql } from "./support/sqlite";
import { turnOf } from "./support/turn";

const NOW = 1_800_000_000;
const ID = "inc-0123456789abcdef";

function setup() {
  const sql = memorySql();
  const store = new SqlIncidentStore(sql);
  let clock = NOW;
  const scheduled: { id: string; delay: number; callback: string }[] = [];
  const cancelled: string[] = [];
  const ports = {
    store,
    meta: new SqlMeta(sql),
    schedule: vi.fn(async (delay: number, callback: string) => {
      const id = `s${scheduled.length + 1}`;
      scheduled.push({ id, delay, callback });
      return id;
    }),
    cancel: vi.fn(async (id: string) => {
      cancelled.push(id);
    }),
    directory: { sync: vi.fn(async () => {}), remove: vi.fn(async () => {}) },
    disconnectAll: vi.fn(),
    destroy: vi.fn(async () => {}),
    clock: () => clock
  } satisfies LifecyclePorts;
  createIncident(
    store,
    ID,
    {
      title: "Synthetic",
      severity: "SEV3",
      target: "example.test",
      description: "Test"
    },
    NOW
  );
  const lifecycle = new IncidentLifecycle(ports, ID);
  return {
    store,
    ports,
    lifecycle,
    scheduled,
    cancelled,
    advance: (seconds: number) => {
      clock += seconds;
    }
  };
}

describe("retention policy", () => {
  it("matches the session idle lifetime", () => {
    expect(RETENTION_SECONDS).toBe(7 * 24 * 60 * 60);
    expect(SESSION_IDLE_SECONDS).toBe(RETENTION_SECONDS);
  });

  it("expires exactly after the retention period", () => {
    expect(expiryCheck(NOW, NOW + RETENTION_SECONDS - 1)).toEqual({
      expired: false,
      delaySeconds: MIN_ALARM_SECONDS
    });
    expect(expiryCheck(NOW, NOW + RETENTION_SECONDS).expired).toBe(true);
  });

  it("also expires at the session's absolute end, even if recently active", () => {
    const sessionEnd = NOW + 3600;
    expect(expiryCheck(NOW, NOW + 60, sessionEnd)).toEqual({
      expired: false,
      delaySeconds: 3540
    });
    expect(expiryCheck(NOW + 3000, sessionEnd, sessionEnd).expired).toBe(true);
  });
});

describe("automatic expiry", () => {
  it("keeps an active incident and moves its alarm", async () => {
    const t = setup();
    await t.lifecycle.scheduleExpiry(NOW);
    t.advance(3 * 24 * 3600);
    await t.lifecycle.touch();
    expect(t.cancelled).toEqual(["s1"]);
    expect(t.scheduled.at(-1)).toMatchObject({
      callback: "expire",
      delay: RETENTION_SECONDS
    });
    expect(t.ports.directory.sync).toHaveBeenCalled();

    t.advance(RETENTION_SECONDS - 1);
    expect(await t.lifecycle.expire()).toBe("kept");
    expect(t.ports.destroy).not.toHaveBeenCalled();
  });

  it("deletes everything after 7 days without activity", async () => {
    const t = setup();
    t.advance(RETENTION_SECONDS);
    expect(await t.lifecycle.expire()).toBe("deleted");
    expect(t.ports.directory.remove).toHaveBeenCalledWith(ID);
    expect(t.store.get()).toBeNull();
    expect(t.store.recentTimeline(10)).toEqual([]);
    expect(t.ports.disconnectAll).toHaveBeenCalled();
    expect(t.ports.destroy).toHaveBeenCalledOnce();
  });

  it("deletes active data when the owning session reaches its 30-day end", async () => {
    const t = setup();
    t.lifecycle.setSessionEnd(NOW + 24 * 3600);
    t.lifecycle.setSessionEnd(NOW + 99 * 24 * 3600); // recorded once, never extended
    t.advance(23 * 3600);
    await t.lifecycle.touch();
    expect(t.scheduled.at(-1)).toMatchObject({
      callback: "expire",
      delay: 3600
    });
    t.advance(3600);
    expect(await t.lifecycle.expire()).toBe("deleted");
    expect(t.store.get()).toBeNull();
  });

  it("still deletes the data when the directory cannot be reached", async () => {
    const t = setup();
    t.ports.directory.remove.mockRejectedValueOnce(new Error("unreachable"));
    t.advance(RETENTION_SECONDS);
    expect(await t.lifecycle.expire()).toBe("deleted");
    expect(t.store.get()).toBeNull();
    expect(t.ports.destroy).toHaveBeenCalledOnce();
  });
});

describe("manual deletion", () => {
  it("wipes records, disconnects clients and schedules teardown", async () => {
    const t = setup();
    toolHandlers(
      t.store,
      () => NOW,
      turnOf(["checkout returns 502 errors"])
    ).recordFinding({
      summary: "s",
      evidence: "returns 502 errors",
      confidence: "low"
    });
    expect(t.store.recentFindings(10)).toHaveLength(1);
    await t.lifecycle.purge();
    expect(t.store.get()).toBeNull();
    expect(t.store.recentFindings(10)).toEqual([]);
    expect(t.ports.disconnectAll).toHaveBeenCalled();
    expect(t.scheduled).toContainEqual(
      expect.objectContaining({ callback: "selfDestruct", delay: 0 })
    );
  });

  it("is idempotent", async () => {
    const t = setup();
    await t.lifecycle.purge();
    await t.lifecycle.purge();
    expect(
      t.scheduled.filter((s) => s.callback === "selfDestruct")
    ).toHaveLength(1);
    expect(t.lifecycle.isDeleted()).toBe(true);
  });

  it("cannot be undone by late activity or a stale request", async () => {
    const t = setup();
    await t.lifecycle.purge();
    expect(t.lifecycle.active()).toBeNull();
    await t.lifecycle.touch();
    expect(t.ports.directory.sync).not.toHaveBeenCalled();
    expect(
      toolHandlers(t.store, () => NOW, turnOf([])).updateIncidentStatus({
        status: "identified",
        reason: "Late tool call"
      })
    ).toEqual({ error: "no_incident" });
    expect(incidentSnapshot(t.store)).toBeNull();
    expect(t.store.get()).toBeNull();
  });
});
