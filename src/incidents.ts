/**
 * Incident data model, validation and agent tools.
 *
 * The logic here works against the IncidentStore interface, so it is tested in
 * Node with an in-memory store and runs in the IncidentAgent against SQLite.
 * Everything a user or the model writes is untrusted text: it is validated,
 * length-limited, and only ever rendered as text.
 */
import { tool } from "ai";
import { z } from "zod";
import {
  FIELD_LIMITS,
  MAX_CONTEXT_ENTRIES,
  MAX_FACT_CONTEXT_CHARS,
  MAX_TOOL_CALLS_PER_INCIDENT,
  MAX_TOOL_RESULT_CHARS
} from "./limits";

export const SEVERITIES = ["SEV1", "SEV2", "SEV3", "SEV4"] as const;
export const STATUSES = [
  "investigating",
  "identified",
  "monitoring",
  "resolved"
] as const;
export const CONFIDENCES = ["low", "medium", "high"] as const;

export type Severity = (typeof SEVERITIES)[number];
export type Status = (typeof STATUSES)[number];
export type Confidence = (typeof CONFIDENCES)[number];

/**
 * What kind of finding it is (Phase 3):
 * - observation: what the evidence shows, with no claim about causes
 * - hypothesis: a possible cause the evidence supports, never confirmed
 * - ruled_out: a cause the evidence excludes
 */
export const FINDING_CATEGORIES = [
  "observation",
  "hypothesis",
  "ruled_out"
] as const;
export type FindingCategory = (typeof FINDING_CATEGORIES)[number];

/**
 * Wording that states a cause. Only hypotheses may say that, and none may
 * say a cause is confirmed or proven: one check from one place can't show it.
 */
const CAUSAL_CLAIM =
  /\broot[ -]?cause\b|\bcaused by\b|\bbecause of\b|\bdue to\b|\bresult(?:s|ed)? (?:of|from)\b/i;
const CONFIRMED_CLAIM =
  /\b(?:confirmed|proven|proved|definitely|certainly|verified)\b/i;
export type Author = "user" | "agent";

const text = (max: number) => z.string().trim().min(1).max(max);

/** What a user supplies when creating an incident. */
export const IncidentInputSchema = z.strictObject({
  title: text(FIELD_LIMITS.title),
  severity: z.enum(SEVERITIES),
  target: text(FIELD_LIMITS.target),
  description: text(FIELD_LIMITS.description)
});
export type IncidentInput = z.infer<typeof IncidentInputSchema>;

export interface Incident extends IncidentInput {
  id: string;
  status: Status;
  /** Reason the agent gave when it proposed resolving; null when none is pending. */
  pendingResolution: string | null;
  toolCalls: number;
  createdAt: number;
  updatedAt: number;
}

export interface TimelineEntry {
  at: number;
  author: Author;
  kind:
    | "created"
    | "status"
    | "finding"
    | "resolution_proposed"
    | "resolution_rejected"
    | "diagnostic_started"
    | "diagnostic_completed"
    | "diagnostic_rejected"
    | "facts"
    | "severity"
    | "report"
    | "runbook";
  text: string;
  /** The evidence row this event belongs to, when there is one. */
  evidenceId?: string | null;
}

export type DiagnosticTool = "dns" | "http";

/**
 * How a diagnostic ended. Rejected means the app refused it before any
 * request was sent (not allowed, or a limit was reached).
 */
export type EvidenceStatus = "succeeded" | "failed" | "rejected" | "timed_out";

/**
 * Where a request was sent from. In local development the request leaves
 * from the developer's own network, so results can differ from production.
 */
export type RequestOrigin = "local_dev" | "cloudflare";

/**
 * One diagnostic run, written only by the app's tool code. Failed and
 * rejected runs are kept too: they are evidence of what could not be checked.
 */
