/**
 * The single gate in front of every model call (see docs/COSTS.md, ADR-014).
 *
 * The model is wrapped with this middleware, so each call, including every
 * tool-call step of a turn, is checked here:
 *   1. Fit the input within MAX_INPUT_TOKENS, dropping the oldest history.
 *   2. Reserve the worst case (estimated input + output cap) from the turn,
 *      the session's daily budget and the global daily budget.
 *   3. After the call, settle each reservation to the usage the model
 *      reported, which releases the unused part.
 * When a check fails the model is not called. The middleware returns a short
 * fixed reply instead, so the turn ends cleanly with an explanation.
 */
import type { LanguageModelMiddleware } from "ai";
import { MAX_INPUT_TOKENS, MAX_OUTPUT_TOKENS, TURN_NEURONS } from "./limits";
import {
  DEFAULT_MODEL_KEY,
  MODELS,
  type ModelProfile,
  neuronsForModel
} from "./models";
import {
  type Admission,
  estimateTokens,
  type Reservation,
  secondsUntilUtcMidnight
} from "./usage";

// Provider-level types, derived from the middleware type that `ai` exports.
type WrapStream = NonNullable<LanguageModelMiddleware["wrapStream"]>;
type CallOptions = Parameters<WrapStream>[0]["params"];
type StreamResult = Awaited<ReturnType<WrapStream>>;
type StreamPart =
  StreamResult["stream"] extends ReadableStream<infer P> ? P : never;
type Usage = Extract<StreamPart, { type: "finish" }>["usage"];
type Prompt = CallOptions["prompt"];

/** A daily budget held by a Durable Object (session or global). */
export interface BudgetLedger {
  reserve(id: string, neurons: number, now: number): Promise<Reservation>;
  settle(id: string, neurons: number): Promise<void>;
}

export type LimitReason = "input" | "turn" | "session" | "global" | "month";

export interface GateOptions {
  session: BudgetLedger;
  global: BudgetLedger;
  clock: () => number;
  newId?: () => string;
  /** One line per model call, without any prompt or reply content. */
  log?: (event: Record<string, unknown>) => void;
  /** Neuron rates of the model being called. Defaults to the default model. */
  rates?: Pick<
    ModelProfile,
    "neuronsPerMillionInput" | "neuronsPerMillionOutput"
  >;
}

/** Plain-language replies when a limit stops a model call. */
export function limitMessage(reason: LimitReason, now: number): string {
  const hours = Math.max(1, Math.ceil(secondsUntilUtcMidnight(now) / 3600));
  const reset = `It resets at 00:00 UTC, in about ${hours} hour${hours === 1 ? "" : "s"}. Your incidents stay available to read.`;
  switch (reason) {
    case "input":
      return "This conversation is too long to send to the model, even after dropping older messages. Please shorten your message or open a new incident.";
    case "turn":
      return "I've reached the usage limit for a single reply. Send another message if you'd like me to continue.";
    case "session":
      return `You've reached this session's daily AI usage limit. ${reset}`;
    case "global":
      return `The demo has reached its daily AI usage limit for everyone. ${reset}`;
    case "month":
      return "The demo has reached its monthly AI usage limit, so the assistant can't reply until next month. Your incidents, facts and reports stay available.";
  }
}

/** Reply when the session's message rate limit refuses a message. */
export function admissionMessage(admission: Admission): string | null {
  if (admission.ok) return null;
  if (admission.reason === "too_fast")
    return `Please wait ${admission.retryAfterSeconds} second${admission.retryAfterSeconds === 1 ? "" : "s"} before sending another message.`;
  const hours = Math.max(1, Math.ceil(admission.retryAfterSeconds / 3600));
  return `You've reached this session's daily message limit. It resets at 00:00 UTC, in about ${hours} hour${hours === 1 ? "" : "s"}. Your incidents stay available to read.`;
}

/** Estimated input tokens for a call: the prompt plus the tool definitions. */
export function estimateInputTokens(params: CallOptions): number {
  return estimateTokens(
    JSON.stringify(params.prompt).length +
      JSON.stringify(params.tools ?? []).length
  );
}

/**
 * Drops the oldest conversation messages until the call fits the input cap.
 * Keeps the system messages and everything from the latest user message on,
 * so tool calls always stay paired with their results. Returns null when even
 * that does not fit.
 */
