/**
 * Pure helpers for the incident UI, kept out of React so they are unit-tested.
 */
import type {
  Evidence,
  FactField,
  FactsInput,
  FindingCategory,
  IncidentInput,
  Severity,
  Status
} from "./incidents";
import { FIELD_LIMITS } from "./limits";
import type { UsageSummary } from "./usage";

export const SEVERITY_OPTIONS: { value: Severity; label: string }[] = [
  { value: "SEV1", label: "SEV1: critical, full outage" },
  { value: "SEV2", label: "SEV2: major, many users affected" },
  { value: "SEV3", label: "SEV3: minor, some users affected" },
  { value: "SEV4", label: "SEV4: low, no user impact yet" }
];

export const STATUS_LABELS: Record<Status, string> = {
  investigating: "Investigating",
  identified: "Identified",
  monitoring: "Monitoring",
  resolved: "Resolved"
};

/** Form values as typed, before validation. */
export interface IncidentDraft {
  title: string;
  severity: Severity;
  target: string;
  description: string;
}

export const EMPTY_DRAFT: IncidentDraft = {
  title: "",
  severity: "SEV3",
  target: "",
  description: ""
};

/**
 * Client-side check before submitting, matching the server's schema limits.
 * The server validates again; this only gives faster, clearer feedback.
 */
export function validateDraft(
  draft: IncidentDraft
): { ok: true; input: IncidentInput } | { ok: false; error: string } {
  const input = {
    title: draft.title.trim(),
    severity: draft.severity,
    target: draft.target.trim(),
    description: draft.description.trim()
  };
  const fields: [keyof typeof FIELD_LIMITS & keyof IncidentInput, string][] = [
    ["title", "Title"],
    ["target", "Affected service or URL"],
    ["description", "Description"]
  ];
  for (const [key, label] of fields) {
    const value = input[key];
    if (value.length === 0)
      return { ok: false, error: `${label} is required.` };
    if (value.length > FIELD_LIMITS[key])
      return {
        ok: false,
        error: `${label} must be at most ${FIELD_LIMITS[key]} characters.`
      };
  }
  return { ok: true, input };
}

/** Message for an error code returned by POST /api/incidents. */
export function createErrorMessage(code: string | undefined): string {
  switch (code) {
    case "incident_limit":
      return "You have reached the limit of 20 incidents. Delete one to create another.";
    case "daily_incident_limit":
      return "The demo has reached its daily limit of new incidents for everyone. It resets at 00:00 UTC; your existing incidents stay available.";
    case "invalid_input":
      return "Some fields are missing or too long.";
    default:
      return "The incident could not be created. Please try again.";
  }
}

/** Short relative time, e.g. "just now", "5 min ago", "3 h ago", "2 d ago". */
export function timeAgo(then: number, now: number): string {
  const seconds = Math.max(0, now - then);
  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86_400) return `${Math.floor(seconds / 3600)} h ago`;
  return `${Math.floor(seconds / 86_400)} d ago`;
}

/** Whole-number percentage left, clamped to 0..100. */
export function percentLeft(left: number, total: number): number {
  if (total <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((left / total) * 100)));
}

/**
 * The budget line shown in the sidebar. The tightest limit decides whether
 * the user can still chat today.
 */
export function usageView(usage: UsageSummary): {
  messages: string;
  session: number;
  demo: number;
  exhausted: string | null;
} {
  const session = percentLeft(
    usage.sessionNeuronsLeft,
    usage.sessionNeuronsPerDay
  );
  const demo = percentLeft(usage.demoNeuronsLeft, usage.demoNeuronsPerDay);
  const exhausted =
    usage.messagesLeft === 0
      ? "You've used today's messages."
      : session === 0
        ? "You've used today's AI budget."
        : demo === 0
          ? "The demo's daily AI budget is used up."
          : null;
  return {
    messages: `${usage.messagesLeft} of ${usage.messagesPerDay} messages left today`,
    session,
    demo,
    exhausted
  };
}

