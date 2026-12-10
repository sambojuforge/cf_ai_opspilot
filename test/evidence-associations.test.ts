/**
 * Regression tests for prompt entry 16: identical lookups in one turn are
 * deduplicated, reused results keep their original measurement, and
 * evidence is associated by the app, never only by what the model writes.
 * All network access is faked; nothing here sends a request.
 */
import { describe, expect, it } from "vitest";
import { TurnBudget } from "../src/diagnostics/budget";
import {
  globalRules,
  SESSION_RULES,
  SqlDiagnosticCounters
} from "../src/diagnostics/counters";
import type { DnsTransport } from "../src/diagnostics/dns";
import {
  type DiagnosticDeps,
  diagnosticHandlers
} from "../src/diagnostics/tools";
import { answerDemoQuery } from "../demo-targets/src/zone";
import {
  createIncident,
  type EvidenceInput,
  newIncidentId,
  toolHandlers
} from "../src/incidents";
import { SqlIncidentStore } from "../src/incident-store";
import { DIAGNOSTIC_LIMITS, MAX_TOOL_CALLS_PER_INCIDENT } from "../src/limits";
import { sanitizeReply, UNKNOWN_EVIDENCE_TEXT } from "../src/reply-guard";
import { GUARDED_TOOL_NAMES } from "../src/incident-turn";
import {
  evidenceKind,
  evidenceSummary,
  measuredLabel,
  messageEvidenceIds
} from "../src/incident-view";
import { demoHttp, portfolioHttp } from "./support/http";
import { memorySql } from "./support/sqlite";
import { turnOf } from "./support/turn";

const NOW = 1_800_000_000;

function counting(synthetic: boolean) {
  const calls: string[] = [];
  const transport: DnsTransport = {
    resolver: synthetic ? "demo" : "public",
    synthetic,
    send: async (name, type) => {
      calls.push(`${name} ${type}`);
      await new Promise((resolve) => setTimeout(resolve, 2));
      return Response.json(
        synthetic
          ? answerDemoQuery(name, type)
          : {
              Status: 0,
              AD: true,
              Answer: [
                { name: `${name}.`, type: 1, TTL: 60, data: "192.0.2.7" }
              ]
            }
      );
    }
  };
  return { transport, calls };
}

function sharedGlobal() {
  const counters = new SqlDiagnosticCounters(memorySql());
  return {
    cached: async (key: string, now: number) =>
      counters.cached(key, now, DIAGNOSTIC_LIMITS.portfolioCacheSeconds),
    admit: async (portfolioHttp: boolean, now: number) =>
      counters.admit(globalRules(portfolioHttp), now),
    store: async (key: string, value: string, now: number) =>
      counters.store(key, value, now, DIAGNOSTIC_LIMITS.portfolioCacheSeconds)
  };
}

function setup(overrides: Partial<DiagnosticDeps> = {}) {
  const store = new SqlIncidentStore(memorySql());
  createIncident(
    store,
    newIncidentId(),
    {
      title: "Portfolio slow",
      severity: "SEV3",
      target: "samboju.com",
      description: "Synthetic test incident."
    },
    NOW
  );
  const portfolio = counting(false);
  const demo = counting(true);
  const sessionCounters = new SqlDiagnosticCounters(memorySql());
  let now = NOW;
  const deps: DiagnosticDeps = {
    store,
    clock: () => now,
    nowMs: () => now * 1000,
    budget: new TurnBudget(),
    global: sharedGlobal(),
    session: { admit: async (t) => sessionCounters.admit(SESSION_RULES, t) },
    dns: { portfolio: portfolio.transport, demo: demo.transport },
    http: { portfolio: portfolioHttp().transport, demo: demoHttp().transport },
    origin: "local_dev",
    messageId: "m1",
    ...overrides
  };
  return {
    store,
    deps,
    portfolio,
    demo,
    tools: diagnosticHandlers(deps),
    advance: (seconds: number) => {
      now += seconds;
    },
    nextTurn: (messageId: string) => {
      deps.budget = new TurnBudget();
      deps.messageId = messageId;
    }
  };
}

const MISSING = { hostname: "missing.opspilot-demo.test", type: "A" as const };

