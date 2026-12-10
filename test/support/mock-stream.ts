/**
 * Test-only helpers to script a model's stream for MockLanguageModelV4:
 * text blocks, tool calls and a finish part with fixed usage.
 */
import { simulateReadableStream } from "ai";

export const usage = {
  inputTokens: {
    total: 100,
    noCache: 100,
    cacheRead: undefined,
    cacheWrite: undefined
  },
  outputTokens: { total: 20, text: 20, reasoning: undefined }
};

export type Part = { type: string } & Record<string, unknown>;

export function stream(parts: Part[], finish: "stop" | "tool-calls") {
  return {
    stream: simulateReadableStream({
      chunks: [
        { type: "stream-start", warnings: [] },
        ...parts,
        {
          type: "finish",
          usage,
          finishReason: { unified: finish, raw: undefined }
        }
      ]
    })
  } as never;
}

/** One text block, optionally split into several deltas. */
export const text = (...deltas: string[]): Part[] => [
  { type: "text-start", id: "t" },
  ...deltas.map((delta) => ({ type: "text-delta", id: "t", delta })),
  { type: "text-end", id: "t" }
];

export const call = (toolName: string, input: unknown): Part => ({
  type: "tool-call",
  toolCallId: `call-${toolName}`,
  toolName,
  input: JSON.stringify(input)
});