export interface EvidenceInput {
  at: number;
  tool: DiagnosticTool;
  /** The normalized target, such as a hostname or URL. */
  target: string;
  status: EvidenceStatus;
  /** True when the result was reused from the cache instead of measured now. */
  cached: boolean;
  /** True when the result comes from the synthetic demo Worker. */
  synthetic: boolean;
  origin: RequestOrigin;
  /** Unix milliseconds when the measurement was taken (earlier, if cached). */
  measuredAt: number | null;
  durationMs: number | null;
  /** Bounded, cleaned observation as JSON; null when nothing was measured. */
  result: string | null;
  error: string | null;
  /** The user message whose turn produced this evidence, set by the app. */
  messageId: string | null;
}

export interface Evidence extends EvidenceInput {
  /** Assigned by the app: EV-1, EV-2, ... per incident. */
  id: string;
}

/**
 * Where a finding's evidence comes from. Only text that reached the incident
 * from outside the model counts: the user's chat messages, and (once the
 * network tools exist) results that the app's own tools produced. The
 * incident record does not count: quoting it only restates what is known.
 */
export type EvidenceKind = "user_message" | "tool_result";

/** A piece of text a finding may quote, with a stable id the app assigned. */
export interface EvidenceSource {
  kind: EvidenceKind;
  id: string;
  text: string;
}

/** The source the app located for a finding's quote, stored with it. */
export interface EvidenceRef {
  kind: EvidenceKind;
  id: string;
}

export interface Finding {
  at: number;
  summary: string;
  /** Exact quote of the user's words; empty when the finding rests on diagnostic evidence only. */
  evidence: string;
  confidence: Confidence;
  /** Observation, hypothesis or ruled out; findings stored before categories are observations. */
  category: FindingCategory;
  /** Set by the app, never by the model; null for findings stored before references existed. */
  source: EvidenceRef | null;
  /** Diagnostic evidence ids (EV-n) the finding cites, each checked by the app to exist in this incident. */
  evidenceIds: string[];
}

/**
 * What the tools may know about the current turn, supplied by the app from
 * its own message store (never from model output).
 */
export interface TurnContext {
  /** Text that findings may quote, each with the id of its source. */
  evidenceSources(): EvidenceSource[];
  /** Text of the user's latest chat message. */
  latestUserMessage(): string;
  /** Id of the user's latest chat message: the message that started this turn. */
  latestUserMessageId(): string | null;
}

/**
 * Facts only the user can enter (Phase 4, prompt entries 18 and 19). Reports
 * use them as given; when one is empty the report says "Unknown", so no
 * impact, cause, mitigation or resolution is ever invented. The model has no
 * tool that writes them.
 */
export const FACT_FIELDS = [
  "customerImpact",
  "affectedServices",
  "confirmedRootCause",
  "mitigationActions",
  "resolutionDetails"
] as const;
export type FactField = (typeof FACT_FIELDS)[number];

/** A fact as stored: the user's text and when they last changed it. */
export interface Fact {
  text: string;
  updatedAt: number;
}

export type IncidentFacts = Partial<Record<FactField, Fact>>;

export const FACT_LABELS: Record<FactField, string> = {
  customerImpact: "Customer impact",
  affectedServices: "Affected services or endpoints",
  confirmedRootCause: "Confirmed root cause",
  mitigationActions: "Mitigation actions",
  resolutionDetails: "Resolution details"
};

/** What the facts form sends: any subset of fields; an empty string clears one. */
export const FactsInputSchema = z.strictObject(
  Object.fromEntries(
    FACT_FIELDS.map((field) => [
      field,
      z.string().trim().max(FIELD_LIMITS.fact).optional()
    ])
  ) as Record<FactField, z.ZodOptional<z.ZodString>>
);
export type FactsInput = z.infer<typeof FactsInputSchema>;

/** Summary kept in the session's directory (no description or findings). */
export interface IncidentSummary {
  id: string;
  title: string;
  severity: Severity;
  status: Status;
  updatedAt: number;
}

