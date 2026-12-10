/**
 * Phase 4, commit 2: reports built by code, stored versions, and export.
 * No model is involved; these run without any AI binding.
 */
import { describe, expect, it } from "vitest";
import {
  createIncident,
  type EvidenceInput,
  type Finding,
  newIncidentId,
  setFacts,
  setStatusByUser
} from "../src/incidents";
import { SqlIncidentStore } from "../src/incident-store";
import { generateReport, latestReport } from "../src/incident-report";
import { DOCUMENT_LIMITS } from "../src/limits";
import {
  buildIncidentReport,
  MAX_REPORT_CHARS,
  REPORT_LIMITS
} from "../src/report";
import {
  escapeLine,
  escapeText,
  reportFileName,
  reportToJson,
  reportToMarkdown
} from "../src/report-markdown";
import { memorySql } from "./support/sqlite";

const NOW = 1_800_000_000;

const EVIDENCE: EvidenceInput = {
  at: NOW + 10,
  tool: "http",
  target: "HEAD https://unavailable.opspilot-demo.test/",
  status: "succeeded",
  cached: false,
  synthetic: true,
  origin: "local_dev",
  measuredAt: (NOW + 10) * 1000,
  durationMs: 6,
  result: JSON.stringify({
    outcome: "responded",
    finalStatus: 503,
    hops: [{}]
  }),
  error: null,
  messageId: "m1"
};

function finding(
  category: Finding["category"],
  summary: string,
  at = NOW + 20
): Finding {
  return {
    at,
    summary,
    evidence: "",
    confidence: "medium",
    category,
    source: null,
    evidenceIds: ["EV-1"]
  };
}

function setup() {
  const store = new SqlIncidentStore(memorySql());
  const id = newIncidentId();
  createIncident(
    store,
    id,
    {
      title: "Demo app errors",
      severity: "SEV2",
      target: "unavailable.opspilot-demo.test",
      description: "Users see errors on the demo app."
    },
    NOW
  );
  return { store, id };
}

function inputOf(store: SqlIncidentStore) {
  const incident = store.get();
  if (!incident) throw new Error("no incident");
  return {
    incident,
    facts: store.getFacts(),
    timeline: store.recentTimeline(1000),
    findings: store.recentFindings(1000),
    evidence: store.recentEvidence(1000),
    now: (NOW + 100) * 1000,
    version: 1
  };
}

