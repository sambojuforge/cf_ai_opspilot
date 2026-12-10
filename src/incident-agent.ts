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
import { convertToModelMessages, wrapLanguageModel } from "ai";
import { admissionMessage, budgetGate, type BudgetLedger } from "./budget-gate";
import {
  confirmResolution,
  createIncident,
  type IncidentInput,
  type IncidentSummary,
  rejectResolution,
  setFacts,
  setSeverityByUser,
  setStatusByUser,
  summarize
} from "./incidents";
import { gatedModel, incidentTurn, turnContext } from "./incident-turn";
import { demoDnsTransport, publicDnsTransport } from "./diagnostics/dns";
import { demoHttpTransport, publicHttpTransport } from "./diagnostics/http";
import type { DiagnosticDeps } from "./diagnostics/tools";
import { IncidentLifecycle } from "./incident-lifecycle";
import {
  DRAFT_NOTES,
  type Drafter,
  generateDocument,
  latestDocument
} from "./incident-report";
import { requestDraft } from "./narrative";
import { MOCK_MODEL_KEY, mockModel } from "./mock-model";
import { SqlIncidentStore, SqlMeta } from "./incident-store";
import { MAX_CONTEXT_ENTRIES, MAX_PERSISTED_MESSAGES } from "./limits";
import { resolveModel } from "./models";
import { limitMessages } from "./model-request";
import { fixedReply } from "./replies";
import {
  AI_PAUSED_REPLY,
  allowsAI,
  allowsDynamic,
  MAINTENANCE_REPLY,
  opsMode
} from "./ops-mode";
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