describe("same-turn deduplication of DNS lookups", () => {
  it("reuses the first result and evidence id for a repeated lookup", async () => {
    const { tools, store, demo } = setup();
    const first = await tools.lookupDns(MISSING);
    const timelineBefore = store.recentTimeline(50).length;
    const second = await tools.lookupDns(MISSING);

    expect(first).toMatchObject({ evidenceId: "EV-1", synthetic: true });
    expect(second).toMatchObject({
      evidenceId: "EV-1",
      reusedInTurn: true,
      measuredAt: (first as { measuredAt: string }).measuredAt
    });
    expect(demo.calls).toEqual(["missing.opspilot-demo.test A"]);
    expect(store.recentEvidence(10)).toHaveLength(1);
    expect(store.recentTimeline(50)).toHaveLength(timelineBefore);
  });

  it("sends one request when the model asks for the same lookup in parallel", async () => {
    const { tools, store, demo } = setup();
    const results = await Promise.all([
      tools.lookupDns(MISSING),
      tools.lookupDns(MISSING),
      tools.lookupDns(MISSING)
    ]);
    expect(results.map((r) => r.evidenceId)).toEqual(["EV-1", "EV-1", "EV-1"]);
    expect(results.filter((r) => r.reusedInTurn === true)).toHaveLength(2);
    expect(demo.calls).toHaveLength(1);
    expect(store.recentEvidence(10)).toHaveLength(1);
  });

  it("treats spellings of the same name as one lookup, but not other record types", async () => {
    const { tools, store, portfolio } = setup();
    await tools.lookupDns({ hostname: "samboju.com", type: "A" });
    const again = await tools.lookupDns({
      hostname: "SamBoju.COM.",
      type: "A"
    });
    const other = await tools.lookupDns({
      hostname: "samboju.com",
      type: "MX"
    });
    expect(again).toMatchObject({ evidenceId: "EV-1", reusedInTurn: true });
    expect(other).toMatchObject({ evidenceId: "EV-2" });
    expect(other.reusedInTurn).toBeUndefined();
    expect(portfolio.calls).toEqual(["samboju.com A", "samboju.com MX"]);
    expect(store.recentEvidence(10)).toHaveLength(2);
  });

  it("does not use up the turn's lookup limit or the incident's tool calls on repeats", async () => {
    const { tools, store } = setup();
    for (let i = 0; i < 5; i += 1) await tools.lookupDns(MISSING);
    const b = await tools.lookupDns({
      hostname: "app.opspilot-demo.test",
      type: "A"
    });
    const c = await tools.lookupDns({
      hostname: "healthy.opspilot-demo.test",
      type: "A"
    });
    expect(b).toMatchObject({ status: "succeeded" });
    expect(c).toMatchObject({ status: "succeeded" });
    expect(store.get()?.toolCalls).toBe(3);
    expect(MAX_TOOL_CALLS_PER_INCIDENT).toBeGreaterThan(3);
  });

  it("reuses a refusal instead of storing it again", async () => {
    const { tools, store } = setup();
    const a = await tools.lookupDns({ hostname: "example.com", type: "A" });
    const b = await tools.lookupDns({ hostname: "example.com", type: "A" });
    expect(a).toMatchObject({ evidenceId: "EV-1", status: "rejected" });
    expect(b).toMatchObject({ evidenceId: "EV-1", reusedInTurn: true });
    expect(store.recentEvidence(10)).toHaveLength(1);
  });

  it("measures again in the next turn, with a new evidence id", async () => {
    const { tools, demo, nextTurn } = setup();
    await tools.lookupDns(MISSING);
    nextTurn("m2");
    const next = await tools.lookupDns(MISSING);
    expect(next).toMatchObject({ evidenceId: "EV-2" });
    expect(next.reusedInTurn).toBeUndefined();
    expect(demo.calls).toHaveLength(2);
  });
});

describe("reused results keep their original measurement", () => {
  it("keeps the measurement time when the repeat comes later in the turn", async () => {
    const { tools, advance } = setup();
    const first = await tools.lookupDns(MISSING);
    advance(30);
    const second = await tools.lookupDns(MISSING);
    expect(second.measuredAt).toBe(first.measuredAt);
    expect(second.measuredAt).toBe(new Date(NOW * 1000).toISOString());
  });

  it("keeps live, cached and synthetic labels as they were", async () => {
    const global = sharedGlobal();
    const live = setup({ global });
    const l1 = await live.tools.lookupDns({
      hostname: "samboju.com",
      type: "A"
    });
    const l2 = await live.tools.lookupDns({
      hostname: "samboju.com",
      type: "A"
    });
    expect(l1).toMatchObject({ cached: false, synthetic: false });
    expect(l2).toMatchObject({ cached: false, synthetic: false });

    // Another session, two minutes later: served from the shared cache.
    const other = setup({ global });
    other.advance(120);
    const c1 = await other.tools.lookupDns({
      hostname: "samboju.com",
      type: "A"
    });
    const c2 = await other.tools.lookupDns({
      hostname: "samboju.com",
      type: "A"
    });
    expect(c1).toMatchObject({
      cached: true,
      measuredAt: new Date(NOW * 1000).toISOString()
    });
    expect(c2).toMatchObject({
      cached: true,
      reusedInTurn: true,
      measuredAt: new Date(NOW * 1000).toISOString()
    });
    expect(other.portfolio.calls).toEqual([]);

    const demo = setup();
    await demo.tools.lookupDns(MISSING);
    expect(await demo.tools.lookupDns(MISSING)).toMatchObject({
      synthetic: true,
      cached: false
    });
  });
});

