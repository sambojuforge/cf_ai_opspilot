import { createUIMessageStream, createUIMessageStreamResponse } from "ai";

/**
 * A fixed assistant reply sent without calling the model, for example when an
 * incident no longer exists or a usage limit is reached.
 */
export function fixedReply(text: string): Response {
  const stream = createUIMessageStream({
    execute: ({ writer }) => {
      const id = crypto.randomUUID();
      writer.write({ type: "text-start", id });
      writer.write({ type: "text-delta", id, delta: text });
      writer.write({ type: "text-end", id });
    }
  });
  return createUIMessageStreamResponse({ stream });
}
