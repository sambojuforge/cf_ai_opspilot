/**
 * Runbooks (Phase 4 commit 3, brief 12.11, ADR-022).
 *
 * Code builds a complete runbook from the stored incident: symptoms,
 * read-only checks derived from the evidence, references and limitations.
 * When an AI draft is available and passes the document guard, its purpose,
 * steps and guidance replace the generic code text. Every runbook is
 * labelled as an AI-assisted draft that requires engineering review. Pure
 * functions, shared by the agent and the browser.
 */
import type { Evidence, Finding, Incident } from "./incidents";
import { type DocumentGuard, type Removal } from "./document-guard";
import type { RunbookDraft } from "./narrative";
import { AI_DRAFT_LABEL, type NarrativeInfo } from "./report";

export const RUNBOOK_SCHEMA = "opspilot.runbook";
export const RUNBOOK_SCHEMA_VERSION = 1;

export interface RunbookStep {
  action: string;
  /** A read-only command that passed the allowlist; never run by the app. */
  command: string | null;
  expected: string;
}

export interface Runbook {
  schema: typeof RUNBOOK_SCHEMA;
  schemaVersion: typeof RUNBOOK_SCHEMA_VERSION;
  version: number;
  generatedAt: string;
  generatedBy: "code" | "code+ai";
  label: string;
  incident: { id: string; title: string; target: string; severity: string };
  title: string;
  purpose: string;
  symptoms: string[];
  prerequisites: string[];
  requiredAccess: string[];
  steps: RunbookStep[];
  expectedObservations: string[];
  decisionPoints: string[];
  safeCommands: string[];
  escalation: string[];
  mitigation: string[];
  verification: string[];
  preventive: string[];
  references: string[];
  limitations: string[];
  narrative: NarrativeInfo;
}

export interface RunbookInput {
  incident: Incident;
  findings: Finding[];
  evidence: Evidence[];
  /** Unix milliseconds. */
  now: number;
  version: number;
}

/** Hostname as stored by the diagnostic tools, or null if it is anything else. */
function safeHost(target: string): string | null {
  // Stored targets look like "HEAD https://host/" or "host A".
  const token =
    target
      .trim()
      .split(/\s+/)
      .find((t) => /[a-z0-9]\.[a-z]/i.test(t)) ?? "";
  const host = token
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .toLowerCase();
  return /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(
    host
  )
    ? host
    : null;
}

/** One read-only step for each distinct check in the evidence. */
function evidenceSteps(evidence: Evidence[]): RunbookStep[] {
  const seen = new Set<string>();
  const steps: RunbookStep[] = [];
  for (const e of evidence) {
    if (e.status === "rejected") continue;
    const host = safeHost(e.target);
    if (!host) continue;
    const key = `${e.tool}:${host}`;
    if (seen.has(key)) continue;
    seen.add(key);
    steps.push(
      e.tool === "dns"
        ? {
            action: `Look up the DNS records of ${host}.`,
            command: `dig ${host}`,
            expected: `Compare the result with ${e.id} in the source incident. Diagnostic results are shown in its report, not copied here, because they are untrusted network data.`
          }
        : {
            action: `Send a HEAD request to the root of ${host}.`,
            command: `curl -sI https://${host}/`,
            expected: `Compare the result with ${e.id} in the source incident. Diagnostic results are shown in its report, not copied here, because they are untrusted network data.`
          }
    );
    if (steps.length >= 6) break;
  }
  return steps;
}

const FIXED_LIMITATIONS = [
  "Drafted from one incident. Check that each step fits the system you are working on before you rely on it.",
  "Commands are shown, never run by OpsPilot AI. They are limited to read-only checks: dig, nslookup, curl -I, openssl s_client, traceroute and mtr.",
  "Diagnostics in the source incident came from one location at one time."
];