// ── Evidence (prompt entry 16) ────────────────────────────────────────

/** Evidence as getIncident returns it. */
export type EvidenceView = Pick<
  Evidence,
  | "id"
  | "tool"
  | "target"
  | "status"
  | "cached"
  | "synthetic"
  | "origin"
  | "measuredAt"
  | "durationMs"
  | "result"
  | "error"
  | "messageId"
>;

export type EvidenceKindLabel =
  | "Live"
  | "Cached"
  | "Synthetic"
  | "Rejected"
  | "Failed"
  | "Timed out";

/**
 * The one label that says what kind of evidence this is. A refused, failed
 * or timed-out check is labelled by its outcome; otherwise synthetic demo
 * data, a cached result or a live measurement.
 */
export function evidenceKind(e: EvidenceView): EvidenceKindLabel {
  if (e.status === "rejected") return "Rejected";
  if (e.status === "timed_out") return "Timed out";
  if (e.status === "failed") return "Failed";
  if (e.synthetic) return "Synthetic";
  return e.cached ? "Cached" : "Live";
}

interface StoredObservation {
  rcode?: unknown;
  records?: unknown;
}

/** A short, plain description of the result, for the evidence panel. */
export function evidenceSummary(e: EvidenceView): string {
  if (e.status === "rejected")
    return `Not run: ${(e.error ?? "refused").replace(/_/g, " ")}.`;
  if (e.status === "timed_out") return "No answer before the timeout.";
  if (e.tool === "http") return httpEvidenceSummary(e);
  let parsed: StoredObservation | null = null;
  try {
    parsed = e.result ? (JSON.parse(e.result) as StoredObservation) : null;
  } catch {
    parsed = null;
  }
  if (e.status === "failed")
    return `Failed: ${(e.error ?? "unknown error").replace(/_/g, " ")}.`;
  const records: unknown[] = Array.isArray(parsed?.records)
    ? parsed.records
    : [];
  const rcode = typeof parsed?.rcode === "string" ? parsed.rcode : "answered";
  const data = records
    .slice(0, 3)
    .map((r) =>
      typeof (r as { data?: unknown })?.data === "string"
        ? (r as { data: string }).data
        : ""
    )
    .filter(Boolean);
  const more = records.length > data.length ? ", ..." : "";
  return `${rcode}, ${records.length} record${records.length === 1 ? "" : "s"}${
    data.length > 0 ? `: ${data.join(", ")}${more}` : ""
  }`;
}

interface StoredHttpObservation {
  outcome?: unknown;
  finalStatus?: unknown;
  hops?: unknown;
  redirectNotFollowed?: unknown;
}

function httpEvidenceSummary(e: EvidenceView): string {
  let parsed: StoredHttpObservation | null = null;
  try {
    parsed = e.result ? (JSON.parse(e.result) as StoredHttpObservation) : null;
  } catch {
    parsed = null;
  }
  if (e.status === "failed")
    return `Failed: ${(e.error ?? "unknown error").replace(/_/g, " ")}`;
  const status =
    typeof parsed?.finalStatus === "number"
      ? `HTTP ${parsed.finalStatus}`
      : "no response";
  const hops = Array.isArray(parsed?.hops) ? parsed.hops.length : 0;
  const redirects =
    hops > 1 ? ` after ${hops - 1} redirect${hops === 2 ? "" : "s"}` : "";
  const outcome = typeof parsed?.outcome === "string" ? parsed.outcome : "";
  if (outcome === "responded" || outcome === "") return `${status}${redirects}`;
  const target =
    typeof parsed?.redirectNotFollowed === "string"
      ? ` to ${parsed.redirectNotFollowed}`
      : "";
  return `${status}${redirects}; ${outcome.replace(/_/g, " ")}${target}`;
}

/** Measurement time in UTC, or a dash when nothing was measured. */
export function measuredLabel(measuredAt: number | null): string {
  if (measuredAt === null) return "not measured";
  return `${new Date(measuredAt).toISOString().slice(0, 19).replace("T", " ")} UTC`;
}

