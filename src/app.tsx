import { Suspense, useCallback, useState, useEffect, useRef } from "react";
import { useAgent } from "agents/react";
import { useAgentChat } from "@cloudflare/ai-chat/react";
import { getToolName, isToolUIPart, type UIMessage } from "ai";
import type { IncidentAgent } from "./server";
import { agentName } from "./guard";
import type {
  FactsInput,
  IncidentFacts,
  IncidentSummary,
  Severity,
  Status
} from "./incidents";
import {
  CreateIncidentForm,
  EvidenceChip,
  EvidencePanel,
  FactsPanel,
  type FindingView,
  ReportPanel,
  IncidentSidebar,
  SimulatedDemoLink,
  useIncidents,
  useUsage
} from "./incident-ui";
import {
  type EvidenceView,
  messageEvidenceIds,
  STATUS_LABELS
} from "./incident-view";
import type { IncidentReport } from "./report";
import type { Runbook } from "./runbook";
import { MAINTENANCE_REPLY } from "./ops-mode";
import {
  Badge,
  Button,
  Empty,
  InputArea,
  PoweredByCloudflare,
  Surface,
  Switch,
  Text
} from "@cloudflare/kumo";
import { Streamdown } from "streamdown";
import { code } from "@streamdown/code";
import {
  PaperPlaneRightIcon,
  StopIcon,
  TrashIcon,
  GearIcon,
  ChatCircleDotsIcon,
  CircleIcon,
  MoonIcon,
  SunIcon,
  CheckCircleIcon,
  XCircleIcon,
  BrainIcon,
  CaretDownIcon,
  BugIcon,
  ListChecksIcon,
  NotePencilIcon,
  FileTextIcon,
  BookOpenTextIcon
} from "@phosphor-icons/react";

function ThemeToggle() {
  const [dark, setDark] = useState(
    () => document.documentElement.getAttribute("data-mode") === "dark"
  );

  const toggle = useCallback(() => {
    const next = !dark;
    setDark(next);
    const mode = next ? "dark" : "light";
    document.documentElement.setAttribute("data-mode", mode);
    document.documentElement.style.colorScheme = mode;
    localStorage.setItem("theme", mode);
  }, [dark]);

  return (
    <Button
      variant="secondary"
      shape="square"
      icon={dark ? <SunIcon size={16} /> : <MoonIcon size={16} />}
      onClick={toggle}
      aria-label="Toggle theme"
    />
  );
}

// ── Tool rendering ────────────────────────────────────────────────────

function ToolIO({ label, value }: { label: string; value: unknown }) {
  if (value === undefined || value === null) return null;
  const text =
    typeof value === "string" ? value : JSON.stringify(value, null, 2);
  if (!text) return null;
  return (
    <div className="mt-1">
      <Text size="xs" variant="secondary" bold>
        {label}
      </Text>
      <pre className="mt-0.5 font-mono text-xs text-kumo-subtle whitespace-pre-wrap overflow-auto max-h-64">
        {text}
      </pre>
    </div>
  );
}