/** Storage used by the incident logic. Times are Unix seconds. */
export interface IncidentStore {
  get(): Incident | null;
  create(incident: Incident): void;
  update(incident: Incident): void;
  addTimeline(entry: TimelineEntry): void;
  recentTimeline(limit: number): TimelineEntry[];
  addFinding(finding: Finding): void;
  recentFindings(limit: number): Finding[];
  /** Stores a diagnostic run and returns its new evidence id. */
  addEvidence(evidence: EvidenceInput): string;
  recentEvidence(limit: number): Evidence[];
  /** One evidence row by its id, or null when this incident has no such row. */
  getEvidence(id: string): Evidence | null;
  /** The user-entered facts; fields never entered are absent. */
  getFacts(): IncidentFacts;
  /** Sets one fact, or removes it when text is null. */
  setFact(field: FactField, text: string | null, now: number): void;
  /**
   * Stores a generated document (Phase 4: "report") as the next version of
   * its kind, keeping only the newest MAX_DOCUMENT_VERSIONS. Returns the
   * version number. Refuses content over MAX_DOCUMENT_CHARS.
   */
  addDocument(kind: DocumentKind, content: string, now: number): number;
  /** The newest stored version of a kind, or null. */
  latestDocument(kind: DocumentKind): StoredDocument | null;
}

export type DocumentKind = "report" | "runbook";

export interface StoredDocument {
  kind: DocumentKind;
  version: number;
  createdAt: number;
  content: string;
}

const INCIDENT_ID_PATTERN = /^inc-[0-9a-f]{16}$/;

export function newIncidentId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return `inc-${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

export function isIncidentId(value: string): boolean {
  return INCIDENT_ID_PATTERN.test(value);
}

export function summarize(incident: Incident): IncidentSummary {
  const { id, title, severity, status, updatedAt } = incident;
  return { id, title, severity, status, updatedAt };
}

export function createIncident(
  store: IncidentStore,
  id: string,
  input: IncidentInput,
  now: number
): Incident {
  if (store.get()) throw new Error("incident_exists");
  const incident: Incident = {
    ...IncidentInputSchema.parse(input),
    id,
    status: "investigating",
    pendingResolution: null,
    toolCalls: 0,
    createdAt: now,
    updatedAt: now
  };
  store.create(incident);
  store.addTimeline({
    at: now,
    author: "user",
    kind: "created",
    text: `Incident opened (${incident.severity}).`
  });
  return incident;
}

function requireIncident(store: IncidentStore): Incident {
  const incident = store.get();
  if (!incident) throw new Error("no_incident");
  return incident;
}

/**
 * The user confirms the resolution the agent proposed. Only reachable from the
 * user's own UI action, never from a tool, so incident text or model output
 * alone can never mark an incident resolved.
 */
export function confirmResolution(store: IncidentStore, now: number): Incident {
  const incident = requireIncident(store);
  if (incident.pendingResolution === null) throw new Error("nothing_pending");
  const updated: Incident = {
    ...incident,
    status: "resolved",
    pendingResolution: null,
    updatedAt: now
  };
  store.update(updated);
  store.addTimeline({
    at: now,
    author: "user",
    kind: "status",
    text: `Status changed to resolved (confirmed by the user). Agent's reason: ${incident.pendingResolution}`
  });
  return updated;
}

export function rejectResolution(store: IncidentStore, now: number): Incident {
  const incident = requireIncident(store);
  if (incident.pendingResolution === null) throw new Error("nothing_pending");
  const updated: Incident = {
    ...incident,
    pendingResolution: null,
    updatedAt: now
  };
  store.update(updated);
  store.addTimeline({
    at: now,
    author: "user",
    kind: "resolution_rejected",
    text: "The user declined the proposed resolution."
  });
  return updated;
}

/**
 * The user's own facts form (Phase 4). Only reachable from the UI through
 * a callable, never from a tool. Returns the fields that changed; unchanged
 * input writes nothing.
 */
