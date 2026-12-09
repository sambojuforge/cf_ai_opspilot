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
  incidentSnapshot,
  incidentTools,
  type IncidentStore,
  toolHandlers
} from "./incidents";
import { MAX_STEPS } from "./limits";
import { modelCallSettings, systemPrompt } from "./model-request";

type BaseModel = Parameters<typeof wrapLanguageModel>[0]["model"];

/** Wraps a model so that every call passes the budget gate (budget-gate.ts). */
export function gatedModel(model: BaseModel, gate: GateOptions): LanguageModel {
  return wrapLanguageModel({ model, middleware: budgetGate(gate) });
}

/** Text of the user's own messages: the only chat text findings may quote. */
export function userTexts(messages: UIMessage[]): string[] {
  return messages
    .filter((message) => message.role === "user")
    .flatMap((message) =>
      message.parts.flatMap((part) => (part.type === "text" ? [part.text] : []))
    );
}

export interface TurnOptions {
  model: LanguageModel;
  store: IncidentStore;
  /** History already limited by limitMessages and converted for the model. */
  messages: ModelMessage[];
  userText: () => string[];
  clock: () => number;
  abortSignal?: AbortSignal;
  onFinish?: () => Promise<void> | void;
}

export function incidentTurn(options: TurnOptions) {
  return streamText({
    model: options.model,
    system: systemPrompt(incidentSnapshot(options.store)),
    messages: options.messages,
    // Only server-defined tools. Tools a client sends are ignored.
    tools: incidentTools(
      toolHandlers(options.store, options.clock, options.userText)
    ),
    ...modelCallSettings,
    stopWhen: stepCountIs(MAX_STEPS),
    abortSignal: options.abortSignal,
    onFinish: async () => {
      await options.onFinish?.();
    }
  });
}
