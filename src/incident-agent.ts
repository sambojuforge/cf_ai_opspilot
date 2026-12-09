/**
 * IncidentAgent: one per incident, named "<sessionId>:<incidentId>".
 * Holds the conversation, the incident record, its timeline and findings in
 * its own SQLite storage, and runs the model with the incident tools.
 * Retention and deletion use this object's own alarms (incident-lifecycle.ts).
 */
import {
  callable,
  getAgentByName,
  type Connection,
  type ConnectionContext
} from "agents";
import { AIChatAgent, type OnChatMessageOptions } from "@cloudflare/ai-chat";
import { createAI } from "agents/models/ai-sdk";
import {
  convertToModelMessages,
  stepCountIs,
  streamText,
  wrapLanguageModel
} from "ai";
import { admissionMessage, budgetGate, type BudgetLedger } from "./budget-gate";
import {
  confirmResolution,
  createIncident,
  incidentSnapshot,
  incidentTools,
  type IncidentInput,
  type IncidentSummary,
  rejectResolution,
  summarize,
  toolHandlers
} from "./incidents";
import { IncidentLifecycle } from "./incident-lifecycle";
import { SqlIncidentStore, SqlMeta } from "./incident-store";
import {
  MAX_CONTEXT_ENTRIES,
  MAX_PERSISTED_MESSAGES,
  MAX_STEPS,
  MODEL_ID
} from "./limits";
import {
  limitMessages,
  modelCallSettings,
  systemPrompt
} from "./model-request";
import { fixedReply } from "./replies";
import { nowSeconds } from "./retention";
import { GLOBAL_LEDGER_NAME } from "./usage-ledger";
import {
  CLOSE_SESSION_EXPIRED,
  type ConnectionSession,
  isConnectionExpired,
  readSessionHeaders
} from "./session-binding";

/** WebSocket close code for a missing or deleted incident. */
const CLOSE_NOT_FOUND = 4404;

export class IncidentAgent extends AIChatAgent<Env> {
  maxPersistedMessages = MAX_PERSISTED_MESSAGES;

  private storeInstance: SqlIncidentStore | undefined;
  private incidentLifecycleInstance: IncidentLifecycle | undefined;

  private get store(): SqlIncidentStore {
    this.storeInstance ??= new SqlIncidentStore(this.ctx.storage.sql);
    return this.storeInstance;
  }

  /** Owner session and incident id, from the server-assigned instance name. */
  private get owner(): { sessionId: string; incidentId: string } {
    const [sessionId = "", incidentId = ""] = this.name.split(":");
    return { sessionId, incidentId };
  }

  private get incident(): IncidentLifecycle {
    this.incidentLifecycleInstance ??= new IncidentLifecycle(
      {
        store: this.store,
        meta: new SqlMeta(this.ctx.storage.sql),
        schedule: async (delay, callback) =>
          (await this.schedule(delay, callback)).id,
        cancel: async (id) => {
          await this.cancelSchedule(id);
        },
        directory: {
          sync: async (summary) => (await this.directory()).sync(summary),
          remove: async (id) => (await this.directory()).remove(id)
        },
        disconnectAll: () => {
          this.resetTurnState();
          for (const connection of this.getConnections()) {
            connection.close(CLOSE_NOT_FOUND, "deleted");
          }
        },
        destroy: () => this.destroy(),
        clock: nowSeconds
      },
      this.owner.incidentId
    );
    return this.incidentLifecycleInstance;
  }

  private directory() {
    return getAgentByName(this.env.SessionDirectory, this.owner.sessionId);
  }

  /** Budget ledgers for the model-call gate: this session's and the app's. */
  private ledgers(): { session: BudgetLedger; global: BudgetLedger } {
    const ledger = (
      get: () => Promise<{
        reserve: BudgetLedger["reserve"];
        settle: BudgetLedger["settle"];
      }>
    ): BudgetLedger => ({
      reserve: async (id, neurons, now) =>
        (await get()).reserve(id, neurons, now),
      settle: async (id, neurons) => (await get()).settle(id, neurons)
    });
    return {
      session: ledger(() => this.directory()),
      global: ledger(() =>
        getAgentByName(this.env.UsageLedger, GLOBAL_LEDGER_NAME)
      )
    };
  }

