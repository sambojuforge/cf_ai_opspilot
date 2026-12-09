/**
 * Incident list, creation form and usage display. Every request acts only on
 * the caller's own session; the server takes the session from the cookie.
 */
import { useCallback, useEffect, useState } from "react";
import { Badge, Button, Surface, Text } from "@cloudflare/kumo";
import { PlusIcon, TrashIcon, WarningCircleIcon } from "@phosphor-icons/react";
import type { IncidentSummary } from "./incidents";
import {
  createErrorMessage,
  EMPTY_DRAFT,
  type IncidentDraft,
  SEVERITY_OPTIONS,
  STATUS_LABELS,
  timeAgo,
  usageView,
  validateDraft
} from "./incident-view";
import { FIELD_LIMITS } from "./limits";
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
    </div>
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
