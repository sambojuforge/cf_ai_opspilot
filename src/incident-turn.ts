/**
 * One chat turn for an incident: the gated model, the system prompt with the
 * incident record, the incident tools and the usage caps. Shared by the
 * IncidentAgent and the model evaluation (eval/), so the evaluation measures
 * exactly what the app runs. Has no Workers runtime imports, so it also runs
 * in Node.
 */
import {
  type LanguageModel,
  type ModelMessage,
  stepCountIs,
  streamText,
  type UIMessage,
  wrapLanguageModel
} from "ai";
import { budgetGate, type GateOptions } from "./budget-gate";
import {
  type EvidenceSource,
  incidentSnapshot,
  incidentTools,
  type IncidentStore,
  toolHandlers,
  type TurnContext
} from "./incidents";
import { replyGuard, type RemovedSegment } from "./reply-guard";
import { TurnBudget } from "./diagnostics/budget";
import {
  type DiagnosticDeps,
  diagnosticHandlers,
  diagnosticTools
} from "./diagnostics/tools";
import { MAX_STEPS } from "./limits";
import { modelCallSettings, systemPrompt } from "./model-request";

type BaseModel = Parameters<typeof wrapLanguageModel>[0]["model"];

/**
 * Names the reply guard removes from reply text: the current tools and the
 * removed getIncidentContext tool, which models still sometimes name.
 */
export const GUARDED_TOOL_NAMES = [
  "recordFinding",
  "updateIncidentStatus",
  "lookupDns",
  "checkHttpEndpoint",
  "getIncidentContext"
];

/**
 * Wraps a model so that every call passes the budget gate (budget-gate.ts)
 * and every reply passes the reply guard (reply-guard.ts). Both are code, so
 * they apply the same way to any model.
 */
export function gatedModel(
  model: BaseModel,
  gate: GateOptions,
  onReplyCleaned?: (removed: RemovedSegment[]) => void,
  isKnownEvidence?: (id: string) => boolean
): LanguageModel {
  return wrapLanguageModel({
    model,
    middleware: [
      budgetGate(gate),
      replyGuard({
        toolNames: GUARDED_TOOL_NAMES,
        onRemoved: onReplyCleaned,
        isKnownEvidence
      })
    ]
  });
}

function textOf(message: UIMessage): string {
  return message.parts
    .flatMap((part) => (part.type === "text" ? [part.text] : []))
    .join("\n");
}

/**
 * The turn context the tools check against, built from the app's own stored
 * messages: the user's messages are the only chat text findings may quote,
 * each identified by its message id.
 */
export function turnContext(messages: UIMessage[]): TurnContext {
  const users = messages.filter((message) => message.role === "user");
  return {
    evidenceSources: (): EvidenceSource[] =>
      users.map((message) => ({
        kind: "user_message",
        id: message.id,
        text: textOf(message)
      })),
    latestUserMessage: () => {
      const last = users.at(-1);
      return last ? textOf(last) : "";
    },
    latestUserMessageId: () => users.at(-1)?.id ?? null
  };
}

/** Per-turn refusals after which more diagnostics in the turn are pointless. */
const TURN_LIMIT_REASONS = new Set([
  "turn_dns_limit",
  "turn_http_limit",
  "turn_subrequest_budget",
  "turn_time_budget"
]);

/**
 * Whether a step got back a repeated diagnostic (reusedInTurn) or a refusal
 * for a per-turn limit. Read from the app's own tool results.
 */
export function stepHitDiagnosticLimit(step: {
  toolResults: readonly { output: unknown }[];
}): boolean {
  return step.toolResults.some((result) => {
    const output = result.output as {
      reusedInTurn?: unknown;
      reason?: unknown;
    } | null;
    return (
      output?.reusedInTurn === true ||
      (typeof output?.reason === "string" &&
        TURN_LIMIT_REASONS.has(output.reason))
    );
  });
}

export interface TurnOptions {
  model: LanguageModel;
  store: IncidentStore;
  /** History already limited by limitMessages and converted for the model. */
  messages: ModelMessage[];
  turn: TurnContext;
  clock: () => number;
  /**
   * Network diagnostics: transports, limits and the request origin, supplied
   * by the app. Without them the turn has no diagnostic tools.
   */
  diagnostics?: Omit<
    DiagnosticDeps,
    "store" | "clock" | "budget" | "messageId"
  >;
  abortSignal?: AbortSignal;
  onFinish?: () => Promise<void> | void;
}

export function incidentTurn(options: TurnOptions) {
  // A fresh budget for every turn: the model cannot carry one over or reset it.
  const diagnostics = options.diagnostics
    ? diagnosticTools(
        diagnosticHandlers({
          ...options.diagnostics,
          store: options.store,
          clock: options.clock,
          budget: new TurnBudget(),
          messageId: options.turn.latestUserMessageId()
        })
      )
    : {};
  return streamText({
    model: options.model,
    system: systemPrompt(incidentSnapshot(options.store), {
      diagnostics: options.diagnostics !== undefined
    }),
    messages: options.messages,
    // Only server-defined tools. Tools a client sends are ignored.
    tools: {
      ...incidentTools(
        toolHandlers(options.store, options.clock, options.turn),
        options.store.get()?.status ?? null
      ),
      ...diagnostics
    },
    ...modelCallSettings,
    stopWhen: stepCountIs(MAX_STEPS),
    // The last allowed step gets no tools at all, so every turn ends with a
    // text reply instead of stopping silently after a tool call. If the
    // model still sends no text, the reply guard sends a fixed fallback.
    //
    // Once a diagnostic comes back as a repeat or a refused per-turn limit,
    // the model has all it can get this turn: the next step gets no tools,
    // so it answers instead of spending model calls on more repeats.
    prepareStep: ({ stepNumber, steps }) =>
      stepNumber >= MAX_STEPS - 1 || steps.some(stepHitDiagnosticLimit)
        ? { toolChoice: "none" as const, activeTools: [] }
        : {},
    abortSignal: options.abortSignal,
    onFinish: async () => {
      await options.onFinish?.();
    }
  });
}
