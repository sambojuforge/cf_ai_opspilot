# Session lifecycle, data retention and deletion

| Field   | Value                                                                     |
| ------- | ------------------------------------------------------------------------- |
| Status  | Implemented in Phase 2 (commits 2 and 3); in production since 2026-12-10. |
| Decided | 2026-12-09, prompt entries 11 and 12; ADR-012 and ADR-013                 |

OpsPilot AI uses anonymous sessions and synthetic incident data. It keeps that data only while it is reachable and in use.

## What is stored

| Data                                                                                         | Where                                                            |
| -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Conversation history                                                                         | The incident's IncidentAgent (Durable Object SQLite)             |
| Incident record, timeline, findings, tool-call count                                         | The same IncidentAgent                                           |
| Facts entered by the user, and generated reports and runbooks (newest 5 versions of each)    | The same IncidentAgent                                           |
| Incident index (id, title, severity, status, last update)                                    | The session's SessionDirectory (Durable Object SQLite)           |
| Usage counters (today's reservation ids and Neuron counts, message count, last message time) | The session's SessionDirectory. Only the current UTC day is kept |
| Global usage counters (random reservation ids and Neuron counts, no session ids)             | The app's single UsageLedger. Only the current UTC day is kept   |
| Global monthly Neuron totals (one number per month, no ids)                                  | The app's single UsageLedger. The current and previous month     |
| Session cookie                                                                               | The browser only. The server stores no session table.            |

## Automatic deletion

- **Rule:** an incident is deleted 7 days after its last activity, or when its session reaches its absolute 30-day end, whichever comes first. Activity means a chat turn, a tool call, a status change, the user confirming or declining a resolution, saving facts, changing status or severity, or generating a report or runbook.
- **How:** every IncidentAgent and SessionDirectory schedules its own Durable Object alarm. Each activity moves the alarm to 7 days later. When it fires, the object removes its data and calls `destroy()`, which deletes all of its storage and its alarms. There are no cron jobs, no polling and no AI calls during cleanup, so it costs no Neurons and fits the Free plan.
- **Directory:** every incident change also touches the session's directory, so a directory idle for 7 days has no live incidents. It then deletes itself, including entries whose own cleanup failed.
- **Session alignment:** the session ends after 7 days without use and at most 30 days after creation (see below). The incident and directory alarms use the same 7-day idle period and the same 30-day absolute end, recorded when the incident is created, so data is not kept long after it becomes unreachable.

## Session lifecycle (ADR-013)

| Rule            | Value                                                                                                                                                                                                                  | Enforced in                                                                           |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Idle expiry     | 7 days after the last renewal                                                                                                                                                                                          | `verifySession` on every request and WebSocket upgrade                                |
| Absolute expiry | 30 days after creation, never extended                                                                                                                                                                                 | `verifySession`; the creation time is signed into the cookie and preserved on renewal |
| Renewal         | Re-signed at most once a day, only on user-driven HTTP requests (opening the app, creating or deleting incidents, sending a message)                                                                                   | `needsRefresh`, `withRefreshedCookie` in `src/server.ts`                              |
| Not renewal     | WebSocket traffic, heartbeats, automatic reconnects and alarms                                                                                                                                                         | Agents never set cookies                                                              |
| Open WebSockets | The Worker passes the verified expiry to the agent on connect (client copies of the header are stripped). The agent closes the connection when the session expires, using an alarm; reconnecting needs a valid cookie. | `src/session-binding.ts`, `IncidentAgent.onConnect`                                   |
| Budgets         | Usage budgets are kept in the session's SessionDirectory, which is named by the session ID. Renewal never changes the ID, so it cannot reset them                                                                      | `src/session-directory.ts`, `src/budget-gate.ts`                                      |

The cookie keeps `__Host-`, `Secure`, `HttpOnly`, `SameSite=Strict` and `Path=/`, and its `Max-Age` matches the session's own expiry. Existing `v1` cookies are rejected and replaced by a new session.

## User deletion

- **Delete incident** removes one incident. **Delete all my incidents** removes every incident in the session. Both ask for confirmation first.
- **Coverage:** conversation history, incident record, timeline, findings, evidence, facts, reports, runbooks, agent state, the agent's SQLite storage and alarms, and the directory entry.
- **Not covered:** the session's usage counters, which hold no incident content. Deleting incidents must not reset the daily budget, so they stay until the next UTC day or until the session's directory expires.
- **Order:** the agent is purged first, then the directory entry is removed. If purging fails, the entry stays so the user can retry, and the retention alarm still deletes it later.
- **Idempotent and concurrency-safe:** repeating a delete, or two overlapping deletes, give the same result. Deleting an incident that is already gone returns success.
- **No recreation:** on purge the agent writes a tombstone, stops any in-flight model turn, closes every WebSocket, and wipes its records at once. The remaining storage is torn down by `destroy()` in the agent's own alarm moments later. Until then, and afterwards, new connections are refused because the incident is no longer active and is no longer in the session's directory.

## Limitations

- **Point-in-time recovery.** Cloudflare can restore a SQLite-backed Durable Object to any point in the past 30 days ([docs](https://developers.cloudflare.com/durable-objects/api/sql-storage)). Deleted data could therefore be recovered by the account owner for up to 30 days. OpsPilot never uses this feature.
- **Idle session with an open tab.** Chat over an open WebSocket renews the session only when the browser sends a message (a small HTTP request after each message). If that request fails, the session can idle-expire while the tab is open; the connection is then closed, and the data is deleted at most 7 days after its last activity.
- **Workers Logs.** With observability enabled, each invocation log keeps the request URL, method, redacted headers and status for up to 7 days ([docs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/)). Agent URLs contain the session and incident IDs, which are random identifiers, not personal data, and are useless without the signed cookie. Request and response bodies, and therefore incident content, are not logged. The app does not write incident content to logs.
- **Workers AI.** Cloudflare states that Workers AI does not train on customer content and discards inputs and outputs after the response, keeping only operational metadata such as token counts ([docs](https://developers.cloudflare.com/workers-ai/platform/privacy/)).
- **Exported reports and runbooks.** A downloaded or copied document is a file on the user's machine. It is outside the app and is not deleted with the incident.
- **Browser.** The browser may cache rendered pages. Clearing site data removes the session cookie, after which the data is unreachable and expires on schedule.
- **Local development.** Local Durable Object state lives in `.wrangler/state` (git-ignored) and follows the same rules while `npm run dev` is running. Alarms that come due while the dev server is stopped run when it next starts.
- **Testing.** The retention and deletion logic is unit-tested in Node against real SQLite (`node:sqlite`) with fake alarms. End-to-end tests inside `workerd` are deferred until `@cloudflare/vitest-pool-workers` supports Vitest 5.

## Settings

All in `src/limits.ts` and `src/session.ts`: `RETENTION_SECONDS` (7 days), `SESSION_IDLE_SECONDS` (7 days), `SESSION_ABSOLUTE_SECONDS` (30 days), `SESSION_REFRESH_AFTER_SECONDS` (1 day), `MAX_INCIDENTS_PER_SESSION` (20). A unit test keeps the idle session lifetime equal to the retention period.
