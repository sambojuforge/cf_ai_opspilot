/**
 * Generating and storing incident reports (Phase 4, ADR-020). Server side
 * only: reads the incident's own store, builds the report with code (no
 * model call, no Neurons) and keeps it as the next version.
 */
import type { IncidentStore } from "./incidents";
import { DOCUMENT_LIMITS } from "./limits";
import { buildIncidentReport, type IncidentReport } from "./report";

/** Most rows read from the store; the report keeps the newest of these. */
const READ_LIMIT = 1_000;

/**
 * Builds and stores a new report version. Refuses with "not_found" when
 * there is no incident and "too_soon" within DOCUMENT_LIMITS.minSecondsBetween
 * of the last one. `now` is in Unix seconds.
 */
export function generateReport(
  store: IncidentStore,
  now: number
): IncidentReport {
  const incident = store.get();
  if (!incident) throw new Error("not_found");
  const last = store.latestDocument("report");
  if (last && now - last.createdAt < DOCUMENT_LIMITS.minSecondsBetween)
    throw new Error("too_soon");
  const report = buildIncidentReport({
    incident,
    facts: store.getFacts(),
    timeline: store.recentTimeline(READ_LIMIT),
    findings: store.recentFindings(READ_LIMIT),
    evidence: store.recentEvidence(READ_LIMIT),
    now: now * 1000,
    version: (last?.version ?? 0) + 1
  });
  const version = store.addDocument("report", JSON.stringify(report), now);
  store.addTimeline({
    at: now,
    author: "user",
    kind: "report",
    text: `Incident report generated (version ${version}).`
  });
  return { ...report, version };
}

/** The newest stored report, or null. */
export function latestReport(store: IncidentStore): IncidentReport | null {
  const stored = store.latestDocument("report");
  return stored ? (JSON.parse(stored.content) as IncidentReport) : null;
}
