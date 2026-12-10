# Architecture

How OpsPilot AI is put together as of Phase 3. Decisions and their reasons are in [DESIGN-DECISIONS.md](DESIGN-DECISIONS.md); limits and their costs in [COSTS.md](COSTS.md); diagnostics in detail in [DIAGNOSTICS.md](DIAGNOSTICS.md); threats in [THREAT-MODEL.md](THREAT-MODEL.md).

During development everything runs locally on the developer's machine (127.0.0.1 only). Production runs the same Workers and Durable Objects on Cloudflare since 2026-12-10, deployed from the private repository behind a Custom Domain whose hostname is not published.

## Components

```mermaid
flowchart LR
  B[Browser: React chat UI] -- "HTTPS + WebSocket, session cookie" --> W[Worker: src/server.ts]
  W -- "session check, routing" --> IA[IncidentAgent DO, one per incident]
  W --> SD[SessionDirectory DO, one per session]
  IA --> SD
  IA --> UL[UsageLedger DO, one global instance]
  IA -- "AI binding" --> AI[Workers AI: Llama 3.3 70B]
  IA -- "service binding DEMO_TARGETS" --> DT[Demo-target Worker: synthetic DNS and HTTP]
  IA -- "fetch, DNS over HTTPS" --> DOH[cloudflare-dns.com]
  IA -- "fetch, HEAD /" --> P[samboju.com, www.samboju.com]
```

| Component               | Code                                                                     | Role                                                                                                                                                                                                                                                                                                                                                  |
| ----------------------- | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Chat UI                 | `src/app.tsx`, `src/incident-ui.tsx`, `src/incident-view.ts`             | Chat, incident sidebar, Evidence panel, findings with categories, timeline, usage left, Status and facts panel, Report panel with Markdown and JSON export (`src/report-markdown.ts`). Renders all model and network text as text.                                                                                                                    |
| Worker                  | `src/server.ts`, `src/session.ts`, `src/guard.ts`                        | Same-origin and method checks, signed session cookie (7-day idle, 30-day absolute), routes `/agents/*` to the incident's agent and `/api/*` to the session's directory. Strips any session headers a client sends and sets its own.                                                                                                                   |
| `IncidentAgent` (DO)    | `src/incident-agent.ts`, `src/incident-store.ts`, `src/incident-turn.ts` | One per incident. Holds the chat, incident record, findings, evidence, timeline, user-entered facts and report versions in its own SQLite. Builds reports with code (`src/report.ts`, `src/incident-report.ts`), with no model call. Runs each chat turn: budget gate, model call, tools, reply guard. Deletes itself 7 days after its last activity. |
| `SessionDirectory` (DO) | `src/session-directory.ts`, `src/directory-store.ts`                     | One per session. Lists the session's incidents (at most 20), holds the session's Neuron budget, message rate limit and daily diagnostic count. Cleans up on its own alarm.                                                                                                                                                                            |
| `UsageLedger` (DO)      | `src/usage-ledger.ts`, `src/usage.ts`, `src/diagnostics/counters.ts`     | One global instance. The app-wide daily Neuron budget (7,000 of the 10,000 free), the global and portfolio diagnostic caps, and the five-minute portfolio result cache.                                                                                                                                                                               |
| Model                   | `src/models.ts`, `src/budget-gate.ts`, `src/reply-guard.ts`              | Llama 3.3 70B on Workers AI, chosen by evaluation. Wrapped by the budget gate (reserve before the call, settle after) and the reply guard (strips tool-call text, internal notes and unknown evidence IDs).                                                                                                                                           |
| Tools                   | `src/incidents.ts`, `src/diagnostics/tools.ts`                           | `recordFinding`, `updateIncidentStatus`, `lookupDns`, `checkHttpEndpoint`. The model only fills validated inputs; code decides what runs.                                                                                                                                                                                                             |
| Demo-target Worker      | `demo-targets/`                                                          | A second Worker reached only through the `DEMO_TARGETS` service binding. Serves the synthetic `opspilot-demo.test` zone: DNS answers and HTTP scenarios (errors, timeouts, redirects, injected headers). No public URL.                                                                                                                               |

