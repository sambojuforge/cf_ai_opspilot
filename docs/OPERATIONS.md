# Operations

How to watch, troubleshoot and roll back OpsPilot AI. The app is not deployed yet: anything marked _(at release)_ applies from the first approved production release (Phase 6). Everything else applies to local development today.

## What to watch

| Signal                           | Where                                                                                                                 | What it tells you                                                                                                                        |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Neurons used today               | Cloudflare dashboard, Workers AI. Also the app's sidebar, which shows this session's and the whole demo's budget left | Whether the app is near its 7,000-Neuron daily cap (the Free allowance is 10,000; it resets at 00:00 UTC)                                |
| `model_call` log events          | Workers Logs _(at release)_, or the `npm run dev` terminal                                                            | One line per model call: model, estimated and reported tokens, reserved and measured Neurons. No prompt or reply text                    |
| `reply_cleaned` log events       | Same                                                                                                                  | The reply guard removed tool-call text or tool talk from a reply. Counts and tool names only. Frequent events mean the model is drifting |
| `model_config_error` log events  | Same                                                                                                                  | `OPSPILOT_MODEL` names no model in `src/models.ts`. Chat refuses until it is fixed                                                       |
| Worker errors and request status | Workers Logs and Metrics _(at release)_                                                                               | Failed requests, exceptions, CPU time. Logs are kept for 7 days. Request bodies, and therefore incident content, are not logged          |
| CI                               | GitHub Actions on every push to `dev` and `main`                                                                      | Format, lint, types, tests, build, a check that no `.dev.vars` is in the build, dependency audit, and a full-history secret scan         |

No separate monitoring service is used (ADR-011).

## Limits users can hit, and what they see

Every limit ends in a plain message. None is an error page.

| Limit                   | Value                                                                                | What the user sees                                                               |
| ----------------------- | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| Message rate            | 1 message every 3 seconds, 20 a day per session                                      | "Please wait N seconds…" or "You've reached this session's daily message limit…" |
| Per-reply Neurons       | 1,000                                                                                | "I've reached the usage limit for a single reply…"                               |
| Session Neurons         | 2,000 a day                                                                          | "You've reached this session's daily AI usage limit…"                            |
| Global Neurons          | 7,000 a day                                                                          | "The demo has reached its daily AI usage limit for everyone…"                    |
| Input size              | 6,000 estimated tokens. Older messages are dropped first                             | Only when even the latest message doesn't fit: "This conversation is too long…"  |
| Diagnostics per message | 3 DNS lookups, 2 HTTP checks, 24 requests, 20 seconds                                | The model is told "Not checked: …" and answers with the evidence it has          |
| Diagnostics per day     | 40 per session, 1,000 for the app, and 10 an hour or 50 a day for the portfolio site | Same, with the matching reason                                                   |
| Incidents               | 20 per session, 30 tool calls per incident                                           | A form error, or a tool refusal                                                  |
| Reports                 | One every 10 seconds per incident, newest 5 kept                                     | "A report was just generated. Wait a few seconds…"                               |

All values are in `src/limits.ts` and [COSTS.md](COSTS.md).

## Common failures

| Symptom                                          | Likely cause                                                                                     | What to do                                                                                                                                                                    |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Chat says the daily AI limit is reached          | The session or global Neuron budget is used up                                                   | Wait for 00:00 UTC. Reports, facts and status still work, because they use no AI. Don't raise the caps: they keep the app within the Free plan                                |
| Chat says the assistant is not configured        | `OPSPILOT_MODEL` is wrong                                                                        | Set it to a key in `src/models.ts` in `wrangler.jsonc`. Evaluate before changing models ([MODEL-EVALUATION](MODEL-EVALUATION.md))                                             |
| A reply stops partway or the chat shows an error | A Workers AI error or timeout                                                                    | Send the message again. An error before the stream starts keeps its worst-case reservation, so a failure is never undercounted. Check Workers AI status if it keeps happening |
| A reply contains a tool call written as text     | The model wrote JSON instead of calling a tool                                                   | The reply guard removes it, and the `reply_cleaned` event counts it. If it rises, rerun the evaluation                                                                        |
| A diagnostic shows `Failed` or `Timed out`       | The target or resolver is slow or down, or the 3-second (DNS) or 5-second (HTTP) timeout was hit | Expected for the demo `timeout` scenario. For the portfolio, check the site itself. Failed checks stay as evidence                                                            |
| Every check says "Not checked: limit reached"    | The hourly, daily or per-message cap was hit                                                     | Wait for the window to pass. Cached portfolio results (5 minutes) are reused and labelled cached                                                                              |
| "Connected" never shows, or the app returns 403  | The session cookie is missing or expired, or the origin doesn't match                            | Reload. Locally, use Chrome on `http://127.0.0.1:5173`: Safari drops the `Secure` cookie on plain HTTP (ADR-013, prompt entry 10)                                             |
| An incident disappeared                          | It was idle for 7 days, the session reached 30 days, or it was deleted                           | Expected ([DATA-RETENTION](DATA-RETENTION.md)). Deleted data is not recoverable through the app                                                                               |

## Storage failures

All state is in SQLite-backed Durable Objects. A storage error fails that one request, and the user sees an error and can retry. Writes for one incident happen inside that incident's object, so one incident's failure doesn't affect another. Budget settlement uses `Promise.allSettled`, so a failed settle leaves the reservation in place (counted high, never low). Schema changes add tables or columns only (`addColumn`), so older code can still read newer data after a rollback.

## Release and rollback _(at release)_

The procedure is in [DEVELOPMENT-WORKFLOW](DEVELOPMENT-WORKFLOW.md). In short:

- Deploy only from `main`, after the owner approves a pull request from `dev`.
- Build in CI without `.dev.vars`, and run `npm run check:dist` before deploying.
- The Worker has no `workers.dev` or preview URL. Production is only the approved Custom Domain.
- Run the smoke checks after every deploy.
- To roll back, `wrangler rollback` returns the Worker to the previous version. Durable Object migrations are additive, so rolling back the code never strands data.

## Cost and usage

The target is $0 a month on the Workers Free plan ([COSTS](COSTS.md), ADR-011). The app's caps sit below the Free allowances, so a busy day ends in a limit message, not a bill. Model evaluations use the same account allowance: each run is limited to 5,000 Neurons and is refused when less than 3,000 is left.