  /** Called by the Worker (internal RPC) right after the directory accepted the incident. */
  async initialize(
    input: IncidentInput,
    sessionEndsAt: number
  ): Promise<IncidentSummary> {
    if (this.incident.isDeleted()) throw new Error("deleted");
    this.incident.setSessionEnd(sessionEndsAt);
    const incident = createIncident(
      this.store,
      this.owner.incidentId,
      input,
      nowSeconds()
    );
    await this.incident.scheduleExpiry(incident.updatedAt);
    return summarize(incident);
  }

  /**
   * Refuses connections to a missing or deleted incident, so nothing can
   * recreate it. Records the session's expiry on the connection and closes
   * it when the session ends; reconnecting needs a valid cookie again.
   */
  async onConnect(connection: Connection, ctx: ConnectionContext) {
    if (!this.incident.active()) {
      connection.close(CLOSE_NOT_FOUND, "not_found");
      return;
    }
    const session = readSessionHeaders(ctx.request);
    if (!session || isConnectionExpired(session, nowSeconds())) {
      connection.close(CLOSE_SESSION_EXPIRED, "session_expired");
      return;
    }
    connection.setState(session);
    // Deduplicated by expiry time, so reconnects do not pile up alarms.
    await this.schedule(
      Math.max(1, session.expiresAt - nowSeconds()),
      "closeExpiredConnections",
      session.expiresAt,
      { idempotent: true }
    );
  }

  /** Alarm: closes connections whose session has expired. No AI calls. */
  async closeExpiredConnections(_expiresAt?: number): Promise<void> {
    const now = nowSeconds();
    for (const connection of this.getConnections<ConnectionSession>()) {
      if (isConnectionExpired(connection.state, now))
        connection.close(CLOSE_SESSION_EXPIRED, "session_expired");
    }
  }

  /** Incident record, timeline and findings for the UI. */
  @callable()
  getIncident() {
    const incident = this.incident.active();
    if (!incident) return null;
    return {
      incident,
      timeline: this.store.recentTimeline(MAX_CONTEXT_ENTRIES),
      findings: this.store.recentFindings(MAX_CONTEXT_ENTRIES)
    };
  }

  /**
   * The user's own confirmation, sent by the UI over the session's WebSocket.
   * The model has no way to call this.
   */
  @callable()
  async confirmResolution() {
    if (!this.incident.active()) throw new Error("not_found");
    const incident = confirmResolution(this.store, nowSeconds());
    await this.incident.touch();
    return summarize(incident);
  }

  @callable()
  async rejectResolution() {
    if (!this.incident.active()) throw new Error("not_found");
    const incident = rejectResolution(this.store, nowSeconds());
    await this.incident.touch();
    return summarize(incident);
  }

  async onChatMessage(_onFinish: unknown, options?: OnChatMessageOptions) {
    await this.closeExpiredConnections();
    if (!this.incident.active()) {
      return fixedReply(
        "This incident no longer exists. Open a new incident to continue."
      );
    }

    // Message rate limit, counted per session before any model work.
    const refused = admissionMessage(
      await (await this.directory()).admitMessage(nowSeconds())
    );
    if (refused) return fixedReply(refused);

    const ai = createAI({ binding: this.env.AI });
    const handlers = toolHandlers(this.store, nowSeconds, () =>
      this.messages
        .filter((message) => message.role === "user")
        .flatMap((message) =>
          message.parts.flatMap((part) =>
            part.type === "text" ? [part.text] : []
          )
        )
    );
    // Every model call in this turn passes the budget gate (budget-gate.ts).
    const model = wrapLanguageModel({
      model: ai(MODEL_ID),
      middleware: budgetGate({
        ...this.ledgers(),
        clock: nowSeconds,
        log: (event) => console.log(JSON.stringify(event))
      })
    });

    const result = streamText({
      model,
      system: systemPrompt(incidentSnapshot(this.store)),
      messages: await convertToModelMessages(limitMessages(this.messages)),
      // Only server-defined tools. Tools a client sends are ignored.
      tools: incidentTools(handlers),
      ...modelCallSettings,
      stopWhen: stepCountIs(MAX_STEPS),
      abortSignal: options?.abortSignal,
      onFinish: async () => {
        await this.incident.touch();
      }
    });

    return result.toUIMessageStreamResponse();
  }

  /** Called by the Worker when the user deletes the incident. Idempotent. */
  async purge(): Promise<void> {
    await this.incident.purge();
  }

  /** Alarm: full storage teardown after a user deletion. */
  async selfDestruct(): Promise<void> {
    await this.destroy();
  }

  /** Alarm: retention check (see docs/DATA-RETENTION.md). */
  async expire(): Promise<void> {
    await this.incident.expire();
  }
}