## A chat turn

1. The browser sends a message over the incident's WebSocket. The Worker has already checked the session cookie and that the incident belongs to the session.
2. `IncidentAgent` applies the message rate limit (1 per 3 seconds, 20 per day per session).
3. The budget gate trims the context to the input cap, then reserves Neurons in order: the turn, the session (`SessionDirectory`), the app (`UsageLedger`). If any refuses, the user gets a plain fixed reply and no model call is made.
4. The model runs for at most 4 steps. A new `TurnBudget` is created for the turn: at most 3 DNS lookups, 2 HTTP checks and 24 external requests, run one at a time, with repeats in the turn answered from the first result.
5. Each diagnostic passes the allowlist, the turn budget, the session's daily limit and the global limits (and, for the portfolio, the hourly and daily caps and the cache) before anything is sent. Results are cleaned, stored as evidence `EV-n`, and added to the timeline.
6. Once a step gets back a repeated result or a per-turn limit refusal, or on the last step, the model gets no tools and must answer in text.
7. The reply guard cleans the streamed reply. The budget gate settles the reservation to the reported usage.
8. The UI shows the reply with evidence chips read from the turn's own tool results, and refreshes the incident record.

## State and where it lives

| Data                                                                         | Where                                   | Kept for                                                                         |
| ---------------------------------------------------------------------------- | --------------------------------------- | -------------------------------------------------------------------------------- |
| Chat messages, incident record, findings, evidence, timeline, facts, reports | The incident's `IncidentAgent` SQLite   | 7 days after last activity, or until the user deletes it                         |
| Session's incident list, session budgets and counters                        | The session's `SessionDirectory` SQLite | Until the session's data expires (7 days idle, 30 days absolute)                 |
| Global Neuron and diagnostic counters, portfolio cache                       | `UsageLedger` SQLite                    | Neuron counters the current UTC day, diagnostic counters 2 days, cache 5 minutes |
| Session identity                                                             | Signed `__Host-` cookie in the browser  | 7 days idle, 30 days absolute                                                    |

No other storage is used: no KV, R2, D1, queues or cron triggers. See [DATA-RETENTION.md](DATA-RETENTION.md).

## Trust boundaries

User input, model output and network results are all untrusted. The model can call only registered tools with validated inputs; network values are cleaned and labelled as untrusted data; state changes that matter (resolving an incident) need the user's own request and click. Details: [THREAT-MODEL.md](THREAT-MODEL.md) and [SECURITY.md](../SECURITY.md).

## Free-plan fit

| Limit (Workers Free)                   | How the app stays inside it                                                              |
| -------------------------------------- | ---------------------------------------------------------------------------------------- |
| 10,000 Neurons a day                   | App cap 7,000 a day, per-session and per-turn caps, reservations before every model call |
| 50 external subrequests per invocation | 24 per turn, every redirect hop and address lookup counted                               |
| 6 simultaneous connections             | Diagnostics in a turn run one at a time                                                  |
| Durable Objects on SQLite storage      | All state in SQLite-backed Durable Objects                                               |
| No paid services                       | No cron, queues, KV, R2, D1, AI Gateway or Rate Limiting binding                         |

## Local development

`npm run dev` starts the Vite dev server on 127.0.0.1:5173 with both Workers (the app and the demo-target Worker as an auxiliary Worker). Workers AI has no local simulator, so the `AI` binding is a remote binding and uses the account's real daily allowance. Everything else, Durable Objects and the service binding included, runs locally. See [DEVELOPMENT-WORKFLOW.md](DEVELOPMENT-WORKFLOW.md).

## Not built yet

Runbook editing and a review mark, structured logging and further hardening come after submission. In production the demo-target Worker is deployed without a public URL and reached only through the service binding.
