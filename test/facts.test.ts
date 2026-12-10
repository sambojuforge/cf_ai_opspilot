/**
 * Phase 4, commit 1: facts only the user enters, and status and severity
 * set by the user. The model has no tool that reaches any of these.
 */
import { describe, expect, it } from "vitest";
import {
  createIncident,
  FACT_FIELDS,
  FACT_LABELS,
  incidentSnapshot,
  incidentTools,
  newIncidentId,
  setFacts,
  setSeverityByUser,
  setStatusByUser,
  toolHandlers
} from "../src/incidents";
import { SqlIncidentStore } from "../src/incident-store";
import { changedFacts, FACT_FORM, factsDraft } from "../src/incident-view";
import { FIELD_LIMITS, MAX_FACT_CONTEXT_CHARS } from "../src/limits";
import { memorySql } from "./support/sqlite";
import { turnOf } from "./support/turn";

const NOW = 1_800_000_000;

function setup() {
  const sql = memorySql();
  const store = new SqlIncidentStore(sql);
  createIncident(
    store,
    newIncidentId(),
    {
      title: "Checkout 502s",
      severity: "SEV3",
      target: "app.opspilot-demo.test",
      description: "Synthetic test incident."
    },
    NOW
  );
  return { sql, store };
}

describe("facts entered by the user", () => {
  it("stores changed fields, records who changed them, and touches the incident", () => {
    const { store } = setup();
    const changed = setFacts(
      store,
      { customerImpact: "  About 40% of checkouts failed.  " },
      NOW + 60
    );
    expect(changed).toEqual(["customerImpact"]);
    expect(store.getFacts()).toEqual({
      customerImpact: {
        text: "About 40% of checkouts failed.",
        updatedAt: NOW + 60
      }
    });
    expect(store.get()?.updatedAt).toBe(NOW + 60);
    expect(store.recentTimeline(10).at(-1)).toMatchObject({
      author: "user",
      kind: "facts",
      text: "Updated by the user: customer impact."
    });
  });

  it("writes nothing when nothing changed", () => {
    const { store } = setup();
    setFacts(store, { mitigationActions: "Rolled back." }, NOW + 1);
    const entries = store.recentTimeline(10).length;
    expect(
      setFacts(store, { mitigationActions: "Rolled back." }, NOW + 2)
    ).toEqual([]);
    expect(setFacts(store, {}, NOW + 3)).toEqual([]);
    expect(store.recentTimeline(10)).toHaveLength(entries);
    expect(store.get()?.updatedAt).toBe(NOW + 1);
  });

  it("clears a fact with an empty string", () => {
    const { store } = setup();
    setFacts(
      store,
      { confirmedRootCause: "Expired origin certificate." },
      NOW + 1
    );
    expect(setFacts(store, { confirmedRootCause: "" }, NOW + 2)).toEqual([
      "confirmedRootCause"
    ]);
    expect(store.getFacts()).toEqual({});
  });

  it("refuses unknown fields, over-long text and non-text values", () => {
    const { store } = setup();
    expect(() => setFacts(store, { rootCause: "x" }, NOW)).toThrow();
    expect(() =>
      setFacts(
        store,
        { customerImpact: "x".repeat(FIELD_LIMITS.fact + 1) },
        NOW
      )
    ).toThrow();
    expect(() => setFacts(store, { customerImpact: 42 }, NOW)).toThrow();
    expect(() => setFacts(store, "impact", NOW)).toThrow();
    expect(store.getFacts()).toEqual({});
  });

  it("refuses when there is no incident", () => {
    const store = new SqlIncidentStore(memorySql());
    expect(() => setFacts(store, { customerImpact: "x" }, NOW)).toThrow(
      "no_incident"
    );
  });

  it("persists across store instances on the same storage", () => {
    const { sql, store } = setup();
    setFacts(store, { affectedServices: "checkout API" }, NOW + 1);
    expect(new SqlIncidentStore(sql).getFacts().affectedServices?.text).toBe(
      "checkout API"
    );
  });

  it("is deleted with the rest of the incident", () => {
    const { store } = setup();
    setFacts(store, { resolutionDetails: "Certificate renewed." }, NOW + 1);
    store.wipe();
    expect(store.getFacts()).toEqual({});
  });

  it("reaches the model's incident record shortened, only when entered", () => {
    const { store } = setup();
    const before = incidentSnapshot(store) as {
      incident: Record<string, unknown>;
    };
    expect(before.incident).not.toHaveProperty("userEnteredFacts");
    setFacts(
      store,
      {
        customerImpact: "a".repeat(FIELD_LIMITS.fact),
        mitigationActions: "Rolled back."
      },
      NOW + 1
    );
    const after = incidentSnapshot(store) as {
      incident: { userEnteredFacts: Record<string, string> };
    };
    expect(after.incident.userEnteredFacts.mitigationActions).toBe(
      "Rolled back."
    );
    expect(after.incident.userEnteredFacts.customerImpact).toHaveLength(
      MAX_FACT_CONTEXT_CHARS
    );
  });
});