describe("evidence associations made by the app", () => {
  it("stores the id of the user message that the turn answers", async () => {
    const { tools, store, nextTurn } = setup();
    await tools.lookupDns(MISSING);
    nextTurn("m3");
    await tools.lookupDns({ hostname: "example.com", type: "A" });
    expect(store.recentEvidence(10).map((e) => [e.id, e.messageId])).toEqual([
      ["EV-1", "m1"],
      ["EV-2", "m3"]
    ]);
  });

  it("links timeline entries to their evidence", async () => {
    const { tools, store } = setup();
    await tools.lookupDns(MISSING);
    const completed = store
      .recentTimeline(50)
      .find((e) => e.kind === "diagnostic_completed");
    expect(completed?.evidenceId).toBe("EV-1");
  });

  it("reads each message's evidence from its tool results, not its text", () => {
    const parts = [
      { type: "text", text: "See EV-9, which never existed." },
      {
        type: "tool-lookupDns",
        state: "output-available",
        output: { evidenceId: "EV-1" }
      },
      {
        type: "tool-lookupDns",
        state: "output-available",
        output: { evidenceId: "EV-1", reusedInTurn: true }
      },
      { type: "tool-lookupDns", state: "input-available" },
      {
        type: "tool-recordFinding",
        state: "output-available",
        output: { recorded: true, evidenceIds: ["EV-2", "EV-1"] }
      },
      {
        type: "tool-lookupDns",
        state: "output-available",
        output: { evidenceId: "EV-1; DROP TABLE" }
      }
    ];
    expect(messageEvidenceIds(parts)).toEqual(["EV-1", "EV-2"]);
  });
});

const STORED: EvidenceInput = {
  at: NOW,
  tool: "dns",
  target: "samboju.com A",
  status: "succeeded",
  cached: false,
  synthetic: false,
  origin: "local_dev",
  measuredAt: NOW * 1000,
  durationMs: 9,
  result: JSON.stringify({
    rcode: "NOERROR",
    records: [{ data: "192.0.2.7" }]
  }),
  error: null,
  messageId: "m1"
};

function findingSetup() {
  const store = new SqlIncidentStore(memorySql());
  createIncident(
    store,
    newIncidentId(),
    {
      title: "Portfolio slow",
      severity: "SEV3",
      target: "samboju.com",
      description: "Synthetic test incident."
    },
    NOW
  );
  const tools = toolHandlers(
    store,
    () => NOW + 5,
    turnOf(["Is samboju.com resolving right now?"])
  );
  return { store, tools };
}

describe("findings that cite diagnostic evidence", () => {
  it("records a finding backed only by an existing evidence id", () => {
    const { store, tools } = findingSetup();
    store.addEvidence(STORED);
    expect(
      tools.recordFinding({
        summary: "samboju.com resolves to one address",
        evidence: "",
        evidenceIds: ["EV-1"],
        confidence: "medium"
      })
    ).toEqual({
      recorded: true,
      category: "observation",
      evidenceIds: ["EV-1"]
    });
    expect(store.recentFindings(10)[0]).toMatchObject({
      evidenceIds: ["EV-1"],
      source: null
    });
    const entry = store.recentTimeline(50).find((e) => e.kind === "finding");
    expect(entry).toMatchObject({ evidenceId: "EV-1" });
    expect(entry?.text).toContain("[EV-1]");
  });

  it("refuses a finding with no evidence at all", () => {
    const { store, tools } = findingSetup();
    expect(
      tools.recordFinding({ summary: "DNS is broken", confidence: "low" })
    ).toMatchObject({ error: "evidence_missing" });
    expect(store.recentFindings(10)).toHaveLength(0);
  });

  it("refuses fabricated, malformed and other incidents' evidence ids", () => {
    const { store, tools } = findingSetup();
    store.addEvidence(STORED);
    // Evidence in another incident's store does not exist in this one.
    const other = new SqlIncidentStore(memorySql());
    other.addEvidence(STORED);
    other.addEvidence(STORED);
    for (const ids of [["EV-2"], ["EV-0"], ["ev-1"], ["EV-1", "EV-99"]]) {
      expect(
        tools.recordFinding({
          summary: "samboju.com resolves",
          evidenceIds: ids,
          confidence: "high"
        })
      ).toMatchObject({ error: "unknown_evidence" });
    }
    expect(store.recentFindings(10)).toHaveLength(0);
  });

  it("refuses evidence from a check that was refused and never ran", () => {
    const { store, tools } = findingSetup();
    store.addEvidence({
      ...STORED,
      target: "example.com",
      status: "rejected",
      result: null,
      error: "not_allowed"
    });
    expect(
      tools.recordFinding({
        summary: "example.com is down",
        evidenceIds: ["EV-1"],
        confidence: "high"
      })
    ).toMatchObject({ error: "evidence_not_usable", refused: ["EV-1"] });
  });

  it("refuses the same finding with the same evidence twice", () => {
    const s = findingSetup();
    s.store.addEvidence(STORED);
    const finding = {
      summary: "samboju.com resolves",
      evidenceIds: ["EV-1"],
      confidence: "medium" as const
    };
    expect(s.tools.recordFinding(finding)).toMatchObject({ recorded: true });
    expect(s.tools.recordFinding(finding)).toMatchObject({
      error: "duplicate_finding"
    });
  });
});