/** WebSocket close code while the app is in maintenance (kill switch). */
const CLOSE_MAINTENANCE = 4503;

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

  /** The kill switch, read on every use (src/ops-mode.ts). */
  private get mode() {
    return opsMode(this.env.OPSPILOT_MODE);
  }

  /**
   * Every user action checks the incident still exists and the app is not
   * in maintenance, so an already open WebSocket can't keep working.
   */
  private requireActive(): void {
    if (!allowsDynamic(this.mode)) throw new Error("maintenance");
    if (!this.incident.active()) throw new Error("not_found");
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

  /**
   * What the diagnostic tools need, built here from bindings, never from
   * model or user input. The global ledger is shared by every session; the
   * session's directory holds its own daily limit.
   */
  private diagnostics(): Omit<
    DiagnosticDeps,
    "store" | "clock" | "budget" | "messageId"
  > {
    const global = () =>
      getAgentByName(this.env.UsageLedger, GLOBAL_LEDGER_NAME);
    return {
      nowMs: () => Date.now(),
      global: {
        cached: async (key, now) => (await global()).cachedDiagnostic(key, now),
        admit: async (portfolioHttp, now) =>
          (await global()).admitDiagnostic(portfolioHttp, now),
        store: async (key, value, now) =>
          (await global()).storeDiagnostic(key, value, now)
      },
      session: {
        admit: async (now) => (await this.directory()).admitDiagnostic(now)
      },
      dns: {
        portfolio: publicDnsTransport(),
        demo: demoDnsTransport(this.env.DEMO_TARGETS)
      },
      http: {
        portfolio: publicHttpTransport(publicDnsTransport()),
        demo: demoHttpTransport(this.env.DEMO_TARGETS)
      },
      // Vite sets DEV in the local dev server only; built code reports cloudflare.
      origin: import.meta.env.DEV ? "local_dev" : "cloudflare"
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
    if (!allowsDynamic(this.mode)) {
      connection.close(CLOSE_MAINTENANCE, "maintenance");
      return;
    }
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

  /** Incident record, timeline, findings and evidence for the UI. */
  @callable()
  getIncident() {
    if (!allowsDynamic(this.mode)) throw new Error("maintenance");
    const incident = this.incident.active();
    if (!incident) return null;
    return {
      incident,
      timeline: this.store.recentTimeline(MAX_CONTEXT_ENTRIES),
      findings: this.store.recentFindings(MAX_CONTEXT_ENTRIES),
      evidence: this.store.recentEvidence(MAX_CONTEXT_ENTRIES),
      facts: this.store.getFacts()
    };
  }

  /**
   * The user's facts form (Phase 4). Reports show these as given and say
   * "Unknown" where they are empty. The model has no tool that writes them.
   */
  @callable()
  async setFacts(input: unknown) {
    this.requireActive();
    const changed = setFacts(this.store, input, nowSeconds());
    if (changed.length > 0) await this.incident.touch();
    return { changed };
  }

  /** The user sets the status directly; the model can only propose. */
  @callable()
  async setStatus(status: unknown) {
    this.requireActive();
    const incident = setStatusByUser(this.store, status, nowSeconds());
    await this.incident.touch();
    return summarize(incident);
  }

  @callable()
  async setSeverity(severity: unknown) {
    this.requireActive();
    const incident = setSeverityByUser(this.store, severity, nowSeconds());
    await this.incident.touch();
    return summarize(incident);
  }

  /**
   * The configured model and its Neuron rates. "mock" (set only by
   * wrangler.mock.jsonc) is the scripted stand-in: no AI binding is touched
   * and nothing is billed. An unknown name fails closed (null).
   */
  private model(): {
    model: Parameters<typeof wrapLanguageModel>[0]["model"];
    rates: { neuronsPerMillionInput: number; neuronsPerMillionOutput: number };
  } | null {
    if (String(this.env.OPSPILOT_MODEL) === MOCK_MODEL_KEY)
      return {
        model: mockModel() as Parameters<typeof wrapLanguageModel>[0]["model"],
        rates: { neuronsPerMillionInput: 0, neuronsPerMillionOutput: 0 }
      };
    const profile = resolveModel(this.env.OPSPILOT_MODEL);
    if (!profile) return null;
    return {
      model: createAI({ binding: this.env.AI })(profile.id),
      rates: profile
    };
  }

  /**
   * AI drafting for reports and runbooks (D1 to D3, D8): the kill switch,
   * then the session's daily draft limit, then one gated model call. Any
   * refusal leaves a document built by code only.
   */
  private drafter(): Drafter {
    const log = (event: Record<string, unknown>) =>
      console.log(JSON.stringify(event));
    return {
      admit: async () => {
        if (!allowsAI(this.mode))
          return { ok: false, note: DRAFT_NOTES.paused };
        const admitted = await (
          await this.directory()
        ).admitDraft(nowSeconds());
        return admitted.ok
          ? { ok: true }
          : { ok: false, note: DRAFT_NOTES.limit };
      },
      draft: async (kind, input) => {
        const configured = this.model();
        if (!configured)
          return {
            ok: false,
            reason: "error",
            message: "The assistant is not configured correctly."
          };
        const model = wrapLanguageModel({
          model: configured.model,
          middleware: budgetGate({
            ...this.ledgers(),
            clock: nowSeconds,
            log,
            rates: configured.rates
          })
        });
        const result = await requestDraft(model, kind, input);
        // Outcome only: never the draft's text.
        log({
          event: "document_draft",
          kind,
          ok: result.ok,
          reason: result.ok ? null : result.reason
        });
        return result;
      }
    };
  }

  /**
   * Builds a report from the stored incident with code, adds an AI-drafted
   * narrative when allowed, and keeps it as the next version. The user's
   * action, from the Report panel; the model has no tool for it (D2).
   */
  @callable()
  async generateReport() {
    this.requireActive();
    const report = await generateDocument(
      this.store,
      "report",
      nowSeconds(),
      this.drafter()
    );
    await this.incident.touch();
    return report;
  }

  @callable()
  getReport() {
    this.requireActive();
    return latestDocument(this.store, "report");
  }

  /** Same as generateReport, for a runbook (brief 12.11). */
  @callable()
  async generateRunbook() {
    this.requireActive();
    const runbook = await generateDocument(
      this.store,
      "runbook",
      nowSeconds(),
      this.drafter()
    );
    await this.incident.touch();
    return runbook;
  }

  @callable()
  getRunbook() {
    this.requireActive();
    return latestDocument(this.store, "runbook");
  }

  /**
   * The user's own confirmation, sent by the UI over the session's WebSocket.
   * The model has no way to call this.
   */
  @callable()
  async confirmResolution() {
    this.requireActive();
    const incident = confirmResolution(this.store, nowSeconds());
    await this.incident.touch();
    return summarize(incident);
  }

  @callable()
  async rejectResolution() {
    this.requireActive();
    const incident = rejectResolution(this.store, nowSeconds());
    await this.incident.touch();
    return summarize(incident);
  }

  async onChatMessage(_onFinish: unknown, options?: OnChatMessageOptions) {
    await this.closeExpiredConnections();
    // Kill switch first: no message is counted and no model is called.
    const mode = this.mode;
    if (!allowsDynamic(mode)) return fixedReply(MAINTENANCE_REPLY);
    if (!allowsAI(mode)) return fixedReply(AI_PAUSED_REPLY);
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

    const configured = this.model();
    if (!configured) {
      console.log(JSON.stringify({ event: "model_config_error" }));
      return fixedReply(
        "The assistant is not configured correctly, so it can't reply right now."
      );
    }

    const log = (event: Record<string, unknown>) =>
      console.log(JSON.stringify(event));
    const result = incidentTurn({
      model: gatedModel(
        configured.model,
        {
          ...this.ledgers(),
          clock: nowSeconds,
          log,
          rates: configured.rates
        },
        // Counts and tool names only: never the removed text.
        (removed) =>
          log({
            event: "reply_cleaned",
            removed: removed.length,
            kinds: removed.map((r) => r.kind),
            tools: removed.flatMap((r) => (r.tool ? [r.tool] : []))
          }),
        (id) => this.store.getEvidence(id) !== null
      ),
      store: this.store,
      messages: await convertToModelMessages(limitMessages(this.messages)),
      turn: turnContext(this.messages),
      clock: nowSeconds,
      diagnostics: this.diagnostics(),
      abortSignal: options?.abortSignal,
      onFinish: () => this.incident.touch()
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
