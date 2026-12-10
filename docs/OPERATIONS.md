# Operations

How to watch, troubleshoot and roll back OpsPilot AI. The app was first deployed to production on 2026-12-10 (unlisted Custom Domain, results in [RELEASE-GATES](reviews/RELEASE-GATES.md)): anything marked _(at release)_ now applies to production. Everything else applies to local development as well.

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

| Limit                   | Value                                                                                 | What the user sees                                                                      |
| ----------------------- | ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Message rate            | 1 message every 3 seconds, 10 a day per session                                       | "Please wait N seconds…" or "You've reached this session's daily message limit…"        |
| Per-reply Neurons       | 1,000                                                                                 | "I've reached the usage limit for a single reply…"                                      |
| Session Neurons         | 1,000 a day                                                                           | "You've reached this session's daily AI usage limit…"                                   |
| Global Neurons          | 7,000 a day                                                                           | "The demo has reached its daily AI usage limit for everyone…"                           |
| Monthly Neurons         | 90,000 per UTC month for the whole app                                                | "The demo has reached its monthly AI usage limit…" Everything except chat keeps working |
| Input size              | 6,000 estimated tokens. Older messages are dropped first                              | Only when even the latest message doesn't fit: "This conversation is too long…"         |
| Diagnostics per message | 3 DNS lookups, 2 HTTP checks, 24 requests, 20 seconds                                 | The model is told "Not checked: …" and answers with the evidence it has                 |
| Diagnostics per day     | 40 per session, 1,000 for the app, and 10 an hour or 50 a day for the portfolio site  | Same, with the matching reason                                                          |
| Incidents               | 20 per session, 300 new incidents a day for the whole app, 30 tool calls per incident | A form error, or a tool refusal                                                         |
| AI drafts               | 3 per session per day for reports and runbooks together                               | The document is built by code only, with a note saying why                              |
| Reports                 | One every 10 seconds per incident, newest 5 kept                                      | "A report was just generated. Wait a few seconds…"                                      |

All values are in `src/limits.ts` and [COSTS.md](COSTS.md).

## Common failures

| Symptom                                          | Likely cause                                                                                     | What to do                                                                                                                                                                        |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Chat says the daily AI limit is reached          | The session or global Neuron budget is used up                                                   | Wait for 00:00 UTC. Reports, facts and status still work, because they use no AI. Don't raise the caps without the owner's approval: they keep Workers AI within about $1 a month |
| Chat says the assistant is not configured        | `OPSPILOT_MODEL` is wrong                                                                        | Set it to a key in `src/models.ts` in `wrangler.jsonc`. Evaluate before changing models ([MODEL-EVALUATION](MODEL-EVALUATION.md))                                                 |
| A reply stops partway or the chat shows an error | A Workers AI error or timeout                                                                    | Send the message again. An error before the stream starts keeps its worst-case reservation, so a failure is never undercounted. Check Workers AI status if it keeps happening     |
| A reply contains a tool call written as text     | The model wrote JSON instead of calling a tool                                                   | The reply guard removes it, and the `reply_cleaned` event counts it. If it rises, rerun the evaluation                                                                            |
| A diagnostic shows `Failed` or `Timed out`       | The target or resolver is slow or down, or the 3-second (DNS) or 5-second (HTTP) timeout was hit | Expected for the demo `timeout` scenario. For the portfolio, check the site itself. Failed checks stay as evidence                                                                |
| Every check says "Not checked: limit reached"    | The hourly, daily or per-message cap was hit                                                     | Wait for the window to pass. Cached portfolio results (5 minutes) are reused and labelled cached                                                                                  |
| "Connected" never shows, or the app returns 403  | The session cookie is missing or expired, or the origin doesn't match                            | Reload. Locally, use Chrome on `http://127.0.0.1:5173`: Safari drops the `Secure` cookie on plain HTTP (ADR-013, prompt entry 10)                                                 |
| An incident disappeared                          | It was idle for 7 days, the session reached 30 days, or it was deleted                           | Expected ([DATA-RETENTION](DATA-RETENTION.md)). Deleted data is not recoverable through the app                                                                                   |

## Kill switch

The operating mode is the Worker variable `OPSPILOT_MODE` (`src/ops-mode.ts`, ADR-021). Only someone with access to the Cloudflare account can change it. The app has no admin endpoint and no admin page.