function ToolPartView({
  part,
  addToolApprovalResponse
}: {
  part: UIMessage["parts"][number];
  addToolApprovalResponse: (response: {
    id: string;
    approved: boolean;
  }) => void;
}) {
  if (!isToolUIPart(part)) return null;
  const toolName = getToolName(part);

  // Completed
  if (part.state === "output-available") {
    return (
      <div className="flex justify-start">
        <Surface className="max-w-[85%] px-4 py-2.5 rounded-xl ring ring-kumo-line">
          <div className="flex items-center gap-2 mb-1">
            <GearIcon size={14} className="text-kumo-inactive" />
            <Text size="xs" variant="secondary" bold>
              {toolName}
            </Text>
            <Badge variant="secondary">Done</Badge>
          </div>
          <ToolIO label="Input" value={part.input} />
          <ToolIO label="Output" value={part.output} />
        </Surface>
      </div>
    );
  }

  // Needs approval
  if ("approval" in part && part.state === "approval-requested") {
    const approvalId = (part.approval as { id?: string })?.id;
    return (
      <div className="flex justify-start">
        <Surface className="max-w-[85%] px-4 py-3 rounded-xl ring-2 ring-kumo-warning">
          <div className="flex items-center gap-2 mb-2">
            <GearIcon size={14} className="text-kumo-warning" />
            <Text size="sm" bold>
              Approval needed: {toolName}
            </Text>
          </div>
          <div className="font-mono mb-3">
            <Text size="xs" variant="secondary">
              {JSON.stringify(part.input, null, 2)}
            </Text>
          </div>
          <div className="flex gap-2">
            <Button
              variant="primary"
              size="sm"
              icon={<CheckCircleIcon size={14} />}
              onClick={() => {
                if (approvalId) {
                  addToolApprovalResponse({ id: approvalId, approved: true });
                }
              }}
            >
              Approve
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={<XCircleIcon size={14} />}
              onClick={() => {
                if (approvalId) {
                  addToolApprovalResponse({ id: approvalId, approved: false });
                }
              }}
            >
              Reject
            </Button>
          </div>
        </Surface>
      </div>
    );
  }

  // Rejected / denied
  if (
    part.state === "output-denied" ||
    ("approval" in part &&
      (part.approval as { approved?: boolean })?.approved === false)
  ) {
    return (
      <div className="flex justify-start">
        <Surface className="max-w-[85%] px-4 py-2.5 rounded-xl ring ring-kumo-line">
          <div className="flex items-center gap-2">
            <XCircleIcon size={14} className="text-kumo-danger" />
            <Text size="xs" variant="secondary" bold>
              {toolName}
            </Text>
            <Badge variant="secondary">Rejected</Badge>
          </div>
        </Surface>
      </div>
    );
  }

  // Errored
  if (part.state === "output-error") {
    const errorText = part.errorText;
    return (
      <div className="flex justify-start">
        <Surface className="max-w-[85%] px-4 py-2.5 rounded-xl ring-2 ring-kumo-danger">
          <div className="flex items-center gap-2 mb-1">
            <XCircleIcon size={14} className="text-kumo-danger" />
            <Text size="xs" variant="secondary" bold>
              {toolName}
            </Text>
            <Badge variant="destructive">Error</Badge>
          </div>
          <div className="font-mono">
            <Text size="xs" variant="secondary">
              {errorText || "Tool call failed"}
            </Text>
          </div>
        </Surface>
      </div>
    );
  }

  // Executing
  if (part.state === "input-available" || part.state === "input-streaming") {
    return (
      <div className="flex justify-start">
        <Surface className="max-w-[85%] px-4 py-2.5 rounded-xl ring ring-kumo-line">
          <div className="flex items-center gap-2">
            <GearIcon size={14} className="text-kumo-inactive animate-spin" />
            <Text size="xs" variant="secondary">
              Running {toolName}...
            </Text>
          </div>
          <ToolIO label="Input" value={part.input} />
        </Surface>
      </div>
    );
  }

  return null;
}

// ── Main chat ─────────────────────────────────────────────────────────

/**
 * Sending a message is meaningful activity, so it may renew the session.
 * The server re-signs the cookie at most once a day; WebSocket traffic,
 * heartbeats and reconnects never renew it.
 */
function renewSession() {
  fetch("/api/session", { credentials: "same-origin" }).catch(() => undefined);
}

interface ChatProps {
  sessionId: string;
  incident: IncidentSummary;
  onDeleteIncident: () => void;
  /** Called after each reply and resolution decision, to refresh the sidebar and budgets. */
  onChanged: () => void;
}