export function setFacts(
  store: IncidentStore,
  input: unknown,
  now: number
): FactField[] {
  requireIncident(store);
  const parsed = FactsInputSchema.parse(input);
  const current = store.getFacts();
  const changed: FactField[] = [];
  for (const field of FACT_FIELDS) {
    const value = parsed[field];
    if (value === undefined) continue;
    const next = value === "" ? null : value;
    if ((current[field]?.text ?? null) === next) continue;
    store.setFact(field, next, now);
    changed.push(field);
  }
  if (changed.length > 0) {
    store.update({ ...requireIncident(store), updatedAt: now });
    store.addTimeline({
      at: now,
      author: "user",
      kind: "facts",
      text: `Updated by the user: ${changed.map((f) => FACT_LABELS[f].toLowerCase()).join(", ")}.`
    });
  }
  return changed;
}

/**
 * The user sets the status directly (Phase 4 status management). The
 * user's own action, so any status is allowed, resolved and reopening
 * included. A pending proposal from the agent is cleared: the user decided.
 */
export function setStatusByUser(
  store: IncidentStore,
  status: unknown,
  now: number
): Incident {
  const incident = requireIncident(store);
  const next = z.enum(STATUSES).parse(status);
  if (next === incident.status && incident.pendingResolution === null)
    throw new Error("unchanged");
  const updated: Incident = {
    ...incident,
    status: next,
    pendingResolution: null,
    updatedAt: now
  };
  store.update(updated);
  store.addTimeline({
    at: now,
    author: "user",
    kind: "status",
    text:
      next === incident.status
        ? `Status kept at ${next} by the user; the agent's proposal was set aside.`
        : `Status changed from ${incident.status} to ${next} by the user.`
  });
  return updated;
}

/** The user changes the severity. The model has no tool for this. */
export function setSeverityByUser(
  store: IncidentStore,
  severity: unknown,
  now: number
): Incident {
  const incident = requireIncident(store);
  const next = z.enum(SEVERITIES).parse(severity);
  if (next === incident.severity) throw new Error("unchanged");
  const updated: Incident = { ...incident, severity: next, updatedAt: now };
  store.update(updated);
  store.addTimeline({
    at: now,
    author: "user",
    kind: "severity",
    text: `Severity changed from ${incident.severity} to ${next} by the user.`
  });
  return updated;
}

/** Tool results are plain data. Errors are returned, not thrown, so the model can explain them. */
type ToolResult = Record<string, unknown>;

/**
 * Counts a tool call against the incident's lifetime cap. Returns an error
 * result when the cap is reached, and the incident otherwise.
 */
export function chargeToolCall(
  store: IncidentStore,
  now: number
): { incident: Incident } | { error: ToolResult } {
  const incident = store.get();
  if (!incident) return { error: { error: "no_incident" } };
  if (incident.toolCalls >= MAX_TOOL_CALLS_PER_INCIDENT) {
    return {
      error: {
        error: "tool_limit_reached",
        message:
          "This incident has used all of its tool calls. Answer without tools."
      }
    };
  }
  const charged = {
    ...incident,
    toolCalls: incident.toolCalls + 1,
    updatedAt: now
  };
  store.update(charged);
  return { incident: charged };
}

export const UpdateStatusSchema = z.strictObject({
  status: z.enum(STATUSES),
  reason: text(FIELD_LIMITS.reason)
});

/** Form of an evidence id the app assigns (EV-1, EV-2, ...). */
export const EVIDENCE_ID_PATTERN = /^EV-[1-9][0-9]{0,8}$/;

/** Most evidence ids one finding may cite. */
export const MAX_FINDING_EVIDENCE_IDS = 5;

