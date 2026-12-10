/**
 * Workers AI models the app can run, with the facts the budget gate needs.
 *
 * The model is configuration, not code: wrangler.jsonc sets OPSPILOT_MODEL to
 * one of the keys below. Adding a model means adding an entry here (its id,
 * its published Neuron rates and context size) and running the evaluation in
 * docs/MODEL-EVALUATION.md before choosing it. Every guardrail (evidence
 * checks, the resolution gate, the reply guard, the budgets) works the same
 * whichever model runs. An unknown key never falls back silently: chat
 * refuses with a configuration error, so a typo cannot switch the model or
 * its cost.
 */

export interface ModelProfile {
  /** Workers AI model id. */
  id: string;
  /** Short name for logs and the evaluation. */
  label: string;
  /** Neurons per million input and output tokens (official pricing page). */
  neuronsPerMillionInput: number;
  neuronsPerMillionOutput: number;
  /** Context window in tokens, from the model page. */
  contextTokens: number;
  /** When the rates and context size above were last checked. */
  checked: string;
}

export const MODELS = {
  "llama-3.3": {
    id: "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
    label: "Llama 3.3 70B (fp8, fast)",
    neuronsPerMillionInput: 26_668,
    neuronsPerMillionOutput: 204_805,
    contextTokens: 24_000,
    checked: "2026-12-09"
  },
  "llama-4-scout": {
    id: "@cf/meta/llama-4-scout-17b-16e-instruct",
    label: "Llama 4 Scout 17B 16E",
    neuronsPerMillionInput: 24_545,
    neuronsPerMillionOutput: 77_273,
    contextTokens: 131_000,
    checked: "2026-12-09"
  }
} as const satisfies Record<string, ModelProfile>;

export type ModelKey = keyof typeof MODELS;

/** The model used when wrangler.jsonc does not set OPSPILOT_MODEL. */
export const DEFAULT_MODEL_KEY: ModelKey = "llama-3.3";

export function isModelKey(value: string): value is ModelKey {
  return Object.hasOwn(MODELS, value);
}

/**
 * The configured model, or null when OPSPILOT_MODEL names a model this code
 * does not know. Unset means the default.
 */
export function resolveModel(
  configured: string | undefined
): (typeof MODELS)[ModelKey] | null {
  const key = configured?.trim() || DEFAULT_MODEL_KEY;
  return isModelKey(key) ? MODELS[key] : null;
}

/** Estimated Neurons for a model call. Rounds up, so estimates never undercount. */
export function neuronsForModel(
  model: Pick<
    ModelProfile,
    "neuronsPerMillionInput" | "neuronsPerMillionOutput"
  >,
  inputTokens: number,
  outputTokens: number
): number {
  return Math.ceil(
    (inputTokens * model.neuronsPerMillionInput +
      outputTokens * model.neuronsPerMillionOutput) /
      1_000_000
  );
}