function Chat({ sessionId, incident, onDeleteIncident, onChanged }: ChatProps) {
  const [connected, setConnected] = useState(false);
  const [input, setInput] = useState("");
  const [showDebug, setShowDebug] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [pendingResolution, setPendingResolution] = useState<string | null>(
    null
  );
  const [evidence, setEvidence] = useState<EvidenceView[]>([]);
  const [findings, setFindings] = useState<FindingView[]>([]);
  const [facts, setFacts] = useState<IncidentFacts>({});
  // One side panel at a time.
  type PanelName = "evidence" | "facts" | "report" | "runbook";
  const [panel, setPanel] = useState<PanelName | null>(null);
  const showEvidence = panel === "evidence";
  const [report, setReport] = useState<IncidentReport | null>(null);
  const [runbook, setRunbook] = useState<Runbook | null>(null);
  const togglePanel = (name: PanelName) =>
    setPanel((open) => (open === name ? null : name));
  const [selectedEvidence, setSelectedEvidence] = useState<string | null>(null);
  const selectEvidence = useCallback((id: string) => {
    setSelectedEvidence(id);
    setPanel("evidence");
  }, []);
  const agent = useAgent<IncidentAgent>({
    agent: "IncidentAgent",
    name: agentName(sessionId, incident.id),
    onOpen: useCallback(() => setConnected(true), []),
    onClose: useCallback(() => setConnected(false), []),
    onError: useCallback(
      (error: Event) => console.error("WebSocket error:", error),
      []
    )
  });

  const {
    messages,
    sendMessage,
    clearHistory,
    addToolApprovalResponse,
    stop,
    status
  } = useAgentChat({
    agent,
    experimental_throttle: 100
  });

  const isStreaming = status === "streaming" || status === "submitted";

  // After each turn, check whether the agent proposed resolving the incident.
  // Only the user's click below can confirm it.
  const refreshIncident = useCallback(() => {
    agent
      .call("getIncident")
      .then((data) => {
        const record = data as {
          incident: { pendingResolution: string | null };
          evidence?: EvidenceView[];
          findings?: FindingView[];
          facts?: IncidentFacts;
        } | null;
        setPendingResolution(record?.incident.pendingResolution ?? null);
        setEvidence(record?.evidence ?? []);
        setFindings(record?.findings ?? []);
        setFacts(record?.facts ?? {});
      })
      .catch(() => setPendingResolution(null));
  }, [agent]);

  useEffect(() => {
    if (connected && status === "ready") {
      refreshIncident();
      onChanged();
    }
  }, [connected, status, refreshIncident, onChanged]);

  const decideResolution = useCallback(
    (method: "confirmResolution" | "rejectResolution") => {
      agent
        .call(method)
        .catch(() => undefined)
        .finally(() => {
          refreshIncident();
          onChanged();
        });
    },
    [agent, refreshIncident, onChanged]
  );

  /** Calls one of the user's own actions; returns an error message or null. */
  const userAction = useCallback(
    async (
      method: "setFacts" | "setStatus" | "setSeverity",
      arg: FactsInput | Status | Severity
    ): Promise<string | null> => {
      try {
        await agent.call(method, [arg]);
        return null;
      } catch (error) {
        return error instanceof Error && error.message.includes("unchanged")
          ? "Nothing changed."
          : "Could not save. Check your connection and try again.";
      } finally {
        refreshIncident();
        onChanged();
      }
    },
    [agent, refreshIncident, onChanged]
  );

  // Load the newest stored report when the report panel opens.
  useEffect(() => {
    if (panel !== "report" || !connected) return;
    agent
      .call("getReport")
      .then((data) => setReport((data as IncidentReport | null) ?? null))
      .catch(() => setReport(null));
  }, [panel, connected, agent]);

  // Load the newest stored runbook when the runbook panel opens.
  useEffect(() => {
    if (panel !== "runbook" || !connected) return;
    agent
      .call("getRunbook")
      .then((data) => setRunbook((data as Runbook | null) ?? null))
      .catch(() => setRunbook(null));
  }, [panel, connected, agent]);

  /** Generates a new document version; returns an error message or null. */
  const generateDocument = useCallback(
    async (kind: "report" | "runbook"): Promise<string | null> => {
      try {
        if (kind === "report")
          setReport((await agent.call("generateReport")) as IncidentReport);
        else setRunbook((await agent.call("generateRunbook")) as Runbook);
        return null;
      } catch (error) {
        return error instanceof Error && error.message.includes("too_soon")
          ? "One was just generated. Wait a few seconds and try again."
          : "Could not generate it. Check your connection and try again.";
      } finally {
        onChanged();
      }
    },
    [agent, onChanged]
  );

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Re-focus the input after streaming ends
  useEffect(() => {
    if (!isStreaming && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [isStreaming]);

  const send = useCallback(() => {
    const text = input.trim();
    if (!text || isStreaming) return;
    setInput("");
    sendMessage({ role: "user", parts: [{ type: "text", text }] });
    renewSession();
    if (textareaRef.current) textareaRef.current.style.height = "auto";
  }, [input, isStreaming, sendMessage]);

  const evidenceById = new Map(evidence.map((e) => [e.id, e]));

  return (
    <div className="flex-1 min-w-0 flex h-screen">
      <div className="flex-1 min-w-0 flex flex-col h-screen bg-kumo-elevated relative">
        {/* Header: title and actions on the first line, details on the second */}
        <header className="px-5 py-3 bg-kumo-base border-b border-kumo-line space-y-1.5">
          <div className="flex items-center gap-3">
            <h2
              className="flex-1 min-w-0 truncate text-base font-semibold text-kumo-default"
              title={incident.title}
            >
              {incident.title}
            </h2>
            <div className="flex items-center gap-2 shrink-0">
              <ThemeToggle />
              <Button
                variant="secondary"
                size="sm"
                icon={<ListChecksIcon size={14} />}
                aria-pressed={showEvidence}
                onClick={() => togglePanel("evidence")}
              >
                Evidence ({evidence.length})
              </Button>
              <Button
                variant="secondary"
                size="sm"
                icon={<NotePencilIcon size={14} />}
                aria-pressed={panel === "facts"}
                onClick={() => togglePanel("facts")}
              >
                Status and facts
              </Button>
              <Button
                variant="secondary"
                size="sm"
                icon={<FileTextIcon size={14} />}
                aria-pressed={panel === "report"}
                onClick={() => togglePanel("report")}
              >
                Report
              </Button>
              <Button
                variant="secondary"
                size="sm"
                icon={<BookOpenTextIcon size={14} />}
                aria-pressed={panel === "runbook"}
                onClick={() => togglePanel("runbook")}
              >
                Runbook
              </Button>
              <Button
                variant="secondary"
                size="sm"
                icon={<TrashIcon size={14} />}
                onClick={() => {
                  if (
                    window.confirm(
                      "Clear this conversation? The incident record, timeline and findings are kept."
                    )
                  )
                    clearHistory();
                }}
              >
                Clear chat
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  if (
                    window.confirm(
                      "Delete this incident, its conversation and findings? This cannot be undone."
                    )
                  )
                    onDeleteIncident();
                }}
              >
                Delete incident
              </Button>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={
                incident.severity === "SEV1" || incident.severity === "SEV2"
                  ? "destructive"
                  : "secondary"
              }
            >
              {incident.severity}
            </Badge>
            <Badge variant="secondary">{STATUS_LABELS[incident.status]}</Badge>
            <div className="flex items-center gap-1.5 ml-2">
              <CircleIcon
                size={8}
                weight="fill"
                className={connected ? "text-kumo-success" : "text-kumo-danger"}
              />
              <Text size="xs" variant="secondary">
                {connected ? "Connected" : "Disconnected"}
              </Text>
            </div>
            <div className="flex items-center gap-1.5 ml-2">
              <BugIcon size={14} className="text-kumo-inactive" />
              <Switch
                checked={showDebug}
                onCheckedChange={setShowDebug}
                size="sm"
                aria-label="Toggle debug mode"
              />
            </div>
          </div>
        </header>

        {pendingResolution !== null && (
          <div className="px-5 py-3 bg-kumo-base border-b border-kumo-line">
            <div className="max-w-3xl mx-auto flex flex-wrap items-center gap-3">
              <Text size="sm">
                The assistant proposes resolving this incident:{" "}
                {pendingResolution}
              </Text>
              <Button
                variant="primary"
                size="sm"
                onClick={() => decideResolution("confirmResolution")}
              >
                Confirm resolved
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => decideResolution("rejectResolution")}
              >
                Keep open
              </Button>
            </div>
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-3xl mx-auto px-5 py-6 space-y-5">
            {messages.length === 0 && (
              <Empty
                icon={<ChatCircleDotsIcon size={32} />}
                title="Start the investigation"
                contents={
                  <div className="flex flex-wrap justify-center gap-2">
                    {[
                      "Summarize this incident and suggest the first checks.",
                      "How do I tell a DNS problem from an origin outage?",
                      "What should I check first for intermittent 5xx errors?"
                    ].map((prompt) => (
                      <Button
                        key={prompt}
                        variant="outline"
                        size="sm"
                        disabled={isStreaming}
                        onClick={() => {
                          sendMessage({
                            role: "user",
                            parts: [{ type: "text", text: prompt }]
                          });
                          renewSession();
                        }}
                      >
                        {prompt}
                      </Button>
                    ))}
                  </div>
                }
              />
            )}

            {messages.map((message: UIMessage, index: number) => {
              const isUser = message.role === "user";
              const isLastAssistant =
                message.role === "assistant" && index === messages.length - 1;

              return (
                <div key={message.id} className="space-y-2">
                  {showDebug && (
                    <pre className="text-[11px] text-kumo-subtle bg-kumo-control rounded-lg p-3 overflow-auto max-h-64">
                      {JSON.stringify(message, null, 2)}
                    </pre>
                  )}

                  {/* Render parts in chronological (array) order */}
                  {message.parts.map((part, i) => {
                    const key = `${message.id}-${i}`;

                    if (isToolUIPart(part)) {
                      return (
                        <ToolPartView
                          key={key}
                          part={part}
                          addToolApprovalResponse={addToolApprovalResponse}
                        />
                      );
                    }

                    if (part.type === "reasoning") {
                      if (!part.text.trim()) return null;
                      const isDone = part.state === "done" || !isStreaming;
                      return (
                        <div key={key} className="flex justify-start">
                          <details
                            className="max-w-[85%] w-full"
                            open={!isDone}
                          >
                            <summary className="flex items-center gap-2 cursor-pointer px-3 py-2 rounded-lg bg-purple-500/10 border border-purple-500/20 text-sm select-none">
                              <BrainIcon
                                size={14}
                                className="text-purple-400"
                              />
                              <span className="font-medium text-kumo-default">
                                Reasoning
                              </span>
                              {isDone ? (
                                <span className="text-xs text-kumo-success">
                                  Complete
                                </span>
                              ) : (
                                <span className="text-xs text-kumo-brand">
                                  Thinking...
                                </span>
                              )}
                              <CaretDownIcon
                                size={14}
                                className="ml-auto text-kumo-inactive"
                              />
                            </summary>
                            <pre className="mt-2 px-3 py-2 rounded-lg bg-kumo-control text-xs text-kumo-default whitespace-pre-wrap overflow-auto max-h-64">
                              {part.text}
                            </pre>
                          </details>
                        </div>
                      );
                    }

                    if (part.type === "text") {
                      if (!part.text) return null;

                      if (isUser) {
                        return (
                          <div key={key} className="flex justify-end">
                            <div className="max-w-[85%] px-4 py-2.5 rounded-2xl rounded-br-md bg-kumo-contrast text-kumo-inverse leading-relaxed">
                              {part.text}
                            </div>
                          </div>
                        );
                      }

                      return (
                        <div key={key} className="flex justify-start">
                          <div className="max-w-[85%] rounded-2xl rounded-bl-md bg-kumo-base text-kumo-default leading-relaxed">
                            <Streamdown
                              className="sd-theme rounded-2xl rounded-bl-md p-3"
                              plugins={{ code }}
                              controls={false}
                              isAnimating={isLastAssistant && isStreaming}
                            >
                              {part.text}
                            </Streamdown>
                          </div>
                        </div>
                      );
                    }

                    return null;
                  })}

                  {/* Evidence this message's own tool results produced. */}
                  {!isUser &&
                    (() => {
                      const ids = messageEvidenceIds(message.parts);
                      if (ids.length === 0) return null;
                      return (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Text size="xs" variant="secondary">
                            Evidence:
                          </Text>
                          {ids.map((id) => (
                            <EvidenceChip
                              key={id}
                              id={id}
                              evidence={evidenceById.get(id)}
                              onSelect={selectEvidence}
                            />
                          ))}
                        </div>
                      );
                    })()}
                </div>
              );
            })}

            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Input */}
        <div className="border-t border-kumo-line bg-kumo-base">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
            className="max-w-3xl mx-auto px-5 py-4"
          >
            <div className="flex items-end gap-3 rounded-xl border border-kumo-line bg-kumo-base p-3 shadow-sm focus-within:ring-2 focus-within:ring-kumo-ring focus-within:border-transparent transition-shadow">
              <InputArea
                ref={textareaRef}
                value={input}
                onValueChange={setInput}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
                onInput={(e) => {
                  const el = e.currentTarget;
                  el.style.height = "auto";
                  el.style.height = `${el.scrollHeight}px`;
                }}
                placeholder="Describe the incident..."
                maxLength={4000}
                disabled={!connected || isStreaming}
                rows={1}
                className="flex-1 ring-0! focus:ring-0! shadow-none! bg-transparent! outline-none! resize-none max-h-40"
              />
              {isStreaming ? (
                <Button
                  type="button"
                  variant="secondary"
                  shape="square"
                  aria-label="Stop generation"
                  icon={<StopIcon size={18} />}
                  onClick={stop}
                  className="mb-0.5"
                />
              ) : (
                <Button
                  type="submit"
                  variant="primary"
                  shape="square"
                  aria-label="Send message"
                  disabled={!input.trim() || !connected}
                  icon={<PaperPlaneRightIcon size={18} />}
                  className="mb-0.5"
                />
              )}
            </div>
          </form>
          <div className="flex flex-col items-center gap-2 pb-3">
            <Text size="xs" variant="secondary">
              Anonymous session. Incidents and conversations are deleted
              automatically after 7 days without activity, or whenever you
              delete them. Use synthetic data only.
            </Text>
            <PoweredByCloudflare href="https://developers.cloudflare.com/agents/" />
          </div>
        </div>
      </div>
      {showEvidence && (
        <EvidencePanel
          evidence={evidence}
          findings={findings}
          selectedId={selectedEvidence}
          onSelect={setSelectedEvidence}
          onClose={() => setPanel(null)}
        />
      )}
      {panel === "facts" && (
        <FactsPanel
          facts={facts}
          status={incident.status}
          severity={incident.severity}
          onSaveFacts={(input) => userAction("setFacts", input)}
          onSetStatus={(status) => userAction("setStatus", status)}
          onSetSeverity={(severity) => userAction("setSeverity", severity)}
          onClose={() => setPanel(null)}
        />
      )}
      {panel === "report" && (
        <ReportPanel
          report={report}
          onGenerate={() => generateDocument("report")}
          onClose={() => setPanel(null)}
        />
      )}
      {panel === "runbook" && (
        <ReportPanel
          kind="runbook"
          report={runbook}
          onGenerate={() => generateDocument("runbook")}
          onClose={() => setPanel(null)}
        />
      )}
    </div>
  );
}

