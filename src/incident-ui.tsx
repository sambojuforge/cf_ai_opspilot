/**
 * Incident list, creation form and usage display. Every request acts only on
 * the caller's own session; the server takes the session from the cookie.
 */
import { useCallback, useEffect, useState } from "react";
import { Badge, Button, Surface, Text } from "@cloudflare/kumo";
import { PlusIcon, TrashIcon, WarningCircleIcon } from "@phosphor-icons/react";
import type {
  FactsInput,
  FindingCategory,
  IncidentFacts,
  IncidentSummary,
  Severity,
  Status
} from "./incidents";
import {
  changedFacts,
  createErrorMessage,
  EMPTY_DRAFT,
  FACT_FORM,
  factsDraft,
  type FactsDraft,
  CATEGORY_BADGE,
  CATEGORY_TEXT,
  EVIDENCE_BADGE,
  evidenceKind,
  evidenceSummary,
  type EvidenceView,
  measuredLabel,
  type IncidentDraft,
  SEVERITY_OPTIONS,
  STATUS_LABELS,
  timeAgo,
  usageView,
  validateDraft
} from "./incident-view";
import { FIELD_LIMITS } from "./limits";
import type { IncidentReport } from "./report";
import type { Runbook } from "./runbook";
import { SIMULATED_DEMO_PATH } from "./simulated-demo-steps";
import {
  documentToJson,
  reportFileName,
  reportToMarkdown,
  runbookToMarkdown
} from "./report-markdown";
import type { UsageSummary } from "./usage";

const JSON_POST = {
  method: "POST",
  credentials: "same-origin" as const,
  headers: { "Content-Type": "application/json" }
};

const nowSeconds = () => Math.floor(Date.now() / 1000);

// ── Data hooks ────────────────────────────────────────────────────────

async function loadIncidents(): Promise<IncidentSummary[]> {
  const response = await fetch("/api/incidents", {
    credentials: "same-origin"
  });
  if (!response.ok) throw new Error("list");
  const body = (await response.json()) as { incidents: IncidentSummary[] };
  return body.incidents;
}

