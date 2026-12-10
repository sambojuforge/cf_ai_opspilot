/**
 * Incident reports built by code (Phase 4, ADR-020).
 *
 * Every section comes from the stored incident: the record, the facts the
 * user entered, the timeline, the evidence and the findings. Nothing is
 * inferred. A fact the user has not entered is reported as unknown, so a
 * report never invents customer impact, duration, root cause or resolution
 * (brief 12.10). Pure functions, shared by the agent (which builds and stores
 * the report) and the browser (which renders and exports it).
 */
import type {
  Evidence,
  FactField,
  Finding,
  FindingCategory,
  Incident,
  IncidentFacts,
  Status,
  TimelineEntry
} from "./incidents";
import {
  CATEGORY_TEXT,
  evidenceKind,
  type EvidenceKindLabel,
  evidenceSummary,
  STATUS_LABELS
} from "./incident-view";

export const REPORT_SCHEMA = "opspilot.incident-report";
export const REPORT_SCHEMA_VERSION = 2;

/**
 * The AI-drafted part of a document and what the guard removed. Stored
 * with every report from schema version 2 on.
 */
export interface NarrativeInfo {
  /** included: an AI draft passed the guard; unavailable: built by code only. */
  status: "included" | "unavailable";
  /** Why there is no draft, in plain language; null when included. */
  note: string | null;
  /** Lines the document guard dropped, by field and reason. */
  removed: { field: string; reason: string }[];
}

/** Label on every AI-assisted part (brief 12.11). */
export const AI_DRAFT_LABEL =
  "AI-assisted draft, checked by code. Requires engineering review before use.";

/** Most rows of each list a report holds, newest kept; the rest are counted. */
export const REPORT_LIMITS = {
  timeline: 100,
  evidence: 50,
  findings: 50
} as const;

/** Largest stored report, in characters of JSON. */
export const MAX_REPORT_CHARS = 24_000;

/** Where a value in the report came from. */
export type ValueSource = "user" | "record" | "unknown";

export interface ReportValue {
  text: string;
  source: ValueSource;
  /** ISO time the user last changed it, for user-entered facts. */
  updatedAt: string | null;
}

export interface ReportEvidence {
  id: string;
  tool: string;
  target: string;
  kind: EvidenceKindLabel;
  result: string;
  measuredAt: string | null;
  durationMs: number | null;
  origin: string;
}

export interface ReportFinding {
  category: FindingCategory;
  categoryLabel: string;
  summary: string;
  confidence: string;
  evidenceIds: string[];
  /** The user's words the finding quotes, when it quotes any. */
  quote: string | null;
  at: string;
}

export interface ReportTimelineEntry {
  at: string;
  author: string;
  kind: string;
  text: string;
  evidenceId: string | null;
}

export interface IncidentReport {
  schema: typeof REPORT_SCHEMA;
  /** 1: built by code only (before Phase 4 commit 3); 2: with narrative. */
  schemaVersion: 1 | typeof REPORT_SCHEMA_VERSION;
  /** Assigned when stored: 1, 2, ... per incident. */
  version: number;
  generatedAt: string;
  /** "code+ai" when an AI-drafted narrative passed the document guard. */
  generatedBy: "code" | "code+ai";
  /** The AI-drafted summary; null when none was included. */
  aiSummary?: string | null;
  narrative?: NarrativeInfo;
  incident: {
    id: string;
    title: string;
    severity: string;
    status: Status;
    statusLabel: string;
    target: string;
    openedAt: string;
    lastUpdatedAt: string;
  };
  summary: string;
  customerImpact: ReportValue;
  affectedServices: ReportValue;
  symptoms: ReportValue;
  timeline: ReportTimelineEntry[];
  evidence: ReportEvidence[];
  observations: ReportFinding[];
  suspectedCauses: ReportFinding[];
  ruledOut: ReportFinding[];
  confirmedRootCause: ReportValue;
  mitigationActions: ReportValue;
  resolution: { status: Status; statusLabel: string; details: ReportValue };
  outstandingQuestions: string[];
  preventiveRecommendations: string[];
  followUpWork: string[];
  limitations: string[];
  omitted: { timeline: number; evidence: number; findings: number };
}

export interface ReportInput {
  incident: Incident;
  facts: IncidentFacts;
  timeline: TimelineEntry[];
  findings: Finding[];
  evidence: Evidence[];
  /** Unix milliseconds. */
  now: number;
  version: number;
}

const iso = (seconds: number) => new Date(seconds * 1000).toISOString();

const UNKNOWN = (text: string): ReportValue => ({
  text,
  source: "unknown",
  updatedAt: null
});

function fact(
  facts: IncidentFacts,
  field: FactField,
  unknown: string
): ReportValue {
  const value = facts[field];
  return value
    ? { text: value.text, source: "user", updatedAt: iso(value.updatedAt) }
    : UNKNOWN(unknown);
}

