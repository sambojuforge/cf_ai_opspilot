import type { UIMessage } from "ai";
import {
  MAX_CONTEXT_MESSAGES,
  MAX_MESSAGE_CHARS,
  MAX_OUTPUT_TOKENS
} from "./limits";

export const TRUNCATION_NOTE = "\n[truncated]";

/**
 * Prepare chat history for the model within the usage limits:
 * keep only the most recent messages, keep only text parts (the model is
 * text-only, so files and images are never sent), and shorten long text.
 * Pure function, so it is tested without calling a model.
 */
export function limitMessages(messages: UIMessage[]): UIMessage[] {
  return messages.slice(-MAX_CONTEXT_MESSAGES).flatMap((message) => {
    const parts = message.parts.flatMap((part) => {
      if (part.type !== "text") return [];
      const text =
        part.text.length > MAX_MESSAGE_CHARS
          ? part.text.slice(0, MAX_MESSAGE_CHARS) + TRUNCATION_NOTE
          : part.text;
      return [{ ...part, text }];
    });
    return parts.length > 0 ? [{ ...message, parts }] : [];
  });
}

/** Settings applied to every model call. */
export const modelCallSettings = {
  maxOutputTokens: MAX_OUTPUT_TOKENS
} as const;

export const SYSTEM_PROMPT = `You are OpsPilot AI, an assistant that helps engineers investigate website and infrastructure incidents.
Be concise and practical. Say clearly when you are unsure, and never invent diagnostic results.
Diagnostic tools are not connected yet, so answer from general knowledge and suggest checks the user can run.`;