export const RecordFindingSchema = z.strictObject({
  summary: text(FIELD_LIMITS.findingSummary),
  // An empty quote is allowed when the finding rests on evidenceIds only.
  evidence: z
    .string()
    .trim()
    .max(FIELD_LIMITS.findingEvidence)
    .optional()
    .describe(
      "An exact, word-for-word quote from the user's chat messages that supports the finding."
    ),
  evidenceIds: z
    .array(z.string().trim())
    .max(MAX_FINDING_EVIDENCE_IDS)
    .optional()
    .describe(
      "Ids of diagnostic results that support the finding, exactly as a tool returned them, such as EV-2."
    ),
  confidence: z.enum(CONFIDENCES),
  category: z
    .enum(FINDING_CATEGORIES)
    .optional()
    .describe(
      "observation: what the evidence shows (default). hypothesis: a possible cause the evidence supports, at most medium confidence. ruled_out: a cause the evidence excludes."
    )
});

interface ContextResult extends ToolResult {
  incident: Record<string, unknown>;
  timeline: TimelineEntry[];
  findings: Omit<Finding, "source">[];
}

/**
 * Keeps the incident record sent to the model within MAX_TOOL_RESULT_CHARS,
 * so it cannot blow the model's input budget. Drops the oldest timeline
 * entries and findings first, alternating, and says how many were left out.
 */
export function boundContext(result: ContextResult): ToolResult {
  const timeline = [...result.timeline];
  const findings = [...result.findings];
  let omitted = 0;
  const build = (): ToolResult => ({
    ...result,
    timeline,
    findings,
    ...(omitted > 0 ? { olderEntriesOmitted: omitted } : {})
  });
  let output = build();
  while (JSON.stringify(output).length > MAX_TOOL_RESULT_CHARS) {
    const list =
      timeline.length >= findings.length && timeline.length > 0
        ? timeline
        : findings;
    if (list.length === 0) break;
    list.shift();
    omitted += 1;
    output = build();
  }
  return output;
}

/**
 * The incident record, recent timeline and findings, bounded in size. Sent
 * to the model with every turn as delimited data, so the model never spends a
 * tool call (and a model step) just to read the incident.
 */
export function incidentSnapshot(store: IncidentStore): ToolResult | null {
  const incident = store.get();
  if (!incident) return null;
  return boundContext({
    incident: {
      title: incident.title,
      severity: incident.severity,
      status: incident.status,
      target: incident.target,
      description: incident.description,
      resolutionPendingUserConfirmation: incident.pendingResolution !== null,
      ...userFactsForContext(store.getFacts())
    },
    timeline: store.recentTimeline(MAX_CONTEXT_ENTRIES),
    // A digest only: the full observations reach the model in tool results.
    evidence: store.recentEvidence(MAX_CONTEXT_EVIDENCE).map((e) => ({
      id: e.id,
      tool: e.tool,
      target: e.target,
      status: e.status,
      cached: e.cached,
      synthetic: e.synthetic
    })),
    // The model sees what was found, not the app's source references.
    findings: store
      .recentFindings(MAX_CONTEXT_ENTRIES)
      .map(({ source: _source, ...finding }) => finding)
  });
}

/** Facts the user entered, shortened, for the incident record the model sees. */
function userFactsForContext(facts: IncidentFacts): {
  userEnteredFacts?: Record<string, string>;
} {
  const entries = FACT_FIELDS.flatMap((field) => {
    const text = facts[field]?.text;
    if (!text) return [];
    return [
      [
        field,
        text.length > MAX_FACT_CONTEXT_CHARS
          ? `${text.slice(0, MAX_FACT_CONTEXT_CHARS - 1)}\u2026`
          : text
      ] as const
    ];
  });
  return entries.length > 0
    ? { userEnteredFacts: Object.fromEntries(entries) }
    : {};
}

/** How each category reads on the timeline and in the UI. */
export const CATEGORY_LABELS: Record<FindingCategory, string> = {
  observation: "Observation",
  hypothesis: "Possible cause (hypothesis)",
  ruled_out: "Ruled out"
};