describe("report builder", () => {
  it("reports unknown facts as unknown and never invents them", () => {
    const { store } = setup();
    const report = buildIncidentReport(inputOf(store));
    expect(report.generatedBy).toBe("code");
    expect(report.customerImpact).toEqual({
      text: "Unknown: not entered.",
      source: "unknown",
      updatedAt: null
    });
    expect(report.confirmedRootCause.text).toMatch(/^Not confirmed/);
    expect(report.mitigationActions.source).toBe("unknown");
    expect(report.resolution.details.text).toBe("Not resolved.");
    expect(report.affectedServices.source).toBe("record");
    expect(report.outstandingQuestions).toContain(
      "What was the customer impact, and for how long?"
    );
    expect(report.outstandingQuestions).toContain(
      "The incident is not resolved: what is the next step?"
    );
    expect(report.preventiveRecommendations).toEqual([]);
  });

  it("uses the user's facts as written, with when they were entered", () => {
    const { store } = setup();
    setFacts(
      store,
      {
        customerImpact: "Synthetic: 40% of demo requests failed.",
        confirmedRootCause: "Synthetic: bad deploy."
      },
      NOW + 50
    );
    setStatusByUser(store, "resolved", NOW + 60);
    const report = buildIncidentReport(inputOf(store));
    expect(report.customerImpact).toEqual({
      text: "Synthetic: 40% of demo requests failed.",
      source: "user",
      updatedAt: new Date((NOW + 50) * 1000).toISOString()
    });
    expect(report.confirmedRootCause.text).toBe("Synthetic: bad deploy.");
    expect(report.resolution.details.text).toBe(
      "Resolved, with no details entered."
    );
    expect(report.outstandingQuestions).not.toContain(
      "What is the confirmed root cause?"
    );
    expect(report.incident.statusLabel).toBe("Resolved");
  });

  it("sorts findings by category and labels evidence", () => {
    const { store } = setup();
    store.addEvidence(EVIDENCE);
    store.addFinding(finding("observation", "Demo app returned 503."));
    store.addFinding(finding("hypothesis", "Origin may be overloaded."));
    store.addFinding(finding("ruled_out", "DNS resolves correctly."));
    const report = buildIncidentReport(inputOf(store));
    expect(report.observations.map((f) => f.summary)).toEqual([
      "Demo app returned 503."
    ]);
    expect(report.suspectedCauses).toHaveLength(1);
    expect(report.ruledOut).toHaveLength(1);
    expect(report.evidence[0]).toMatchObject({
      id: "EV-1",
      tool: "HTTP",
      kind: "Synthetic",
      origin: "local development"
    });
    expect(report.limitations.join(" ")).toMatch(/synthetic demo data/);
    expect(report.limitations.join(" ")).toMatch(/developer's machine/);
    expect(report.outstandingQuestions).toContain(
      "Which of the possible causes listed above, if any, did the team confirm?"
    );
  });

  it("keeps the newest rows within the list limits and counts the rest", () => {
    const { store } = setup();
    const input = inputOf(store);
    const many = Array.from({ length: REPORT_LIMITS.findings + 7 }, (_, i) =>
      finding("observation", `Observation ${i}`, NOW + i)
    );
    const report = buildIncidentReport({ ...input, findings: many });
    expect(report.observations).toHaveLength(REPORT_LIMITS.findings);
    expect(report.observations.at(-1)?.summary).toBe(
      `Observation ${REPORT_LIMITS.findings + 6}`
    );
    expect(report.omitted.findings).toBe(7);
  });

  it("stays under the size cap by dropping the oldest rows", () => {
    const { store } = setup();
    const input = inputOf(store);
    const long = "x".repeat(1_500);
    const timeline = Array.from({ length: 100 }, (_, i) => ({
      at: NOW + i,
      author: "user" as const,
      kind: "facts" as const,
      text: `${i} ${long}`
    }));
    const report = buildIncidentReport({ ...input, timeline });
    expect(JSON.stringify(report).length).toBeLessThanOrEqual(MAX_REPORT_CHARS);
    expect(report.omitted.timeline).toBeGreaterThan(0);
    expect(report.timeline.at(-1)?.text.startsWith("99 ")).toBe(true);
  });
});

describe("stored reports", () => {
  it("numbers versions, keeps the newest five, and adds a timeline event", async () => {
    const { store } = setup();
    let now = NOW;
    for (let i = 1; i <= 7; i++) {
      now += DOCUMENT_LIMITS.minSecondsBetween;
      expect((await generateReport(store, now)).version).toBe(i);
    }
    expect(store.documentVersions("report")).toEqual([7, 6, 5, 4, 3]);
    expect(latestReport(store)?.version).toBe(7);
    expect(store.recentTimeline(1).at(-1)).toMatchObject({
      author: "user",
      kind: "report",
      text: "Incident report generated (version 7, built by code only)."
    });
  });

  it("refuses a second report within the minimum interval", async () => {
    const { store } = setup();
    await generateReport(store, NOW + 100);
    await expect(
      generateReport(store, NOW + 100 + DOCUMENT_LIMITS.minSecondsBetween - 1)
    ).rejects.toThrow("too_soon");
  });

  it("refuses oversized documents and deletes reports with the incident", async () => {
    const { store } = setup();
    expect(() =>
      store.addDocument("report", "x".repeat(DOCUMENT_LIMITS.maxChars + 1), NOW)
    ).toThrow("document_too_large");
    await generateReport(store, NOW + 100);
    store.wipe();
    expect(store.latestDocument("report")).toBeNull();
  });

  it("refuses when there is no incident", async () => {
    const store = new SqlIncidentStore(memorySql());
    await expect(generateReport(store, NOW)).rejects.toThrow("not_found");
  });
});

describe("export", () => {
  it("escapes Markdown in untrusted text", () => {
    expect(escapeLine("[click](https://evil.test) <img src=x> **b**")).toBe(
      "\\[click\\](https://evil.test) \\<img src=x\\> \\*\\*b\\*\\*"
    );
    expect(escapeLine("# heading")).toBe("\\# heading");
    expect(escapeLine("1. item")).toBe("1\\. item");
    expect(escapeLine("    code")).toBe("code");
    expect(escapeLine("- item")).toBe("\\- item");
    expect(escapeLine("a | b & c")).toBe("a \\| b \\& c");
    expect(escapeLine("inc-1 opspilot-demo.test (2026-12-10)")).toBe(
      "inc-1 opspilot-demo.test (2026-12-10)"
    );
    expect(escapeText("line one\n\n- line two")).toBe(
      "line one\\\n\\- line two"
    );
  });

  it("renders every section, with no raw Markdown from incident text", async () => {
    const { store, id } = setup();
    setFacts(store, { customerImpact: "![x](https://evil.test/a.png)" }, NOW);
    store.addEvidence(EVIDENCE);
    store.addFinding(finding("hypothesis", "Maybe [this](https://evil.test)."));
    const report = await generateReport(store, NOW + 100);
    const md = reportToMarkdown(report);
    for (const heading of [
      "Summary",
      "Customer impact",
      "Timeline",
      "Diagnostic evidence",
      "Possible causes (not confirmed)",
      "Confirmed root cause",
      "Resolution",
      "Outstanding questions",
      "Limitations"
    ])
      expect(md).toContain(`\n## ${heading}\n`);
    expect(md).not.toMatch(/(?<!\\)\[this\]\(/);
    expect(md).not.toMatch(/(?<!\\)!\[x\]/);
    expect(JSON.parse(reportToJson(report))).toEqual(report);
    expect(reportFileName(report, "md")).toBe(`opspilot-report-${id}-v1.md`);
    expect(
      reportFileName(
        { ...report, incident: { ...report.incident, id: "../x" } },
        "json"
      )
    ).toBe("opspilot-report-incident-v1.json");
  });
});
