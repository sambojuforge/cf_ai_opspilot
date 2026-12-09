/**
 * Pure helpers for the incident UI, kept out of React so they are unit-tested.
 */
import type { IncidentInput, Severity, Status } from "./incidents";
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