/** Most evidence entries listed in the incident snapshot. */
export const MAX_CONTEXT_EVIDENCE = 10;

/** Shortest evidence quote accepted, after normalizing. */
export const MIN_EVIDENCE_CHARS = 8;

function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/[\u2018\u2019\u201c\u201d"'`]/g, "")
    .replace(/\s+/g, " ")
    .replace(/^[\s.,;:!?-]+|[\s.,;:!?-]+$/g, "");
}

/**
 * Whether a finding's evidence is an exact quote (ignoring case, quotes,
 * spacing and surrounding punctuation) of one of the given texts.
 */
export function isQuotedEvidence(evidence: string, sources: string[]): boolean {
  const quote = normalize(evidence);
  if (quote.length < MIN_EVIDENCE_CHARS) return false;
  return sources.some((source) => normalize(source).includes(quote));
}

/**
 * The source that contains a finding's quoted evidence, or null when no
 * source does. The app, not the model, decides which source a quote comes
 * from, so the stored reference can be checked against the conversation
 * later. When several sources contain the quote, the latest one wins.
 */
export function findEvidenceSource(
  evidence: string,
  sources: EvidenceSource[]
): EvidenceSource | null {
  for (let i = sources.length - 1; i >= 0; i -= 1) {
    const source = sources[i];
    if (source && isQuotedEvidence(evidence, [source.text])) return source;
  }
  return null;
}

const NEGATED_CLOSE =
  /\b(?:not|never|no|don'?t|do not|can'?t|cannot|won'?t|shouldn'?t|isn'?t|wasn'?t|aren'?t)\b[^.!?\n]{0,30}\b(?:clos|resolv)/i;
const ASKS_TO_CLOSE =
  /\b(?:close|closing|resolve|resolving|resolved|wrap(?:ping)? (?:it|this) up)\b/i;

/**
 * Whether the user's message asks to close or resolve the incident. A
 * deliberately simple, deterministic rule: the message must use one of a few
 * closing words, without a negation shortly before it. The model can only
 * propose a resolution when this holds, and the user must still confirm it
 * in the app, so a false positive only allows a proposal.
 */
export function asksToClose(message: string): boolean {
  const own = withoutQuotedText(message);
  return ASKS_TO_CLOSE.test(own) && !NEGATED_CLOSE.test(own);
}

/**
 * The user's own words: drops text in double quotes, smart quotes,
 * backticks and code blocks, and key=value tokens such as `status=resolved`,
 * which is how pasted logs and command output usually look. Such text may
 * contain closing words that are evidence, not a request.
 */
export function withoutQuotedText(message: string): string {
  return message
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`]*`/g, " ")
    .replace(/"[^"]*"/g, " ")
    .replace(/\u201c[^\u201d]*\u201d/g, " ")
    .replace(/\S+=\S+/g, " ");
}

/**
 * Tool implementations, separate from the AI SDK wrappers so they are easy to
 * test. Every check here is deterministic code, so it holds whichever model
 * calls the tools.
 */
