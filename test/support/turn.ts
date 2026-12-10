/**
 * Test helper: a TurnContext from plain user messages, as the app would
 * build it from its stored chat (message ids m1, m2, ...).
 */
import type { TurnContext } from "../../src/incidents";

export function turnOf(userMessages: string[]): TurnContext {
  return {
    evidenceSources: () =>
      userMessages.map((text, i) => ({
        kind: "user_message" as const,
        id: `m${i + 1}`,
        text
      })),
    latestUserMessage: () => userMessages.at(-1) ?? "",
    latestUserMessageId: () =>
      userMessages.length > 0 ? `m${userMessages.length}` : null
  };
}