const EVIDENCE_ID = /^EV-[1-9][0-9]{0,8}$/;

/**
 * The evidence ids a message's tool results carry, in order and without
 * repeats. Read from the app's own tool outputs, never from the model's
 * reply text, so the association does not depend on the model citing ids.
 */
export function messageEvidenceIds(
  parts: readonly { type: string; state?: string; output?: unknown }[]
): string[] {
  const ids: string[] = [];
  for (const part of parts) {
    if (!part.type.startsWith("tool-") || part.state !== "output-available")
      continue;
    const output = part.output as
      | { evidenceId?: unknown; evidenceIds?: unknown }
      | null
      | undefined;
    const found = [
      output?.evidenceId,
      ...(Array.isArray(output?.evidenceIds) ? output.evidenceIds : [])
    ];
    for (const id of found)
      if (typeof id === "string" && EVIDENCE_ID.test(id) && !ids.includes(id))
        ids.push(id);
  }
  return ids;
}

/** Badge colour for each evidence kind (Kumo badge variants). */
export const EVIDENCE_BADGE: Record<
  EvidenceKindLabel,
  "success" | "info" | "warning" | "error" | "secondary" | "outline"
> = {
  Live: "success",
  Cached: "info",
  Synthetic: "outline",
  Rejected: "secondary",
  Failed: "error",
  "Timed out": "warning"
};

/** Badge colour per finding category: a hypothesis never looks like a fact. */
export const CATEGORY_BADGE: Record<
  FindingCategory,
  "success" | "warning" | "secondary"
> = {
  observation: "success",
  hypothesis: "warning",
  ruled_out: "secondary"
};

/** How each category reads in the UI (matches the timeline wording). */
export const CATEGORY_TEXT: Record<FindingCategory, string> = {
  observation: "Observation",
  hypothesis: "Possible cause (hypothesis)",
  ruled_out: "Ruled out"
};

// ── Facts the user enters (Phase 4) ───────────────────────────────────

/** Order and wording of the facts form (matches FACT_LABELS on the server). */
export const FACT_FORM: { field: FactField; label: string; hint: string }[] = [
  {
    field: "customerImpact",
    label: "Customer impact",
    hint: "Who was affected, how, and for how long, as far as you know."
  },
  {
    field: "affectedServices",
    label: "Affected services or endpoints",
    hint: "The services, hosts or regions involved."
  },
  {
    field: "confirmedRootCause",
    label: "Confirmed root cause",
    hint: "Only a cause your team has confirmed. Reports show it as confirmed."
  },
  {
    field: "mitigationActions",
    label: "Mitigation actions",
    hint: "What was done to reduce or stop the impact."
  },
  {
    field: "resolutionDetails",
    label: "Resolution details",
    hint: "How and when the incident was resolved."
  }
];

export type FactsDraft = Record<FactField, string>;

/** The form's starting values from stored facts (missing fields are empty). */
export function factsDraft(
  facts: Partial<Record<FactField, { text: string }>> | undefined
): FactsDraft {
  return Object.fromEntries(
    FACT_FORM.map(({ field }) => [field, facts?.[field]?.text ?? ""])
  ) as FactsDraft;
}

/**
 * Only the fields that differ from what is stored, trimmed, so saving an
 * unchanged form writes nothing. An empty string clears a fact.
 */
export function changedFacts(
  draft: FactsDraft,
  stored: FactsDraft
): { ok: true; input: FactsInput } | { ok: false; error: string } {
  const input: FactsInput = {};
  for (const { field, label } of FACT_FORM) {
    const value = draft[field].trim();
    if (value.length > FIELD_LIMITS.fact)
      return {
        ok: false,
        error: `${label} is longer than ${FIELD_LIMITS.fact} characters.`
      };
    if (value !== stored[field].trim()) input[field] = value;
  }
  return { ok: true, input };
}
