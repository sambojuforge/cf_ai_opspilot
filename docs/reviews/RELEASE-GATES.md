# Release gates for the public app

Prompt entry 22 asks for these gates to be verified before the owner is asked to approve a production deployment at the Custom Domain. If any critical security or financial protection fails, the app is not deployed publicly, and the repository is submitted first.

Each gate says how it was verified. "Tests" means unit tests with mocked inference (no Neurons). "Local run" means the app running on this machine in mock mode, with the result recorded below. "At deploy" means it can only be checked against the deployed Worker, in the bounded smoke test after approval.

| Date   | 2026-12-10                                                                      |
| ------ | ------------------------------------------------------------------------------- |
| Scope  | Code and configuration on `dev`, mock mode                                      |
| Status | All repository-side gates pass. Deploy-side checks are listed under "At deploy" |

## Gates

| Gate                    | What must hold                                                                                                                                                              | Verified by                                                                                                                                                                                                                                                                   | Result                                                                                 |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Budget limits           | Per reply 1,000 Neurons, per session 1,000 a day, app 7,000 a day, app 90,000 a month (about $0.99), 4 steps per turn, 10 messages per session per day, one every 3 seconds | Tests: `usage.test.ts` (values, reservation, settlement, month), `budget-gate.test.ts` (reserve before the call, refusals, turn stop)                                                                                                                                         | Pass                                                                                   |
| Concurrency             | Concurrent requests can't overspend any budget                                                                                                                              | Tests: `usage.test.ts` "concurrent reservations cannot overspend" (day and month). Each ledger is one Durable Object; check and write are one synchronous step                                                                                                                | Pass                                                                                   |
| Session quota           | A session can't exceed its messages, Neurons, diagnostics, incidents or AI drafts                                                                                           | Tests: `usage.test.ts` (SqlMessageLimiter), `counters.test.ts` (diagnostics, drafts), `directory.test.ts` (20 incidents)                                                                                                                                                      | Pass                                                                                   |
| Denial of wallet        | New sessions, deleted cookies, retries and loops can't raise spend past the global caps                                                                                     | Tests: `budget-gate.test.ts` (fail closed when a ledger is unreachable), `ops-mode.test.ts` (no retries), `counters.test.ts` (300 new incidents a day for everyone). Global budgets are keyed to the app, not the session ([COST-AND-ABUSE-REVIEW](COST-AND-ABUSE-REVIEW.md)) | Pass                                                                                   |
| Kill switch             | `NORMAL`, `AI_PAUSED`, `MAINTENANCE`; anything else means maintenance; no admin endpoint                                                                                    | Tests: `ops-mode.test.ts`, `release-config.test.ts` (mode is checked before cookies, routing and message admission). Local run below                                                                                                                                          | Pass                                                                                   |
| WebSocket shutdown      | In maintenance no WebSocket opens; an open one gets no AI work after a mode change                                                                                          | Local run: upgrade to `/agents/…` answered 503. The agent checks the mode on every connection and chat message (`release-config.test.ts`). Closing already-open sockets on a mode change relies on Durable Objects restarting with the new version                            | Pass locally. At deploy: confirm an open tab stops getting replies after a mode change |
| Degradation             | When AI is unavailable, users see a clearly labelled simulated demo, served without the Worker                                                                              | Tests: `simulated-demo.test.ts` (labels, synthetic hosts only, no network code, `/demo` not routed to the Worker). Local run: `/demo` renders in maintenance with no API or agent requests                                                                                    | Pass                                                                                   |
| Unauthorized access     | No access to another session's incidents, agents or reports                                                                                                                 | Tests: `guard.test.ts` (own agent only, internal classes refused, same origin for writes and WebSockets), `session.test.ts` (signed `__Host-` cookie, tamper, expiry), `session-binding.test.ts`                                                                              | Pass                                                                                   |
| Endpoint bypass         | No route reaches the model or storage outside the guarded paths; no `workers.dev` or preview URL                                                                            | Tests: `release-config.test.ts` (only `/api/*` and `/agents/*` reach the Worker; `workers_dev` and `preview_urls` off). Routes reviewed in [COST-AND-ABUSE-REVIEW](COST-AND-ABUSE-REVIEW.md)                                                                                  | Pass. At deploy: the Worker answers only on the Custom Domain                          |
| Secret scan             | No secret in the code, the build or the history                                                                                                                             | `detect-secrets` on the working tree; Gitleaks in the pre-commit hook and in CI on the full history; `npm run check:dist` fails the build if `.dev.vars` is in it                                                                                                             | Pass (results under "Checks run")                                                      |
| Configuration isolation | No account, zone or token in the repository; mock configuration never deployed; production mode `NORMAL`                                                                    | Tests: `release-config.test.ts`, `mock-mode.test.ts` (mock and live configurations differ only in the AI binding and model)                                                                                                                                                   | Pass                                                                                   |