export function useIncidents(sessionId: string | null) {
  const [incidents, setIncidents] = useState<IncidentSummary[] | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const apply = useCallback((list: IncidentSummary[]) => {
    setIncidents(list);
    setSelectedId((current) =>
      current && list.some((i) => i.id === current)
        ? current
        : (list[0]?.id ?? null)
    );
  }, []);

  const refresh = useCallback(() => loadIncidents().then(apply), [apply]);

  useEffect(() => {
    if (!sessionId) return;
    let cancelled = false;
    loadIncidents()
      .then((list) => {
        if (!cancelled) apply(list);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [sessionId, apply]);

  const create = useCallback(
    async (draft: IncidentDraft): Promise<string | null> => {
      const checked = validateDraft(draft);
      if (!checked.ok) return checked.error;
      const response = await fetch("/api/incidents", {
        ...JSON_POST,
        body: JSON.stringify(checked.input)
      }).catch(() => null);
      if (!response?.ok) {
        const body = (await response?.json().catch(() => null)) as {
          error?: string;
        } | null;
        return createErrorMessage(body?.error);
      }
      const created = (await response.json()) as IncidentSummary;
      setSelectedId(created.id);
      await refresh().catch(() => undefined);
      return null;
    },
    [refresh]
  );

  const remove = useCallback(
    async (path: string) => {
      const response = await fetch(path, {
        method: "DELETE",
        credentials: "same-origin"
      }).catch(() => null);
      if (!response?.ok) {
        window.alert("Deletion did not finish. Please try again.");
      }
      await refresh().catch(() => setFailed(true));
    },
    [refresh]
  );

  return {
    incidents,
    selected: incidents?.find((i) => i.id === selectedId) ?? null,
    select: setSelectedId,
    failed,
    refresh,
    create,
    deleteIncident: (id: string) => remove(`/api/incidents/${id}`),
    deleteAll: () => remove("/api/incidents")
  };
}

export function useUsage(sessionId: string | null) {
  const [usage, setUsage] = useState<UsageSummary | null>(null);
  const refresh = useCallback(() => {
    fetch("/api/usage", { credentials: "same-origin" })
      .then((r) => (r.ok ? (r.json() as Promise<UsageSummary>) : null))
      .then((value) => {
        if (value) setUsage(value);
      })
      .catch(() => undefined);
  }, []);
  useEffect(() => {
    if (sessionId) refresh();
  }, [sessionId, refresh]);
  return { usage, refresh };
}

// ── Sidebar ───────────────────────────────────────────────────────────

const severityVariant = (severity: string) =>
  severity === "SEV1" || severity === "SEV2" ? "destructive" : "secondary";

function UsageMeter({ usage }: { usage: UsageSummary | null }) {
  if (!usage) return null;
  const view = usageView(usage);
  return (
    <div className="space-y-1.5" aria-live="polite">
      {usage.mock && (
        <div className="rounded-md border border-kumo-warning px-2 py-1.5">
          <Text size="xs">
            Mock mode: AI replies and drafts are simulated by fixed rules. No AI
            model is called and no Neurons are used.
          </Text>
        </div>
      )}
      <Text size="xs" variant="secondary">
        {view.messages}
      </Text>
      <div className="space-y-1">
        <Bar label="Your AI budget" percent={view.session} />
        <Bar label="Demo AI budget" percent={view.demo} />
      </div>
      {view.exhausted && (
        <div className="flex items-start gap-1.5 text-kumo-warning">
          <WarningCircleIcon size={14} className="mt-0.5 shrink-0" />
          <Text size="xs">{view.exhausted} Resets at 00:00 UTC.</Text>
        </div>
      )}
      {usage.aiPaused && (
        <div className="flex items-start gap-1.5 text-kumo-warning">
          <WarningCircleIcon size={14} className="mt-0.5 shrink-0" />
          <Text size="xs">Live AI is paused by the operator.</Text>
        </div>
      )}
      {(view.exhausted || usage.aiPaused) && <SimulatedDemoLink />}
    </div>
  );
}

/** Link to the client-side simulated demo (ADR-023). */
export function SimulatedDemoLink() {
  return (
    <a className="block text-xs underline" href={SIMULATED_DEMO_PATH}>
      View the simulated demo (recorded, no AI)
    </a>
  );
}

function Bar({ label, percent }: { label: string; percent: number }) {
  return (
    <div>
      <div className="flex justify-between">
        <Text size="xs" variant="secondary">
          {label}
        </Text>
        <Text size="xs" variant="secondary">
          {percent}% left
        </Text>
      </div>
      <div
        className="h-1.5 rounded-full bg-kumo-control overflow-hidden"
        aria-hidden="true"
      >
        <div
          className="h-full bg-kumo-brand"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

export function IncidentSidebar({
  incidents,
  selectedId,
  usage,
  creating,
  onSelect,
  onNew,
  onDeleteAll
}: {
  incidents: IncidentSummary[];
  selectedId: string | null;
  usage: UsageSummary | null;
  creating: boolean;
  onSelect: (id: string) => void;
  onNew: () => void;
  onDeleteAll: () => void;
}) {
  const now = nowSeconds();
  return (
    <aside className="w-72 shrink-0 flex flex-col border-r border-kumo-line bg-kumo-base">
      <div className="px-4 py-4 border-b border-kumo-line space-y-3">
        <h1 className="text-lg font-semibold text-kumo-default">OpsPilot AI</h1>
        <Button
          variant="primary"
          icon={<PlusIcon size={16} />}
          onClick={onNew}
          disabled={creating}
          className="w-full"
        >
          New incident
        </Button>
      </div>
      <nav className="flex-1 overflow-y-auto p-2" aria-label="Incidents">
        {incidents.length === 0 ? (
          <Text size="sm" variant="secondary">
            No incidents yet.
          </Text>
        ) : (
          <ul className="space-y-1">
            {incidents.map((incident) => {
              const active = !creating && incident.id === selectedId;
              return (
                <li key={incident.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(incident.id)}
                    aria-current={active ? "true" : undefined}
                    className={`w-full text-left rounded-lg px-3 py-2 transition-colors ${
                      active ? "bg-kumo-control" : "hover:bg-kumo-elevated"
                    }`}
                  >
                    <div className="truncate text-sm font-medium text-kumo-default">
                      {incident.title}
                    </div>
                    <div className="mt-1 flex items-center gap-1.5">
                      <Badge variant={severityVariant(incident.severity)}>
                        {incident.severity}
                      </Badge>
                      <Text size="xs" variant="secondary">
                        {STATUS_LABELS[incident.status]} ·{" "}
                        {timeAgo(incident.updatedAt, now)}
                      </Text>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </nav>
      <div className="p-4 border-t border-kumo-line space-y-3">
        <UsageMeter usage={usage} />
        {incidents.length > 0 && (
          <Button
            variant="secondary"
            size="sm"
            icon={<TrashIcon size={14} />}
            className="w-full"
            onClick={() => {
              if (
                window.confirm(
                  "Delete all of your incidents and conversations? This cannot be undone."
                )
              )
                onDeleteAll();
            }}
          >
            Delete all my incidents
          </Button>
        )}
      </div>
    </aside>
  );
}

// ── Create form ───────────────────────────────────────────────────────

const fieldClass =
  "w-full rounded-lg border border-kumo-line bg-kumo-base px-3 py-2 text-sm text-kumo-default focus:outline-none focus:ring-2 focus:ring-kumo-ring";

export function CreateIncidentForm({
  onCreate,
  onCancel
}: {
  onCreate: (draft: IncidentDraft) => Promise<string | null>;
  onCancel?: () => void;
}) {
  const [draft, setDraft] = useState<IncidentDraft>(EMPTY_DRAFT);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof IncidentDraft>(
    key: K,
    value: IncidentDraft[K]
  ) => setDraft((d) => ({ ...d, [key]: value }));

  return (
    <div className="flex-1 overflow-y-auto bg-kumo-elevated">
      <form
        className="max-w-xl mx-auto px-5 py-10"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(await onCreate(draft));
          setBusy(false);
        }}
      >
        <Surface className="rounded-xl ring ring-kumo-line p-6 space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-kumo-default">
              Open an incident
            </h2>
            <Text size="sm" variant="secondary">
              Describe what you are seeing. Use synthetic data only: no real
              customer data, credentials or internal hostnames.
            </Text>
          </div>
          <label className="block space-y-1">
            <Text size="sm" bold>
              Title
            </Text>
            <input
              className={fieldClass}
              value={draft.title}
              maxLength={FIELD_LIMITS.title}
              placeholder="Checkout returns 502 errors"
              onChange={(e) => set("title", e.target.value)}
              required
            />
          </label>
          <label className="block space-y-1">
            <Text size="sm" bold>
              Severity
            </Text>
            <select
              className={fieldClass}
              value={draft.severity}
              onChange={(e) =>
                set("severity", e.target.value as IncidentDraft["severity"])
              }
            >
              {SEVERITY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <Text size="sm" bold>
              Affected service or URL
            </Text>
            <input
              className={fieldClass}
              value={draft.target}
              maxLength={FIELD_LIMITS.target}
              placeholder="shop.example.com"
              onChange={(e) => set("target", e.target.value)}
              required
            />
          </label>
          <label className="block space-y-1">
            <Text size="sm" bold>
              What is happening?
            </Text>
            <textarea
              className={`${fieldClass} min-h-28`}
              value={draft.description}
              maxLength={FIELD_LIMITS.description}
              placeholder="Since 14:00 UTC about half of checkout requests fail with 502. No deploys today."
              onChange={(e) => set("description", e.target.value)}
              required
            />
          </label>
          {error && (
            <div role="alert" className="text-sm text-kumo-danger">
              {error}
            </div>
          )}
          <div className="flex gap-2 justify-end">
            {onCancel && (
              <Button variant="secondary" onClick={onCancel} disabled={busy}>
                Cancel
              </Button>
            )}
            <Button type="submit" variant="primary" disabled={busy}>
              {busy ? "Creating..." : "Create incident"}
            </Button>
          </div>
        </Surface>
      </form>
    </div>
  );
}

// ── Evidence (prompt entry 16) ────────────────────────────────────────

/** A finding as getIncident returns it, with the evidence ids it cites. */
export interface FindingView {
  at: number;
  summary: string;
  evidence: string;
  confidence: string;
  /** Absent only in data from before categories existed. */
  category?: FindingCategory;
  evidenceIds: string[];
}

/** One evidence id as a small button; shows the evidence when clicked. */
export function EvidenceChip({
  id,
  evidence,
  onSelect
}: {
  id: string;
  evidence: EvidenceView | undefined;
  onSelect: (id: string) => void;
}) {
  const kind = evidence ? evidenceKind(evidence) : null;
  return (
    <button
      type="button"
      onClick={() => onSelect(id)}
      title={
        evidence
          ? `${evidence.target}: ${kind}, ${measuredLabel(evidence.measuredAt)}`
          : id
      }
      className="inline-flex items-center gap-1 rounded-md border border-kumo-line bg-kumo-base px-2 py-0.5 font-mono text-xs text-kumo-default hover:bg-kumo-elevated"
    >
      {id}
      {kind && <span className="font-sans text-kumo-subtle">{kind}</span>}
    </button>
  );
}

/**
 * The incident's evidence, as stored by the app: every diagnostic run,
 * refused ones included, with its kind, time, origin and the message that
 * triggered it, and the findings with the evidence each one cites.
 */
export function EvidencePanel({
  evidence,
  findings,
  selectedId,
  onSelect,
  onClose
}: {
  evidence: EvidenceView[];
  findings: FindingView[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onClose: () => void;
}) {
  const byId = new Map(evidence.map((e) => [e.id, e]));
  return (
    <aside
      className="w-80 shrink-0 flex flex-col border-l border-kumo-line bg-kumo-base"
      aria-label="Evidence"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-kumo-line">
        <h2 className="text-sm font-semibold text-kumo-default">Evidence</h2>
        <Button variant="secondary" size="sm" onClick={onClose}>
          Close
        </Button>
      </div>
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        <section className="space-y-2">
          {evidence.length === 0 ? (
            <Text size="sm" variant="secondary">
              No diagnostics have run for this incident yet.
            </Text>
          ) : (
            [...evidence].reverse().map((e) => {
              const kind = evidenceKind(e);
              return (
                <Surface
                  key={e.id}
                  className={`rounded-lg px-3 py-2 ring ${
                    e.id === selectedId ? "ring-kumo-brand" : "ring-kumo-line"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-kumo-default">
                      {e.id}
                    </span>
                    <Badge variant={EVIDENCE_BADGE[kind]}>{kind}</Badge>
                    <Text size="xs" variant="secondary">
                      {e.tool.toUpperCase()}
                    </Text>
                  </div>
                  <div className="mt-1 break-all text-sm text-kumo-default">
                    {e.target}
                  </div>
                  <div className="mt-1 break-words text-xs text-kumo-subtle">
                    {evidenceSummary(e)}
                  </div>
                  <div className="mt-1 text-xs text-kumo-subtle">
                    Measured {measuredLabel(e.measuredAt)}
                    {e.durationMs !== null ? `, ${e.durationMs} ms` : ""} ·{" "}
                    {e.origin === "local_dev" ? "local dev" : "Cloudflare"}
                  </div>
                </Surface>
              );
            })
          )}
        </section>
        {findings.length > 0 && (
          <section className="space-y-2">
            <h3 className="text-xs font-semibold uppercase text-kumo-subtle">
              Findings
            </h3>
            {[...findings].reverse().map((f) => (
              <Surface
                key={`${f.at}-${f.summary}`}
                className="rounded-lg px-3 py-2 ring ring-kumo-line"
              >
                <div className="text-sm text-kumo-default">{f.summary}</div>
                <div className="mt-1 flex flex-wrap items-center gap-1">
                  <Badge variant={CATEGORY_BADGE[f.category ?? "observation"]}>
                    {CATEGORY_TEXT[f.category ?? "observation"]}
                  </Badge>
                  <Badge variant="secondary">{f.confidence} confidence</Badge>
                  {f.evidenceIds.map((id) => (
                    <EvidenceChip
                      key={id}
                      id={id}
                      evidence={byId.get(id)}
                      onSelect={onSelect}
                    />
                  ))}
                </div>
              </Surface>
            ))}
          </section>
        )}
      </div>
    </aside>
  );
}

// ── Facts, status and severity (Phase 4) ──────────────────────────────

const STATUS_ORDER: Status[] = [
  "investigating",
  "identified",
  "monitoring",
  "resolved"
];

/**
 * What only the user decides: status, severity, and the facts reports use
 * as given (impact, confirmed root cause, mitigation, resolution). The
 * assistant can propose a resolution but can never change these.
 */
export function FactsPanel({
  facts,
  status,
  severity,
  onSaveFacts,
  onSetStatus,
  onSetSeverity,
  onClose
}: {
  facts: IncidentFacts;
  status: Status;
  severity: Severity;
  onSaveFacts: (input: FactsInput) => Promise<string | null>;
  onSetStatus: (status: Status) => Promise<string | null>;
  onSetSeverity: (severity: Severity) => Promise<string | null>;
  onClose: () => void;
}) {
  const stored = factsDraft(facts);
  const [draft, setDraft] = useState<FactsDraft>(stored);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Reload the form when the stored facts change (after a save or a
  // refresh), adjusting state during render rather than in an effect.
  const storedKey = JSON.stringify(stored);
  const [loadedKey, setLoadedKey] = useState(storedKey);
  if (loadedKey !== storedKey) {
    setLoadedKey(storedKey);
    setDraft(stored);
  }

  const run = async (action: () => Promise<string | null>, done: string) => {
    setBusy(true);
    const error = await action();
    setMessage(error ?? done);
    setBusy(false);
  };

  return (
    <aside
      className="w-80 shrink-0 flex flex-col border-l border-kumo-line bg-kumo-base"
      aria-label="Incident facts"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-kumo-line">
        <h2 className="text-sm font-semibold text-kumo-default">
          Status and facts
        </h2>
        <Button variant="secondary" size="sm" onClick={onClose}>
          Close
        </Button>
      </div>
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        <Text size="xs" variant="secondary">
          Only you can change these. Reports use your facts as written and say
          &quot;Unknown&quot; where a field is empty. Use synthetic data only.
        </Text>
        <div className="grid grid-cols-2 gap-2">
          <label className="block space-y-1">
            <Text size="xs" bold>
              Status
            </Text>
            <select
              className={fieldClass}
              value={status}
              disabled={busy}
              onChange={(e) => {
                const next = e.target.value as Status;
                void run(() => onSetStatus(next), "Status saved.");
              }}
            >
              {STATUS_ORDER.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <Text size="xs" bold>
              Severity
            </Text>
            <select
              className={fieldClass}
              value={severity}
              disabled={busy}
              onChange={(e) => {
                const next = e.target.value as Severity;
                void run(() => onSetSeverity(next), "Severity saved.");
              }}
            >
              {SEVERITY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.value}
                </option>
              ))}
            </select>
          </label>
        </div>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            const result = changedFacts(draft, stored);
            if (!result.ok) {
              setMessage(result.error);
              return;
            }
            if (Object.keys(result.input).length === 0) {
              setMessage("Nothing changed.");
              return;
            }
            void run(() => onSaveFacts(result.input), "Facts saved.");
          }}
        >
          {FACT_FORM.map(({ field, label, hint }) => (
            <label key={field} className="block space-y-1">
              <Text size="xs" bold>
                {label}
              </Text>
              <textarea
                className={`${fieldClass} min-h-16`}
                value={draft[field]}
                maxLength={FIELD_LIMITS.fact}
                placeholder={hint}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, [field]: e.target.value }))
                }
              />
            </label>
          ))}
          {message && (
            <output className="block text-xs text-kumo-subtle">
              {message}
            </output>
          )}
          <div className="flex justify-end">
            <Button type="submit" variant="primary" size="sm" disabled={busy}>
              Save facts
            </Button>
          </div>
        </form>
      </div>
    </aside>
  );
}

// ── Report panel ──────────────────────────────────────────────────────

/** Saves text as a file in the browser; nothing is sent to the server. */
function downloadText(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

const DOC_TEXT = {
  report: {
    heading: "Incident report",
    generate: "Generate report",
    done: "Report generated.",
    intro:
      "Facts, timeline, evidence and findings are written by code from this incident's record and your facts: nothing is guessed, and empty facts show as unknown. When AI is available, a short narrative, questions, recommendations and follow-up work are added as an AI-assisted draft that code checks first. Each session can make 3 AI drafts a day; after that, documents are built by code only. The newest 5 versions are kept."
  },
  runbook: {
    heading: "Runbook",
    generate: "Generate runbook",
    done: "Runbook generated.",
    intro:
      "A reusable troubleshooting runbook from this investigation, labelled as an AI-assisted draft that needs engineering review. Code builds the symptoms, read-only checks and references; the AI draft adds steps and guidance, and code removes anything unsafe or unsupported. Commands are only shown, never run. Each session can make 3 AI drafts a day; the newest 5 versions are kept."
  }
} as const;

/** Report and runbook panel: generate, preview as text, copy, download. */
export function ReportPanel({
  kind = "report",
  report,
  onGenerate,
  onClose
}: {
  kind?: "report" | "runbook";
  report: IncidentReport | Runbook | null;
  onGenerate: () => Promise<string | null>;
  onClose: () => void;
}) {
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const text = DOC_TEXT[kind];
  const markdown = !report
    ? null
    : report.schema === "opspilot.runbook"
      ? runbookToMarkdown(report)
      : reportToMarkdown(report);

  const generate = async () => {
    setBusy(true);
    setMessage(
      kind === "report"
        ? "Generating the report..."
        : "Generating the runbook..."
    );
    const error = await onGenerate();
    setMessage(error ?? text.done);
    setBusy(false);
  };

  return (
    <aside
      className="w-[28rem] shrink-0 flex flex-col border-l border-kumo-line bg-kumo-base"
      aria-label={text.heading}
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-kumo-line">
        <h2 className="text-sm font-semibold text-kumo-default">
          {text.heading}
          {report && (
            <span className="ml-2 font-normal text-kumo-subtle">
              version {report.version}
            </span>
          )}
        </h2>
        <Button variant="secondary" size="sm" onClick={onClose}>
          Close
        </Button>
      </div>
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        <Text size="xs" variant="secondary">
          {text.intro}
        </Text>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="primary"
            size="sm"
            disabled={busy}
            onClick={() => void generate()}
          >
            {report ? "Regenerate" : text.generate}
          </Button>
          {report && markdown && (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  navigator.clipboard
                    .writeText(markdown)
                    .then(() => setMessage("Markdown copied."))
                    .catch(() => setMessage("Could not copy. Use download."));
                }}
              >
                Copy Markdown
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  downloadText(
                    reportFileName(report, "md"),
                    markdown,
                    "text/markdown"
                  )
                }
              >
                Download .md
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  downloadText(
                    reportFileName(report, "json"),
                    documentToJson(report),
                    "application/json"
                  )
                }
              >
                Download .json
              </Button>
            </>
          )}
        </div>
        {message && (
          <output className="block text-xs text-kumo-subtle">{message}</output>
        )}
        {markdown ? (
          <pre className="whitespace-pre-wrap break-words text-xs leading-relaxed text-kumo-default bg-kumo-elevated rounded-md p-3 border border-kumo-line">
            {markdown}
          </pre>
        ) : (
          <Text size="xs" variant="secondary">
            Nothing generated yet.
          </Text>
        )}
      </div>
    </aside>
  );
}
