import { createAI } from "agents/models/ai-sdk";
import { routeAgentRequest } from "agents";
import { AIChatAgent, type OnChatMessageOptions } from "@cloudflare/ai-chat";
import { convertToModelMessages, stepCountIs, streamText } from "ai";
import { MAX_PERSISTED_MESSAGES, MAX_STEPS, MODEL_ID } from "./limits";
import {
  limitMessages,
  modelCallSettings,
  SYSTEM_PROMPT
} from "./model-request";

/**
 * One chat agent per conversation, backed by a SQLite Durable Object.
 * The class keeps its starter name, ChatAgent, so no storage migration is
 * needed; Phase 2 replaces it with IncidentAgent through a planned migration.
 */
export class ChatAgent extends AIChatAgent<Env> {
  maxPersistedMessages = MAX_PERSISTED_MESSAGES;

  async onChatMessage(_onFinish: unknown, options?: OnChatMessageOptions) {
    const ai = createAI({ binding: this.env.AI });

    const result = streamText({
      model: ai(MODEL_ID),
      system: SYSTEM_PROMPT,
      messages: await convertToModelMessages(limitMessages(this.messages)),
      ...modelCallSettings,
      stopWhen: stepCountIs(MAX_STEPS),
      abortSignal: options?.abortSignal
    });

    return result.toUIMessageStreamResponse();
  }
}

export default {
  async fetch(request: Request, env: Env) {
    return (
      (await routeAgentRequest(request, env)) ||
      new Response("Not found", { status: 404 })
    );
  }
} satisfies ExportedHandler<Env>;