## Added by prompt entry 23

| Gate                             | Verified by                                                                                                                                                                     | Result                                                             |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Four assignment requirements     | [CLOUDFLARE-ASSIGNMENT](../../CLOUDFLARE-ASSIGNMENT.md)                                                                                                                         | Pass                                                               |
| Required live AI evaluations     | Phase 3 (21 cases, targeted rerun 10 of 10) and `knowledge` (4 of 4), [MODEL-EVALUATION](../MODEL-EVALUATION.md)                                                                | Pass                                                               |
| Diagnostic restrictions and SSRF | `hosts.test.ts`, `http.test.ts`, `dns.test.ts`, `diagnostic-tools.test.ts`                                                                                                      | Pass                                                               |
| Cross-session isolation          | `guard.test.ts` (another session's agent refused), each incident in its own Durable Object, directory check before every agent request                                          | Pass                                                               |
| Unlisted app                     | `release-config.test.ts`: `noindex` meta tag, `X-Robots-Tag` on static assets (`public/_headers`) and API responses, no sitemap, production hostname absent from the repository | Pass. At deploy: check the header on the live hostname             |
| No public admin dashboard        | There is no admin route; the mode changes only through the Cloudflare account (ADR-021)                                                                                         | Pass                                                               |
| Mock and live setup verified     | Mock: clean copy, `npm ci`, `npm run setup`, `npm run dev:mock`, full flow in a browser (2026-12-10). Live: owner's machine with `npx wrangler login` and `npm run dev`         | Mock pass. Live: confirm from a fresh clone on the owner's machine |
| Public-readiness review          | [PUBLIC-READINESS-REVIEW](PUBLIC-READINESS-REVIEW.md)                                                                                                                           | Open: F1, F5, F6 need owner decisions                              |

## Local kill-switch run (2026-12-10, mock mode)

`OPSPILOT_MODE` was set in a local `.dev.vars` and the app restarted for each mode. No Neurons were used.

| Mode          | Check                                            | Result                                                                                               |
| ------------- | ------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| `AI_PAUSED`   | Send a chat message                              | Fixed reply "The AI assistant is paused by the operator…", no evidence, messages left still 10 of 10 |
| `AI_PAUSED`   | `/api/usage` and sidebar                         | `aiPaused: true`; sidebar says "Live AI is paused by the operator" and links to the simulated demo   |
| `MAINTENANCE` | `GET /api/session`, `GET /api/usage`             | `503 {"error":"maintenance"}` with `Retry-After: 300`                                                |
| `MAINTENANCE` | `/agents/…` over HTTP and as a WebSocket upgrade | 503                                                                                                  |
| `MAINTENANCE` | Page                                             | "OpsPilot AI is down for maintenance…" with a link to the simulated demo                             |
| `MAINTENANCE` | `/demo`                                          | Renders the recorded demo, makes no API or agent request                                             |

## At deploy (after approval, before announcing the URL)

1. Deploy with `OPSPILOT_MODE` set to `MAINTENANCE`, confirm the 503 answers and `/demo`, then switch to `NORMAL`.
2. Confirm the Worker has no `workers.dev` or preview URL, only the Custom Domain.
3. One short chat turn on a demo host, then compare the `model_call` log line with the Workers AI usage graph.
4. Set `AI_PAUSED` with a tab open and confirm the next message gets the paused reply; set `NORMAL` again.
5. Owner actions on the zone, if approved: one WAF rate-limiting rule on `/api/*` and `/agents/*`, and Bot Fight Mode (ADR-023).

## Checks run

Filled in with each release candidate.

| Check                                                          | Result                                |
| -------------------------------------------------------------- | ------------------------------------- |
| `npm run check` (format, lint, types)                          |                                       |
| `npm test`                                                     |                                       |
| `npm run build` and `npm run check:dist` from a clean checkout |                                       |
| `detect-secrets scan`                                          |                                       |
| Grep for unpublished domains and local paths                   |                                       |
| Gitleaks (pre-commit hook and CI)                              | Runs on the owner's machine at commit |
| Live local check, Scenario G (owner's machine, 2026-12-10)     | See below                             |

**Live local check, 2026-12-10 18:15 UTC (owner's machine, `npm run dev`, Llama 3.3).** In a session that had used its 1,000 daily Neurons, the turn was refused with the reset time and a link to the simulated demo (per-session limit and degradation work live). In a new session: `lookupDns` (EV-1) and `checkHttpEndpoint` (EV-2, HTTP 502) ran, evidence was listed, no mock label; the report's AI narrative stated the 502 without a cause; the runbook was generated. One chat turn plus the report used about 28% of the session's 1,000 Neurons, the runbook about 8% more. Defects found: the chat reply restated the problem without citing EV-1 or EV-2 (model quality, reply not wrong); the runbook draft used `example.com` throughout (fixed: hostname check in the document guard, ADR-022 update).