describe("status and severity set by the user", () => {
  it("changes the status in any direction, resolved and reopened included", () => {
    const { store } = setup();
    expect(setStatusByUser(store, "resolved", NOW + 1).status).toBe("resolved");
    expect(setStatusByUser(store, "investigating", NOW + 2).status).toBe(
      "investigating"
    );
    expect(store.recentTimeline(10).at(-1)).toMatchObject({
      author: "user",
      kind: "status",
      text: "Status changed from resolved to investigating by the user."
    });
  });

  it("clears a pending proposal from the agent: the user decided", () => {
    const { store } = setup();
    store.update({ ...store.get()!, pendingResolution: "Errors stopped." });
    const kept = setStatusByUser(store, "investigating", NOW + 1);
    expect(kept.pendingResolution).toBeNull();
    expect(kept.status).toBe("investigating");
  });

  it("refuses an unchanged or unknown status", () => {
    const { store } = setup();
    expect(() => setStatusByUser(store, "investigating", NOW)).toThrow(
      "unchanged"
    );
    expect(() => setStatusByUser(store, "closed", NOW)).toThrow();
  });

  it("changes and stores the severity", () => {
    const { sql, store } = setup();
    setSeverityByUser(store, "SEV1", NOW + 1);
    expect(new SqlIncidentStore(sql).get()?.severity).toBe("SEV1");
    expect(store.recentTimeline(10).at(-1)).toMatchObject({
      kind: "severity",
      text: "Severity changed from SEV3 to SEV1 by the user."
    });
    expect(() => setSeverityByUser(store, "SEV1", NOW + 2)).toThrow(
      "unchanged"
    );
    expect(() => setSeverityByUser(store, "SEV0", NOW + 2)).toThrow();
  });
});

describe("the model can't reach user-only state", () => {
  it("has no tool for facts, severity or a direct status change", () => {
    const { store } = setup();
    const names = Object.keys(
      incidentTools(toolHandlers(store, () => NOW, turnOf(["hi"])))
    );
    expect(names.sort()).toEqual(["recordFinding", "updateIncidentStatus"]);
  });
});

describe("facts form helpers", () => {
  it("covers every fact field with the server's labels", () => {
    expect(FACT_FORM.map((f) => f.field)).toEqual([...FACT_FIELDS]);
    for (const { field, label } of FACT_FORM)
      expect(label).toBe(FACT_LABELS[field]);
  });

  it("sends only changed fields, and an empty string to clear one", () => {
    const stored = factsDraft({ customerImpact: { text: "Some users." } });
    const draft = {
      ...stored,
      customerImpact: "",
      mitigationActions: " Rolled back "
    };
    expect(changedFacts(draft, stored)).toEqual({
      ok: true,
      input: { customerImpact: "", mitigationActions: "Rolled back" }
    });
    expect(changedFacts(stored, stored)).toEqual({ ok: true, input: {} });
  });

  it("refuses text over the limit before sending", () => {
    const stored = factsDraft(undefined);
    const result = changedFacts(
      { ...stored, resolutionDetails: "x".repeat(FIELD_LIMITS.fact + 1) },
      stored
    );
    expect(result.ok).toBe(false);
  });
});