/** The runbook built by code alone: complete, generic, at no model cost. */
export function buildRunbook(input: RunbookInput): Runbook {
  const { incident } = input;
  const observations = input.findings
    .filter((f) => f.category === "observation")
    .map((f) => f.summary)
    .slice(-5);
  const steps = evidenceSteps(input.evidence);
  const synthetic = input.evidence.some((e) => e.synthetic);
  return {
    schema: RUNBOOK_SCHEMA,
    schemaVersion: RUNBOOK_SCHEMA_VERSION,
    version: input.version,
    generatedAt: new Date(input.now).toISOString(),
    generatedBy: "code",
    label: AI_DRAFT_LABEL,
    incident: {
      id: incident.id,
      title: incident.title,
      target: incident.target,
      severity: incident.severity
    },
    title: `Runbook: ${incident.title}`,
    purpose: `Investigate symptoms like those of incident ${incident.id} (${incident.target}).`,
    symptoms: [incident.description, ...observations].filter(
      (s) => s.trim() !== ""
    ),
    prerequisites: [
      "A description of what is affected, since when, and what users see."
    ],
    requiredAccess: [
      "A terminal with dig and curl, on a network that can reach the target."
    ],
    steps,
    expectedObservations: steps.map((s) => s.expected),
    decisionPoints: [],
    safeCommands: [
      ...new Set(steps.flatMap((s) => (s.command ? [s.command] : [])))
    ],
    escalation: [
      "Escalate to the owning team when the checks fail and the cause is outside your control, or when impact grows."
    ],
    mitigation: [],
    verification: [
      "Repeat the checks above and compare the results with the evidence from the incident."
    ],
    preventive: [],
    references: [
      `Incident ${incident.id}: ${incident.title}`,
      ...input.evidence
        .slice(-10)
        .map((e) => `${e.id}: ${e.tool.toUpperCase()} ${e.target}`)
    ],
    limitations: synthetic
      ? [
          ...FIXED_LIMITATIONS,
          "Some evidence in the source incident is synthetic demo data."
        ]
      : FIXED_LIMITATIONS,
    narrative: { status: "unavailable", note: null, removed: [] }
  };
}

const LIST = { maxItems: 5, maxChars: 300 };

/**
 * Merges an AI draft into a code-built runbook. Every line passes the guard
 * or is dropped and listed. Code sections (symptoms, references,
 * limitations, the label) are never replaced. If no step survives, the code
 * steps stay.
 */
export function applyRunbookDraft(
  runbook: Runbook,
  draft: RunbookDraft,
  guard: DocumentGuard
): Runbook {
  const removed: Removal[] = [];
  const steps: RunbookStep[] = [];
  draft.steps.forEach((step, i) => {
    const field = `steps[${i}]`;
    const action = guard.text(field, step.action, 300, removed);
    const expected = guard.text(field, step.expected, 300, removed);
    if (!action || !expected) return;
    const command =
      step.command === undefined || step.command.trim() === ""
        ? null
        : guard.command(field, step.command, removed);
    // A step whose command was refused is dropped whole, so its text never
    // points at a command that is not there.
    if (step.command && step.command.trim() !== "" && !command) return;
    steps.push({ action, command, expected });
  });
  const finalSteps = steps.length > 0 ? steps : runbook.steps;
  const purpose = guard.text("purpose", draft.purpose, 400, removed);
  const pick = (field: keyof RunbookDraft, fallback: string[]) => {
    const kept = guard.list(field, draft[field] as string[], LIST, removed);
    return kept.length > 0 ? kept : fallback;
  };
  return {
    ...runbook,
    generatedBy: "code+ai",
    purpose: purpose ?? runbook.purpose,
    prerequisites: pick("prerequisites", runbook.prerequisites),
    requiredAccess: pick("requiredAccess", runbook.requiredAccess),
    steps: finalSteps,
    expectedObservations: finalSteps.map((s) => s.expected),
    decisionPoints: pick("decisionPoints", runbook.decisionPoints),
    safeCommands: [
      ...new Set(finalSteps.flatMap((s) => (s.command ? [s.command] : [])))
    ],
    escalation: pick("escalation", runbook.escalation),
    mitigation: pick("mitigation", runbook.mitigation),
    verification: pick("verification", runbook.verification),
    preventive: pick("preventive", runbook.preventive),
    narrative: { status: "included", note: null, removed }
  };
}