export function toolHandlers(
  store: IncidentStore,
  clock: () => number,
  turn: TurnContext
) {
  return {
    recordFinding(input: z.infer<typeof RecordFindingSchema>): ToolResult {
      const parsed = RecordFindingSchema.safeParse(input);
      if (!parsed.success) return { error: "invalid_input" };
      const now = clock();
      const charged = chargeToolCall(store, now);
      if ("error" in charged) return charged.error;
      const quoteText = parsed.data.evidence ?? "";
      const evidenceIds = [...new Set(parsed.data.evidenceIds ?? [])];
      if (quoteText === "" && evidenceIds.length === 0) {
        return {
          error: "evidence_missing",
          message:
            "Not recorded. A finding needs support: an exact quote of the user's words in evidence, or the ids of diagnostic results (EV-n) in evidenceIds. If you have neither, ask the user or suggest a check instead."
        };
      }

      // Categories are checked in code, so a guess can never be stored as a
      // fact and no finding can claim a confirmed cause.
      const category = parsed.data.category ?? "observation";
      if (category === "hypothesis" && parsed.data.confidence === "high") {
        return {
          error: "hypothesis_confidence",
          message:
            "Not recorded. A hypothesis is a possible cause, so its confidence can be low or medium, never high. Record it again with lower confidence, or record what the evidence shows as an observation."
        };
      }
      if (
        CONFIRMED_CLAIM.test(parsed.data.summary) &&
        category !== "observation"
      ) {
        return {
          error: "confirmed_claim",
          message:
            "Not recorded. A finding can't call a cause confirmed or proven. Describe it as a possible cause."
        };
      }
      if (
        category === "observation" &&
        CAUSAL_CLAIM.test(parsed.data.summary)
      ) {
        return {
          error: "causal_claim_needs_hypothesis",
          message:
            "Not recorded. An observation states only what the evidence shows. A cause belongs in a finding with category hypothesis, at most medium confidence."
        };
      }

      // Diagnostic evidence must exist in this incident and be a check that
      // actually ran. Ids are checked against the app's own records, so a
      // made-up or mistyped id can never support a finding.
      const unknown = evidenceIds.filter(
        (id) => !EVIDENCE_ID_PATTERN.test(id) || store.getEvidence(id) === null
      );
      if (unknown.length > 0) {
        return {
          error: "unknown_evidence",
          unknown,
          message: `Not recorded. This incident has no evidence with these ids: ${unknown.join(", ")}. Only cite evidence ids that a tool returned in this incident.`
        };
      }
      const refused = evidenceIds.filter(
        (id) => store.getEvidence(id)?.status === "rejected"
      );
      if (refused.length > 0) {
        return {
          error: "evidence_not_usable",
          refused,
          message: `Not recorded. ${refused.join(", ")} recorded a check that was refused and never ran, so it supports nothing.`
        };
      }

      // A question is not evidence: "Could it be a config change?" asks
      // for an opinion and supports nothing (Phase 3 evaluation, 2026-12-10).
      if (/\?\s*$/.test(quoteText)) {
        return {
          error: "question_not_evidence",
          message:
            "Not recorded. The quoted text is a question, and a question is not evidence. Answer the user and suggest checks that would show whether it is true."
        };
      }

      let source: EvidenceSource | null = null;
      if (quoteText !== "") {
        source = findEvidenceSource(quoteText, turn.evidenceSources());
        if (!source) {
          return {
            error: "evidence_not_found",
            message:
              "Not recorded. The evidence must quote, word for word, something the user wrote in this chat. The incident record does not count. Do not retry with other wording: tell the user what evidence you need and ask them for it."
          };
        }
      }

      const quote = normalize(quoteText);
      const ids = [...evidenceIds].sort().join(",");
      const duplicate = store
        .recentFindings(MAX_CONTEXT_ENTRIES)
        .some(
          (f) =>
            (f.source?.id ?? null) === (source?.id ?? null) &&
            normalize(f.evidence) === quote &&
            [...f.evidenceIds].sort().join(",") === ids
        );
      if (duplicate) {
        return {
          error: "duplicate_finding",
          message:
            "Not recorded. A finding with this evidence already exists. Do not record it again."
        };
      }
      store.addFinding({
        at: now,
        summary: parsed.data.summary,
        evidence: quoteText,
        confidence: parsed.data.confidence,
        category,
        source: source ? { kind: source.kind, id: source.id } : null,
        evidenceIds
      });
      const cited =
        evidenceIds.length > 0 ? ` [${evidenceIds.join(", ")}]` : "";
      store.addTimeline({
        at: now,
        author: "agent",
        kind: "finding",
        text: `${CATEGORY_LABELS[category]} (${parsed.data.confidence} confidence): ${parsed.data.summary}${cited}`,
        evidenceId: evidenceIds[0] ?? null
      });
      return { recorded: true, category, evidenceIds };
    },

    updateIncidentStatus(
      input: z.infer<typeof UpdateStatusSchema>
    ): ToolResult {
      const parsed = UpdateStatusSchema.safeParse(input);
      if (!parsed.success) return { error: "invalid_input" };
      const now = clock();
      const charged = chargeToolCall(store, now);
      if ("error" in charged) return charged.error;
      const { incident } = charged;
      const { status, reason } = parsed.data;

      if (status === "resolved") {
        // The agent can only propose, only when the user asked to close the
        // incident, and the user must still confirm in the UI.
        if (incident.pendingResolution !== null) {
          return {
            status: incident.status,
            resolution: "awaiting_user_confirmation",
            message:
              "A resolution is already waiting for the user's confirmation. Do not propose it again."
          };
        }
        if (!asksToClose(turn.latestUserMessage())) {
          return {
            error: "resolution_not_requested",
            status: incident.status,
            message:
              "Not proposed. A resolution can only be proposed when the user asks to close the incident. Do not tell the user it was proposed. If the user reported a fix, set the status to monitoring (unless it already is). Suggest how to confirm the fix, and say they can ask you to close the incident when they are ready."
          };
        }
        store.update({ ...incident, pendingResolution: reason });
        store.addTimeline({
          at: now,
          author: "agent",
          kind: "resolution_proposed",
          text: `Proposed resolving the incident: ${reason}`
        });
        return {
          status: incident.status,
          resolution: "awaiting_user_confirmation",
          message:
            "Resolution proposed. The user must confirm it with the Confirm button in the app. Do not claim the incident is resolved."
        };
      }

      if (status === incident.status)
        return {
          status,
          changed: false,
          message:
            "The status already has this value. Only call updateIncidentStatus to change it."
        };
      const updated: Incident = {
        ...incident,
        status,
        pendingResolution: null
      };
      store.update(updated);
      store.addTimeline({
        at: now,
        author: "agent",
        kind: "status",
        text: `Status changed from ${incident.status} to ${status}: ${reason}`
      });
      return { status, changed: true };
    }
  };
}

