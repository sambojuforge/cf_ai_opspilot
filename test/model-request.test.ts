import { describe, expect, it } from "vitest";
import { generateText, type UIMessage } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import {
  MAX_CONTEXT_MESSAGES,
  MAX_MESSAGE_CHARS,
  MAX_OUTPUT_TOKENS
} from "../src/limits";
import {
  limitMessages,
  modelCallSettings,
  TRUNCATION_NOTE
} from "../src/model-request";

function textMessage(id: string, text: string): UIMessage {
  return { id, role: "user", parts: [{ type: "text", text }] };
}

describe("limitMessages", () => {
  it("keeps only the most recent messages", () => {
    const history = Array.from({ length: MAX_CONTEXT_MESSAGES + 5 }, (_, i) =>
      textMessage(String(i), `message ${i}`)
    );
    const limited = limitMessages(history);
    expect(limited).toHaveLength(MAX_CONTEXT_MESSAGES);
    expect(limited[0]?.id).toBe("5");
  });

  it("truncates long text", () => {
    const [limited] = limitMessages([
      textMessage("1", "x".repeat(MAX_MESSAGE_CHARS + 100))
    ]);
    const part = limited?.parts[0];
    expect(part?.type === "text" && part.text).toBe(
      "x".repeat(MAX_MESSAGE_CHARS) + TRUNCATION_NOTE
    );
  });

  it("drops file parts and messages left empty", () => {
    const withFile: UIMessage = {
      id: "1",
      role: "user",
      parts: [
        {
          type: "file",
          mediaType: "image/png",
          url: "data:image/png;base64,AA"
        }
      ]
    };
    expect(limitMessages([withFile])).toEqual([]);
  });
});

describe("model call settings", () => {
  it("passes the output token cap to the model (mocked, no inference)", async () => {
    const model = new MockLanguageModelV4({
      doGenerate: {
        content: [{ type: "text", text: "mocked reply" }],
        finishReason: { unified: "stop", raw: undefined },
        usage: {
          inputTokens: {
            total: 10,
            noCache: 10,
            cacheRead: undefined,
            cacheWrite: undefined
          },
          outputTokens: { total: 2, text: 2, reasoning: undefined }
        },
        warnings: []
      }
    });

    const result = await generateText({
      model,
      prompt: "hello",
      ...modelCallSettings
    });

    expect(result.text).toBe("mocked reply");
    expect(model.doGenerateCalls[0]?.maxOutputTokens).toBe(MAX_OUTPUT_TOKENS);
  });
});
