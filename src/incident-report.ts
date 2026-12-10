/**
 * Generating and storing incident reports and runbooks (Phase 4, ADR-020,
 * ADR-022). Server side only: reads the incident's own store, builds the
 * document with code, optionally merges an AI draft that passed the
 * document guard, and keeps the result as the next version.
 *
 * The AI draft is optional at every step. When AI is paused, the session's
 * daily draft limit is reached, a Neuron budget refuses, or the model
 * returns nothing usable, the document is still stored, built by code only,
 * with a note saying why.
 */
import { documentGuard, hostnamesIn, type Removal } from "./document-guard";
import { evidenceSummary } from "./incident-view";
import type { DocumentKind, IncidentStore } from "./incidents";
import { DOCUMENT_LIMITS } from "./limits";
import type {
  DraftInput,
  DraftKind,
  DraftResult,
  ReportDraft,
  RunbookDraft
} from "./narrative";
import {
  buildIncidentReport,
  type IncidentReport,
  type NarrativeInfo
} from "./report";
import { applyRunbookDraft, buildRunbook, type Runbook } from "./runbook";

/** Most rows read from the store; documents keep the newest of these. */
const READ_LIMIT = 1_000;

export type DocumentOf<K extends DocumentKind> = K extends "report"
  ? IncidentReport
  : Runbook;

/** Supplies an AI draft, or says why there is none. Injected for tests. */
export interface Drafter {
  /**
   * Whether AI drafting may run now: the kill switch and the session's daily
   * draft limit. Counted only when it returns ok.
   */
  admit(): Promise<{ ok: true } | { ok: false; note: string }>;
  draft<K extends DraftKind>(
    kind: K,
    input: DraftInput
  ): Promise<DraftResult<K>>;
}

export const DRAFT_NOTES = {
  paused:
    "AI drafting is paused by the operator. This version is built by code only.",
  limit: `This session has used its ${DOCUMENT_LIMITS.aiDraftsPerSessionPerDay} AI drafts for today (they reset at 00:00 UTC). This version is built by code only.`
} as const;

const REPORT_LIST = { maxItems: 5, maxChars: 300 };

/** What the guard checks drafts against, from the incident's own data. */
export function guardContext(input: DraftInput) {
  return {
    evidenceIds: new Set(input.evidence.map((e) => e.id)),
    confirmedRootCause: Boolean(input.facts.confirmedRootCause),
    networkText: input.evidence.flatMap((e) =>
      e.result ? [evidenceSummary(e), e.result] : []
    ),
    hosts: new Set(
      [input.incident.target, ...input.evidence.map((e) => e.target)].flatMap(
        hostnamesIn
      )
    )
  };
}

/**
 * Merges an AI draft into a code-built report. Only the narrative fields
 * change; every line passes the guard or is dropped and listed. The
 * code-written questions stay first.
 */
export function applyReportDraft(
  report: IncidentReport,
  draft: ReportDraft,
  input: DraftInput
): IncidentReport {
  const guard = documentGuard(guardContext(input));
  const removed: Removal[] = [];
  const summary = guard.text("summary", draft.summary, 900, removed);
  const questions = guard.list(
    "outstandingQuestions",
    draft.outstandingQuestions,
    REPORT_LIST,
    removed
  );
  const seen = new Set(report.outstandingQuestions.map((q) => q.toLowerCase()));
  return {
    ...report,
    generatedBy: "code+ai",
    aiSummary: summary,
    outstandingQuestions: [
      ...report.outstandingQuestions,
      ...questions.filter((q) => !seen.has(q.toLowerCase()))
    ],
    preventiveRecommendations: guard.list(
      "preventiveRecommendations",
      draft.preventiveRecommendations,
      REPORT_LIST,
      removed
    ),
    followUpWork: guard.list(
      "followUpWork",
      draft.followUpWork,
      REPORT_LIST,
      removed
    ),
    narrative: { status: "included", note: null, removed }
  };
}

function unavailable(note: string): NarrativeInfo {
  return { status: "unavailable", note, removed: [] };
}

/**
 * Builds and stores a new version of a document. Refuses with "not_found"
 * when there is no incident and "too_soon" within
 * DOCUMENT_LIMITS.minSecondsBetween of the last one of the same kind.
 * `now` is in Unix seconds. Without a drafter, the document is code only.
 */
export async function generateDocument<K extends DocumentKind>(
  store: IncidentStore,
  kind: K,
  now: number,
  drafter?: Drafter
): Promise<DocumentOf<K>> {
  const incident = store.get();
  if (!incident) throw new Error("not_found");
  const last = store.latestDocument(kind);
  if (last && now - last.createdAt < DOCUMENT_LIMITS.minSecondsBetween)
    throw new Error("too_soon");

  const input: DraftInput = {
    incident,
    facts: store.getFacts(),
    findings: store.recentFindings(READ_LIMIT),
    evidence: store.recentEvidence(READ_LIMIT)
  };
  const version = (last?.version ?? 0) + 1;
  let doc: IncidentReport | Runbook =
    kind === "report"
      ? buildIncidentReport({
          ...input,
          timeline: store.recentTimeline(READ_LIMIT),
          now: now * 1000,
          version
        })
      : buildRunbook({ ...input, now: now * 1000, version });

  let note = "Built by code only.";
  if (drafter) {
    const admitted = await drafter.admit();
    if (!admitted.ok) note = admitted.note;
    else if (kind === "report") {
      const result = await drafter.draft("report", input);
      if (result.ok)
        doc = applyReportDraft(doc as IncidentReport, result.draft, input);
      else note = unavailableNote(result.message);
    } else {
      const result = await drafter.draft("runbook", input);
      if (result.ok)
        doc = applyRunbookDraft(
          doc as Runbook,
          result.draft as RunbookDraft,
          documentGuard(guardContext(input))
        );
      else note = unavailableNote(result.message);
    }
  }
  if (doc.narrative?.status !== "included")
    doc = { ...doc, narrative: unavailable(note) };

  const stored = store.addDocument(kind, JSON.stringify(doc), now);
  const name = kind === "report" ? "Incident report" : "Runbook";
  store.addTimeline({
    at: now,
    author: "user",
    kind,
    text: `${name} generated (version ${stored}, ${doc.generatedBy === "code+ai" ? "with an AI-assisted draft" : "built by code only"}).`
  });
  return { ...doc, version: stored } as DocumentOf<K>;
}

const unavailableNote = (message: string) =>
  `AI draft unavailable: ${message} This version is built by code only.`;

/** Builds and stores a report (code only without a drafter). */
export function generateReport(
  store: IncidentStore,
  now: number,
  drafter?: Drafter
): Promise<IncidentReport> {
  return generateDocument(store, "report", now, drafter);
}

/** The newest stored document of a kind, or null. */
export function latestDocument<K extends DocumentKind>(
  store: IncidentStore,
  kind: K
): DocumentOf<K> | null {
  const stored = store.latestDocument(kind);
  return stored ? (JSON.parse(stored.content) as DocumentOf<K>) : null;
}

/** The newest stored report, or null. */
export function latestReport(store: IncidentStore): IncidentReport | null {
  return latestDocument(store, "report");
}