export function fitPrompt(
  params: CallOptions,
  maxTokens: number = MAX_INPUT_TOKENS
): CallOptions | null {
  const system = params.prompt.filter((m) => m.role === "system");
  const rest = params.prompt.filter((m) => m.role !== "system");
  const lastUser = rest.map((m) => m.role).lastIndexOf("user");
  const keepFrom = lastUser === -1 ? 0 : lastUser;

  // Candidate start points: each earlier user message, oldest first.
  const starts = rest
    .map((m, i) => (m.role === "user" && i <= keepFrom ? i : -1))
    .filter((i) => i >= 0);
  if (starts.length === 0) starts.push(0);

  for (const start of starts) {
    const prompt: Prompt = [...system, ...rest.slice(start)];
    const candidate = { ...params, prompt };
    if (estimateInputTokens(candidate) <= maxTokens) return candidate;
  }
  return null;
}

/** A complete model stream holding one fixed text reply. No model is called. */
export function fixedStream(text: string): StreamResult {
  const id = "limit";
  const parts: StreamPart[] = [
    { type: "stream-start", warnings: [] },
    { type: "text-start", id },
    { type: "text-delta", id, delta: text },
    { type: "text-end", id },
    {
      type: "finish",
      usage: emptyUsage(),
      finishReason: { unified: "stop", raw: undefined }
    }
  ];
  return {
    stream: new ReadableStream({
      start(controller) {
        for (const part of parts) controller.enqueue(part);
        controller.close();
      }
    })
  };
}

function emptyUsage(): Usage {
  return {
    inputTokens: {
      total: 0,
      noCache: 0,
      cacheRead: undefined,
      cacheWrite: undefined
    },
    outputTokens: { total: 0, text: 0, reasoning: undefined }
  };
}

/**
 * Neurons actually used, from the usage the model reported. Falls back to the
 * reservation when the model reported nothing, so missing data never
 * undercounts.
 */
export function measuredNeurons(
  usage: Usage | undefined,
  reserved: number,
  rates: Pick<
    ModelProfile,
    "neuronsPerMillionInput" | "neuronsPerMillionOutput"
  > = MODELS[DEFAULT_MODEL_KEY]
): number {
  const input = usage?.inputTokens.total;
  const output = usage?.outputTokens.total;
  if (input === undefined || output === undefined) return reserved;
  return neuronsForModel(rates, input, output);
}

/**
 * Creates the gate for one chat turn. The turn allowance is shared by every
 * model call (tool-call step) in the turn.
 */
export function budgetGate(options: GateOptions): LanguageModelMiddleware {
  const newId = options.newId ?? (() => crypto.randomUUID());
  const log = options.log ?? (() => {});
  const rates = options.rates ?? MODELS[DEFAULT_MODEL_KEY];
  let turnRemaining = TURN_NEURONS;

  return {
    specificationVersion: "v4",

    async wrapStream({ doStream, params, model }) {
      const now = options.clock();
      const fitted = fitPrompt(params);
      if (!fitted) return fixedStream(limitMessage("input", now));

      const inputTokens = estimateInputTokens(fitted);
      const reserved = neuronsForModel(
        rates,
        inputTokens,
        fitted.maxOutputTokens ?? MAX_OUTPUT_TOKENS
      );
      if (reserved > turnRemaining)
        return fixedStream(limitMessage("turn", now));

      const id = newId();
      const session = await options.session.reserve(id, reserved, now);
      if (!session.ok) return fixedStream(limitMessage("session", now));
      const global = await options.global.reserve(id, reserved, now);
      if (!global.ok) {
        await options.session.settle(id, 0);
        return fixedStream(
          limitMessage(global.scope === "month" ? "month" : "global", now)
        );
      }
      turnRemaining -= reserved;

      // Errors before the stream starts keep the worst-case reservation.
      const result = await doStream();

      let usage: Usage | undefined;
      let settled = false;
      const settle = async () => {
        if (settled) return;
        settled = true;
        const neurons = measuredNeurons(usage, reserved, rates);
        turnRemaining += reserved - neurons;
        log({
          event: "model_call",
          model: model.modelId,
          estimatedInputTokens: inputTokens,
          inputTokens: usage?.inputTokens.total ?? null,
          outputTokens: usage?.outputTokens.total ?? null,
          reservedNeurons: reserved,
          neurons
        });
        await Promise.allSettled([
          options.session.settle(id, neurons),
          options.global.settle(id, neurons)
        ]);
      };

      // Pass every part through unchanged; settle when the stream ends.
      const stream = result.stream.pipeThrough(
        new TransformStream<StreamPart, StreamPart>({
          transform(part, controller) {
            if (part.type === "finish") usage = part.usage;
            controller.enqueue(part);
          },
          async flush() {
            await settle();
          }
        })
      );
      return { ...result, stream };
    },

    // The app only streams. Refusing generate calls means no model call can
    // ever skip the budget checks above.
    async wrapGenerate() {
      throw new Error("budgetGate: only streaming calls are allowed");
    },

    async transformParams({ params }) {
      return fitPrompt(params) ?? params;
    }
  };
}
