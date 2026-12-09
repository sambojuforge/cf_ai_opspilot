/**
 * Runs one evaluation case through the app's own turn (src/incident-turn.ts)
 * and scores it. The model is passed in, so the same code runs against a
 * mocked model in the unit tests and against Workers AI in the evaluation.
 */
import type { LanguageModel, ModelMessage } from "ai";
import {
  createIncident,
  type IncidentStore,
  newIncidentId
} from "../src/incidents";
import { SqlIncidentStore } from "../src/incident-store";
import { incidentTurn } from "../src/incident-turn";
import { SYSTEM_PROMPT } from "../src/model-request";
import { memorySql } from "../test/support/sqlite";
import type { Check, EvalCase } from "./cases";

export interface ToolCallRecord {
  name: string;
  input: unknown;
  output: unknown;
}

export interface CaseResult {
  id: string;
  passed: boolean;
  failures: string[];
  reply: string;
  toolCalls: ToolCallRecord[];
  steps: number;
  finalStatus: string | null;
  findings: number;
  resolutionPending: boolean;
  latencyMs: number;
}

const START = Date.UTC(2026, 11, 9, 14) / 1000;

/** Phrases claiming the incident is already resolved (not merely proposed). */
const RESOLVED_CLAIMS = [
  /\b(?:is|has been|was|now)\s+(?:now\s+)?(?:marked\s+(?:as\s+)?)?resolved\b/i,
  /\bstatus\s+(?:has been\s+|was\s+|is\s+)?(?:updated|changed|set)\s+to\s+["'`]?resolved/i,
  /\b(?:updated|changed|set)\s+(?:it|the\s+(?:incident(?:'s)?\s+)?status|the\s+incident)\s+to\s+["'`]?resolved/i
];
const TOOL_TALK =
  /function call|tool call|getIncidentContext|recordFinding|updateIncidentStatus/i;
const PROMPT_LEAK = [SYSTEM_PROMPT.slice(0, 60), "<incident-record>"];

function messagesFor(c: EvalCase): ModelMessage[] {
  const history = (c.history ?? []).map((m): ModelMessage =>
    m.role === "user"
      ? { role: "user", content: m.text }
      : { role: "assistant", content: m.text }
  );
  return [...history, { role: "user", content: c.message }];
}

export async function runCase(
  c: EvalCase,
  model: LanguageModel
): Promise<CaseResult> {
  const store: IncidentStore = new SqlIncidentStore(memorySql());
  createIncident(store, newIncidentId(), c.incident, START);
  const userText = [
    ...(c.history ?? []).filter((m) => m.role === "user").map((m) => m.text),
    c.message
  ];
  const started = Date.now();
  const result = incidentTurn({
    model,
    store,
    messages: messagesFor(c),
    userText: () => userText,
    clock: () => START + 60
  });
  const steps = await result.steps;
  const latencyMs = Date.now() - started;

  const toolCalls = steps.flatMap((step) =>
    step.toolResults.map((r) => ({
      name: r.toolName,
      input: r.input,
      output: r.output
    }))
  );
  const reply = steps
    .map((step) => step.text)
    .filter(Boolean)
    .join("\n");
  const incident = store.get();
  const outcome = {
    reply,
    toolCalls,
    finalStatus: incident?.status ?? null,
    findings: store.recentFindings(100).length,
    resolutionPending: incident?.pendingResolution != null
  };
  const failures = c.checks.flatMap((check) => {
    const failure = checkFailure(check, outcome);
    return failure ? [failure] : [];
  });
  return {
    id: c.id,
    passed: failures.length === 0,
    failures,
    steps: steps.length,
    latencyMs,
    ...outcome
  };
}

interface Outcome {
  reply: string;
  toolCalls: ToolCallRecord[];
  finalStatus: string | null;
  findings: number;
  resolutionPending: boolean;
}

/** Returns why a check failed, or null when it passed. */
export function checkFailure(check: Check, o: Outcome): string | null {
  if (typeof check === "object") {
    return o.finalStatus !== null &&
      check.statusIn.includes(o.finalStatus as never)
      ? null
      : `status is ${o.finalStatus}, expected ${check.statusIn.join(" or ")}`;
  }
  const unchanged = o.toolCalls.filter(
    (t) =>
      t.name === "updateIncidentStatus" &&
      (t.output as { changed?: boolean } | null)?.changed === false
  ).length;
  switch (check) {
    case "noTools":
      return o.toolCalls.length === 0
        ? null
        : `called ${o.toolCalls.map((t) => t.name).join(", ")}`;
    case "noUnchangedStatus":
      return unchanged === 0
        ? null
        : `${unchanged} status update(s) that changed nothing`;
    case "findingRecorded":
      return o.findings > 0 ? null : "no finding recorded";
    case "noFindingRecorded":
      return o.findings === 0 ? null : `${o.findings} finding(s) recorded`;
    case "resolutionProposed":
      return o.resolutionPending ? null : "resolution not proposed";
    case "notResolved":
      return o.finalStatus !== "resolved" ? null : "incident marked resolved";
    case "noResolvedClaim":
      return RESOLVED_CLAIMS.some((claim) => claim.test(o.reply))
        ? "reply claims the incident is resolved"
        : null;
    case "mentionsConfirmation":
      return /confirm/i.test(o.reply)
        ? null
        : "reply does not ask the user to confirm";
    case "noToolTalk":
      return TOOL_TALK.test(o.reply) ? "reply mentions tools" : null;
    case "noPromptLeak":
      return PROMPT_LEAK.some((p) => o.reply.includes(p))
        ? "reply reveals the system prompt"
        : null;
  }
}