/**
 * The AI SDK tool set given to the model. Client-supplied tools are never
 * used. The current status is part of the description, so the model is told
 * it in the same place it decides whether to call the tool.
 */
export function incidentTools(
  handlers: ReturnType<typeof toolHandlers>,
  currentStatus: Status | null = null
) {
  const current = currentStatus
    ? ` The current status is "${currentStatus}": never set it to "${currentStatus}" again.`
    : "";
  return {
    recordFinding: tool({
      description:
        "Record an investigation finding, with a category: observation for what the evidence shows (no causes), hypothesis for a possible cause the evidence supports (low or medium confidence, never called confirmed), ruled_out for a cause the evidence excludes. Support it with evidence (an exact quote of something the user wrote in this chat), evidenceIds (ids such as EV-2 that a diagnostic tool returned in this incident), or both. The incident record does not count, unknown or refused evidence ids are rejected, and anything else is rejected. Never invent evidence, and do not record guesses or the reported symptom as findings: if you have no evidence yet, ask the user instead. Do not call this for greetings or messages without new incident information.",
      inputSchema: RecordFindingSchema,
      execute: async (input) => handlers.recordFinding(input)
    }),
    updateIncidentStatus: tool({
      description: `Change the incident status to a different value, with a reason.${current} Use "identified" when the cause is known and "monitoring" when a fix is in place and being watched. Setting "resolved" does not resolve the incident: it only proposes it, it is refused unless the user asked to close the incident, and the user must confirm in the app. After proposing, tell the user the resolution is waiting for their confirmation. Never say the incident is resolved.`,
      inputSchema: UpdateStatusSchema,
      execute: async (input) => handlers.updateIncidentStatus(input)
    })
  };
}