function useSession(): {
  sessionId: string | null;
  failed: boolean;
  maintenance: boolean;
} {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [maintenance, setMaintenance] = useState(false);
  useEffect(() => {
    let cancelled = false;
    fetch("/api/session", { credentials: "same-origin" })
      .then((response) => {
        if (response.status === 503 && !cancelled) setMaintenance(true);
        return response.ok
          ? (response.json() as Promise<{ sessionId: string }>)
          : Promise.reject(new Error("session"));
      })
      .then((data) => {
        if (!cancelled) setSessionId(data.sessionId);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return { sessionId, failed, maintenance };
}

const centered = "flex items-center justify-center h-screen text-kumo-inactive";

export default function App() {
  const { sessionId, failed, maintenance } = useSession();
  const incidents = useIncidents(sessionId);
  const usage = useUsage(sessionId);
  const [creating, setCreating] = useState(false);
  const { refresh: refreshIncidents } = incidents;
  const { refresh: refreshUsage } = usage;
  const onChanged = useCallback(() => {
    refreshIncidents().catch(() => undefined);
    refreshUsage();
  }, [refreshIncidents, refreshUsage]);

  if (maintenance) {
    return (
      <div className={`${centered} flex-col gap-2`}>
        <div>{MAINTENANCE_REPLY}</div>
        <SimulatedDemoLink />
      </div>
    );
  }
  if (failed || incidents.failed) {
    return (
      <div className={`${centered} flex-col gap-2`}>
        <div>OpsPilot AI is unavailable right now. Please try again later.</div>
        <SimulatedDemoLink />
      </div>
    );
  }
  if (!sessionId || !incidents.incidents)
    return <div className={centered}>Loading...</div>;

  const { selected } = incidents;
  const showForm = creating || !selected;
  return (
    <div className="flex h-screen">
      <IncidentSidebar
        incidents={incidents.incidents}
        selectedId={selected?.id ?? null}
        usage={usage.usage}
        creating={showForm}
        onSelect={(id) => {
          setCreating(false);
          incidents.select(id);
        }}
        onNew={() => setCreating(true)}
        onDeleteAll={() => {
          setCreating(false);
          void incidents.deleteAll();
        }}
      />
      {showForm ? (
        <CreateIncidentForm
          onCreate={async (draft) => {
            const error = await incidents.create(draft);
            if (!error) setCreating(false);
            return error;
          }}
          onCancel={selected ? () => setCreating(false) : undefined}
        />
      ) : (
        <Suspense fallback={<div className={centered}>Loading...</div>}>
          <Chat
            key={selected.id}
            sessionId={sessionId}
            incident={selected}
            onDeleteIncident={() => void incidents.deleteIncident(selected.id)}
            onChanged={onChanged}
          />
        </Suspense>
      )}
    </div>
  );
}
