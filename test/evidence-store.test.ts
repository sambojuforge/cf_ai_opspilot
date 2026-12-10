import { describe, expect, it } from "vitest";
import { SqlIncidentStore } from "../src/incident-store";
import {
  createIncident,
  incidentSnapshot,
  newIncidentId
} from "../src/incidents";
import {
  answerDemoQuery,
  isSlowName,
  SYNTHETIC_COMMENT
} from "../demo-targets/src/zone";
import { memorySql } from "./support/sqlite";

const NOW = 1_800_000_000;
const EVIDENCE = {
  at: NOW,
  tool: "dns" as const,
  target: "samboju.com A",
  status: "succeeded" as const,
  cached: false,
  synthetic: false,
  origin: "local_dev" as const,
  measuredAt: NOW * 1000,
  durationMs: 12,
  result: '{"rcode":"NOERROR"}',
  error: null,
  messageId: "m1"
};

describe("evidence storage", () => {
  it("assigns EV-n ids in order and reads them back", () => {
    const store = new SqlIncidentStore(memorySql());
    expect(store.addEvidence(EVIDENCE)).toBe("EV-1");
    expect(
      store.addEvidence({ ...EVIDENCE, status: "rejected", result: null })
    ).toBe("EV-2");
    expect(store.recentEvidence(10)).toEqual([
      { ...EVIDENCE, id: "EV-1" },
      { ...EVIDENCE, id: "EV-2", status: "rejected", result: null }
    ]);
  });

  it("adds the timeline's evidence column to a table created before Phase 3", () => {
    const sql = memorySql();
    sql.exec(`CREATE TABLE timeline (
      seq INTEGER PRIMARY KEY AUTOINCREMENT,
      at INTEGER NOT NULL, author TEXT NOT NULL, kind TEXT NOT NULL, text TEXT NOT NULL)`);
    sql.exec(
      "INSERT INTO timeline (at, author, kind, text) VALUES (?, ?, ?, ?)",
      NOW,
      "user",
      "created",
      "Old entry"
    );
    const store = new SqlIncidentStore(sql);
    store.addTimeline({
      at: NOW + 1,
      author: "agent",
      kind: "diagnostic_completed",
      text: "New entry",
      evidenceId: "EV-1"
    });
    expect(store.recentTimeline(10).map((e) => e.evidenceId)).toEqual([
      null,
      "EV-1"
    ]);
  });

  it("lists an evidence digest in the model's incident snapshot, without full results", () => {
    const store = new SqlIncidentStore(memorySql());
    createIncident(
      store,
      newIncidentId(),
      {
        title: "T",
        severity: "SEV3",
        target: "samboju.com",
        description: "Synthetic."
      },
      NOW
    );
    store.addEvidence(EVIDENCE);
    const snapshot = incidentSnapshot(store) as { evidence: unknown[] };
    expect(snapshot.evidence).toEqual([
      {
        id: "EV-1",
        tool: "dns",
        target: "samboju.com A",
        status: "succeeded",
        cached: false,
        synthetic: false
      }
    ]);
  });

  it("finds one evidence record by id, and nothing for unknown or malformed ids", () => {
    const store = new SqlIncidentStore(memorySql());
    store.addEvidence(EVIDENCE);
    expect(store.getEvidence("EV-1")).toEqual({ ...EVIDENCE, id: "EV-1" });
    for (const id of ["EV-2", "EV-0", "ev-1", "EV-1 OR 1=1", "1"])
      expect(store.getEvidence(id)).toBeNull();
  });

  it("adds the message column to an evidence table created before it existed", () => {
    const sql = memorySql();
    sql.exec(`CREATE TABLE evidence (
      seq INTEGER PRIMARY KEY AUTOINCREMENT,
      at INTEGER NOT NULL, tool TEXT NOT NULL, target TEXT NOT NULL,
      status TEXT NOT NULL, cached INTEGER NOT NULL, synthetic INTEGER NOT NULL,
      origin TEXT NOT NULL, measured_at INTEGER, duration_ms INTEGER,
      result TEXT, error TEXT)`);
    sql.exec(
      "INSERT INTO evidence (at, tool, target, status, cached, synthetic, origin) VALUES (?, 'dns', 'old A', 'succeeded', 0, 0, 'local_dev')",
      NOW
    );
    const store = new SqlIncidentStore(sql);
    new SqlIncidentStore(sql);
    expect(store.getEvidence("EV-1")?.messageId).toBeNull();
    expect(store.addEvidence(EVIDENCE)).toBe("EV-2");
    expect(store.getEvidence("EV-2")?.messageId).toBe("m1");
  });

  it("deletes evidence with the rest of the incident", () => {
    const store = new SqlIncidentStore(memorySql());
    store.addEvidence(EVIDENCE);
    store.wipe();
    expect(store.recentEvidence(10)).toEqual([]);
  });
});

describe("demo zone", () => {
  it("answers its scenarios in the resolver's JSON format, always labelled synthetic", () => {
    expect(answerDemoQuery("app.opspilot-demo.test", "A")).toMatchObject({
      Status: 0,
      Answer: [{ type: 1, data: "192.0.2.20" }],
      Comment: SYNTHETIC_COMMENT
    });
    expect(answerDemoQuery("missing.opspilot-demo.test", "A").Status).toBe(3);
    expect(answerDemoQuery("servfail.opspilot-demo.test", "A").Status).toBe(2);
    expect(answerDemoQuery("alias.opspilot-demo.test", "A")).toMatchObject({
      Status: 3,
      Answer: [{ type: 5, data: "missing.opspilot-demo.test." }]
    });
    // A name that exists, asked for a type it has no records of.
    expect(answerDemoQuery("healthy.opspilot-demo.test", "MX")).toMatchObject({
      Status: 0,
      Answer: []
    });
    expect(isSlowName("SLOW.opspilot-demo.test.")).toBe(true);
  });
});