| Mode                      | What happens                                                                                                                                                                                                                                                    |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NORMAL`                  | Everything works within the usual limits                                                                                                                                                                                                                        |
| `AI_PAUSED`               | Chat answers "The AI assistant is paused…" and makes no model call, so no diagnostics run. No message is counted. Incidents, status, facts and reports still work                                                                                               |
| `MAINTENANCE`             | Every `/api/*` and `/agents/*` request gets `503 {"error":"maintenance"}` with `Retry-After: 300`. The page shows a maintenance message. Open WebSockets are closed when the agents restart, and the agents refuse new ones. Retention cleanup alarms still run |
| Anything else, or missing | Treated as `MAINTENANCE` (fail closed)                                                                                                                                                                                                                          |

**Emergency shutdown** _(at release)_:

1. In the Cloudflare dashboard, open Workers & Pages, then `cloudflare-opspilot-ai`, then Settings, then Variables and Secrets. Set `OPSPILOT_MODE` to `AI_PAUSED` or `MAINTENANCE`, then save and deploy. This deploys the new setting without a code build. Durable Objects restart on the new version, which closes open WebSockets.
2. Check it: `curl -sI https://<production-hostname>/api/session` should return `503` in maintenance.
3. If the Worker itself must stop serving, remove the Custom Domain under Settings, then Domains & Routes. Removing it changes the domain's DNS record, so it is an owner action. The Worker has no `workers.dev` or preview URL, so it then has no public address.
4. To return to the previous code, `npx wrangler rollback` (or Deployments in the dashboard). To stop serving entirely, `npx wrangler delete` removes the Worker; Durable Object data is then lost, so use it only if the data must go too.
5. Last resort: the Workers and Durable Objects spending limits ($1 each, automatic blocking) stop all invocations once reached.

**Suspected credential compromise:** revoke the GitHub deploy token and any Cloudflare API token at once, rotate `SESSION_SECRET` with `wrangler secret put` (this signs everyone out), review the account's audit log and Workers AI usage, then redeploy from `main`. **Reviewing usage:** Workers & Pages metrics, the Workers AI usage graph, and Billing for the month to date.

Operations already sent (a model call in progress, a diagnostic request) can't be cancelled by any of these steps and may still be charged. The simulated demo is a static asset; whether static assets keep serving after the Workers spending limit blocks usage is not documented, so the recorded demo and local mock mode are the fallbacks that don't depend on the account.

Steps 3 to 5 are Cloudflare-level controls that work even if the app's own checks failed. While the app is paused or in maintenance, visitors are offered the simulated demo at `/demo`, which is served from static assets and never reaches the Worker (ADR-023).

**Recovery:** find the cause in Workers Logs and the Workers AI usage graph. Fix it on `dev`, then release through the normal process. Set `OPSPILOT_MODE` back to `NORMAL`. Keep `wrangler.jsonc` at `NORMAL`, because a deploy from the repository sets the variable to the value in that file. During an incident, deploy only after deciding the mode.

## Residual financial risks

These remain after every control above, and are accepted for the public app:

- **Workers AI has no Cloudflare-side spending limit.** The app's own monthly ledger (90,000 Neurons, about $0.99) is the enforced cap, and account budget alerts only notify. A bug in the ledger could let usage pass the cap until someone notices the alerts or the usage graph.
- **Settlement can overshoot.** A model call that uses more than its reservation is charged in full, so a day or month can end slightly above its cap. The per-reply cap of 1,000 Neurons bounds each overshoot.
- **Evaluations share the account.** Evaluation runs use the account's Workers AI usage outside the app's ledger, within the owner's separate 50,000-Neuron allowance.
- **Request floods.** Static assets are free, but Worker and Durable Object requests are billed past the included amounts. The $1 spending limits block further usage, which also takes the app offline until the next cycle. The proposed WAF rule and Bot Fight Mode reduce this (ADR-023).
- **Daily denial of service.** Many sessions can use up the day's shared AI budget or the 300 new incidents. The wallet is safe, but live AI is unavailable to everyone until 00:00 UTC.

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

Since 2026-12-10 the account is on Workers Paid. The target is about $10 a month: $5 for the subscription, then $1 each for Workers, Durable Objects and Workers AI usage, plus $2 in reserve ([COSTS](COSTS.md)). The controls are:

- Spending limits with automatic blocking: $1 for Workers and $1 for Durable Objects, with emails at $0.50 and $0.80. These are set in the dashboard.
- The app's own monthly AI budget of 90,000 Neurons, about $0.99.
- Account budget alerts at $1, $3 and $5. These only notify.

Model evaluations share the account's Workers AI usage but not the app's budget. Each run is limited to 5,000 Neurons, and anything past the free allowance comes from the owner's authorized 50,000-Neuron evaluation allowance, which is tracked in [MODEL-EVALUATION](MODEL-EVALUATION.md).