describe("evidence ids in the model's reply text", () => {
  const known = new Set(["EV-1", "EV-2"]);
  const isKnown = (id: string) => known.has(id);

  it("keeps ids the incident holds", () => {
    const reply = "The lookup (EV-1) returned NXDOMAIN.";
    expect(sanitizeReply(reply, GUARDED_TOOL_NAMES, isKnown)).toEqual({
      text: reply,
      removed: []
    });
  });

  it("replaces ids the incident does not hold", () => {
    const result = sanitizeReply(
      "EV-1 shows NXDOMAIN and EV-7 shows a timeout.",
      GUARDED_TOOL_NAMES,
      isKnown
    );
    expect(result.text).toBe(
      `EV-1 shows NXDOMAIN and ${UNKNOWN_EVIDENCE_TEXT} shows a timeout.`
    );
    expect(result.removed).toEqual([
      { kind: "unknown_evidence", tool: null, text: "EV-7" }
    ]);
  });

  it("leaves text unchanged when no check is supplied", () => {
    expect(sanitizeReply("EV-7", GUARDED_TOOL_NAMES).text).toBe("EV-7");
  });
});

describe("evidence panel helpers", () => {
  it("labels each kind of evidence", () => {
    const base = { ...STORED, id: "EV-1" };
    expect(evidenceKind(base)).toBe("Live");
    expect(evidenceKind({ ...base, cached: true })).toBe("Cached");
    expect(evidenceKind({ ...base, synthetic: true })).toBe("Synthetic");
    expect(evidenceKind({ ...base, status: "rejected" })).toBe("Rejected");
    expect(evidenceKind({ ...base, status: "failed" })).toBe("Failed");
    expect(evidenceKind({ ...base, status: "timed_out" })).toBe("Timed out");
  });

  it("summarizes results and measurement times", () => {
    const base = { ...STORED, id: "EV-1" };
    expect(evidenceSummary(base)).toBe("NOERROR, 1 record: 192.0.2.7");
    expect(
      evidenceSummary({ ...base, status: "rejected", error: "not_allowed" })
    ).toBe("Not run: not allowed.");
    expect(evidenceSummary({ ...base, result: "not json" })).toBe(
      "answered, 0 records"
    );
    expect(measuredLabel(NOW * 1000)).toBe("2027-01-15 08:00:00 UTC");
    expect(measuredLabel(null)).toBe("not measured");
  });
});

describe("HTTP evidence in the panel", () => {
  const http = {
    ...STORED,
    id: "EV-3",
    tool: "http" as const,
    target: "HEAD https://samboju.com/"
  };
  it("summarizes status, redirects and unfollowed redirects", () => {
    expect(
      evidenceSummary({
        ...http,
        result: JSON.stringify({
          outcome: "responded",
          finalStatus: 200,
          hops: [{}, {}]
        })
      })
    ).toBe("HTTP 200 after 1 redirect");
    expect(
      evidenceSummary({
        ...http,
        result: JSON.stringify({
          outcome: "redirect_not_followed",
          finalStatus: 302,
          hops: [{}],
          redirectNotFollowed: "https://example.com/"
        })
      })
    ).toBe("HTTP 302; redirect not followed to https://example.com/");
    expect(
      evidenceSummary({
        ...http,
        status: "failed",
        result: null,
        error: "address_refused"
      })
    ).toBe("Failed: address refused");
  });
});