function findingView(f: Finding): ReportFinding {
  return {
    category: f.category,
    categoryLabel: CATEGORY_TEXT[f.category],
    summary: f.summary,
    confidence: f.confidence,
    evidenceIds: f.evidenceIds,
    quote: f.evidence === "" ? null : f.evidence,
    at: iso(f.at)
  };
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Facts the report could not state, phrased as questions to answer. */
const QUESTIONS: [FactField, string][] = [
  ["customerImpact", "What was the customer impact, and for how long?"],
  ["confirmedRootCause", "What is the confirmed root cause?"],
  ["mitigationActions", "What was done to mitigate the impact?"]
];

/**
 * The fixed limitations of every report, plus those that follow from its
 * evidence (synthetic data, local development, cached results).
 */
function limitations(input: ReportInput, kinds: Set<EvidenceKindLabel>) {
  const list = [
    "Built by code from the incident's stored record. Any AI-written text is labelled as an AI-assisted draft and was checked by code; it can still be wrong.",
    "Diagnostics show one check from one location at one time. They do not show other regions, paths or what users saw in a browser.",
    "Findings and hypotheses were recorded during the conversation; a hypothesis is a possible cause, not a confirmed one."
  ];
  if (kinds.has("Synthetic"))
    list.push(
      "Some evidence is synthetic demo data from the demo-target Worker, not a live observation."
    );
  if (kinds.has("Cached"))
    list.push(
      "Some evidence was reused from a cache; its measurement time is shown with it."
    );
  if (input.evidence.some((e) => e.origin === "local_dev"))
    list.push(
      "Some checks ran from a developer's machine during local development, not from Cloudflare's network."
    );
  return list;
}

/**
 * Builds the report. Lists keep their newest entries up to REPORT_LIMITS and
 * are trimmed further, oldest first, if the report would exceed
 * MAX_REPORT_CHARS; every dropped row is counted in `omitted`.
 */
export function buildIncidentReport(input: ReportInput): IncidentReport {
  const { incident, facts } = input;
  const newest = <T>(list: T[], max: number) => list.slice(-max);
  let timeline = newest(input.timeline, REPORT_LIMITS.timeline);
  let evidence = newest(input.evidence, REPORT_LIMITS.evidence);
  let findings = newest(input.findings, REPORT_LIMITS.findings);

  const kinds = new Set(input.evidence.map((e) => evidenceKind(e)));
  const byCategory = (c: FindingCategory) =>
    findings.filter((f) => f.category === c).map(findingView);
  const observations = input.findings.filter(
    (f) => f.category === "observation"
  ).length;
  const hypotheses = input.findings.filter(
    (f) => f.category === "hypothesis"
  ).length;

  const questions = QUESTIONS.filter(([field]) => !facts[field]).map(
    ([, q]) => q
  );
  if (hypotheses > 0 && !facts.confirmedRootCause)
    questions.push(
      "Which of the possible causes listed above, if any, did the team confirm?"
    );
  if (incident.status !== "resolved")
    questions.push("The incident is not resolved: what is the next step?");

  const build = (): IncidentReport => ({
    schema: REPORT_SCHEMA,
    schemaVersion: REPORT_SCHEMA_VERSION,
    version: input.version,
    generatedAt: new Date(input.now).toISOString(),
    generatedBy: "code",
    aiSummary: null,
    narrative: { status: "unavailable", note: null, removed: [] },
    incident: {
      id: incident.id,
      title: incident.title,
      severity: incident.severity,
      status: incident.status,
      statusLabel: STATUS_LABELS[incident.status],
      target: incident.target,
      openedAt: iso(incident.createdAt),
      lastUpdatedAt: iso(incident.updatedAt)
    },
    summary: `${incident.severity} incident, status ${STATUS_LABELS[incident.status].toLowerCase()}. ${plural(input.evidence.length, "diagnostic check")}, ${plural(observations, "observation")}, ${plural(hypotheses, "possible cause")} recorded. Opened ${iso(incident.createdAt)}, last updated ${iso(incident.updatedAt)}.`,
    customerImpact: fact(facts, "customerImpact", "Unknown: not entered."),
    affectedServices: facts.affectedServices
      ? fact(facts, "affectedServices", "")
      : {
          text: `${incident.target} (the target named when the incident was opened)`,
          source: "record",
          updatedAt: null
        },
    symptoms: {
      text: incident.description,
      source: "user",
      updatedAt: iso(incident.createdAt)
    },
    timeline: timeline.map((e) => ({
      at: iso(e.at),
      author: e.author,
      kind: e.kind,
      text: e.text,
      evidenceId: e.evidenceId ?? null
    })),
    evidence: evidence.map((e) => ({
      id: e.id,
      tool: e.tool.toUpperCase(),
      target: e.target,
      kind: evidenceKind(e),
      result: evidenceSummary(e),
      measuredAt:
        e.measuredAt === null ? null : new Date(e.measuredAt).toISOString(),
      durationMs: e.durationMs,
      origin: e.origin === "local_dev" ? "local development" : "Cloudflare"
    })),
    observations: byCategory("observation"),
    suspectedCauses: byCategory("hypothesis"),
    ruledOut: byCategory("ruled_out"),
    confirmedRootCause: fact(
      facts,
      "confirmedRootCause",
      "Not confirmed: no root cause was entered by the team."
    ),
    mitigationActions: fact(
      facts,
      "mitigationActions",
      "Unknown: not entered."
    ),
    resolution: {
      status: incident.status,
      statusLabel: STATUS_LABELS[incident.status],
      details: fact(
        facts,
        "resolutionDetails",
        incident.status === "resolved"
          ? "Resolved, with no details entered."
          : "Not resolved."
      )
    },
    outstandingQuestions: questions,
    preventiveRecommendations: [],
    followUpWork: [],
    limitations: limitations(input, kinds),
    omitted: {
      timeline: input.timeline.length - timeline.length,
      evidence: input.evidence.length - evidence.length,
      findings: input.findings.length - findings.length
    }
  });

  let report = build();
  while (JSON.stringify(report).length > MAX_REPORT_CHARS) {
    const longest = [timeline, evidence, findings].reduce((a, b) =>
      b.length > a.length ? b : a
    );
    if (longest.length === 0) break;
    if (longest === timeline) timeline = timeline.slice(1);
    else if (longest === evidence) evidence = evidence.slice(1);
    else findings = findings.slice(1);
    report = build();
  }
  return report;
}
