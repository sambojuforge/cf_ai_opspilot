import { createAI } from "agents/models/ai-sdk";
import { routeAgentRequest } from "agents";
import { AIChatAgent, type OnChatMessageOptions } from "@cloudflare/ai-chat";
import { convertToModelMessages, stepCountIs, streamText } from "ai";
import { authorizeAgent, isSameOrigin, needsOriginCheck } from "./guard";
import {
  assertSecret,
  newSessionId,
  readCookie,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  sessionCookieHeader,
  signSession,
  verifySession
} from "./session";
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

const JSON_HEADERS = {
  "Content-Type": "application/json",
  "Cache-Control": "no-store"
};

function deny(status: number, error: string): Response {
  return Response.json({ error }, { status, headers: JSON_HEADERS });
}

export default {
  async fetch(request: Request, env: Env) {
    const secret = env.SESSION_SECRET;
    try {
      assertSecret(secret);
    } catch {
      // Fail closed without saying why.
      return deny(503, "unavailable");
    }

    const url = new URL(request.url);
    const now = Math.floor(Date.now() / 1000);
    const cookie = readCookie(request, SESSION_COOKIE_NAME);
    const session = cookie ? await verifySession(cookie, secret, now) : null;

    if (needsOriginCheck(request) && !isSameOrigin(request)) {
      return deny(403, "forbidden");
    }

    if (url.pathname.startsWith("/agents/")) {
      if (!session) return deny(401, "no_session");
      const check = (
        _req: Request,
        route: { className: string; name: string }
      ) =>
        authorizeAgent(session.id, route.className, route.name).ok
          ? undefined
          : deny(403, "forbidden");
      return (
        (await routeAgentRequest(request, env, {
          onBeforeConnect: check,
          onBeforeRequest: check
        })) ?? deny(404, "not_found")
      );
    }

    if (url.pathname === "/api/session") {
      if (request.method !== "GET") return deny(405, "method_not_allowed");
      const current = session ?? { id: newSessionId(), issuedAt: now };
      const headers = new Headers(JSON_HEADERS);
      if (!session) {
        headers.set(
          "Set-Cookie",
          sessionCookieHeader(await signSession(current, secret))
        );
      }
      return Response.json(
        {
          sessionId: current.id,
          expiresAt: new Date(
            (current.issuedAt + SESSION_MAX_AGE_SECONDS) * 1000
          ).toISOString()
        },
        { headers }
      );
    }

    return deny(404, "not_found");
  }
} satisfies ExportedHandler<Env>;
