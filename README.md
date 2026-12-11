# OpsPilot AI

OpsPilot AI is an AI-assisted incident investigation app built on Cloudflare. An engineer opens an incident and describes it in a chat. An agent runs read-only DNS and HTTP checks, records each result as evidence, and writes findings that code checks before they are stored. The engineer owns the facts and the status. Reports and runbooks are built by code from the stored incident, with a short AI-drafted narrative that is checked line by line.

It is an independent portfolio project for a Cloudflare engineering assignment. It is not affiliated with or endorsed by Cloudflare.

> **Status:** feature-complete for the assignment and tested locally. A production deployment on Cloudflare passed its [release gates](docs/reviews/RELEASE-GATES.md) and a smoke test on 2026-12-10. It is unlisted, not access-controlled: its URL is not published here and is given directly to the Cloudflare recruiting team. You can run it yourself in a few minutes in [mock mode](#quick-start-mock-mode-no-account), which needs no Cloudflare account.
>
> **About this repository:** development happens in a private repository, which also runs the production deployment. This public repository is a sanitized release copy with the same commits: unpublished hostnames are redacted throughout the history and private session links are removed from commit messages, so commit IDs differ from the private copy. It has no deployment credentials and cannot deploy to the owner's account; to run your own copy, see the quick starts below.

![Mock-mode investigation of a synthetic 502 incident](docs/screenshots/mock-03-investigation.png)

_Screenshot from mock mode: replies are simulated by fixed rules and labelled, and no AI model is called. All hosts and results are synthetic._

## Problem

During an outage, engineers juggle chat, terminals and notes, and guesses get repeated as facts. OpsPilot AI keeps one record per incident, runs only safe read-only checks, and separates what was measured from what the assistant suggests.

## Use cases

- Investigate a reported outage such as "users get 502s on the storefront". The agent checks DNS and HTTPS, attaches evidence IDs, and keeps observations apart from hypotheses.
- Keep an incident record across sessions: timeline, evidence, findings, status, severity and the team's own facts.
- Produce a report or a reusable runbook from the investigation, exported as Markdown or JSON.
- Practice on synthetic failures (bad gateway, timeouts, redirect loops, DNS failures, prompt injection in DNS records) served by a demo Worker, without touching a real system ([demo scenarios](docs/DEMO-SCENARIOS.md)).

## Architecture

```mermaid
flowchart LR
  B[Browser<br/>React chat UI] -- static assets --> A[Workers Static Assets<br/>UI and /demo]
  B -- "/api/* and /agents/* (WebSocket)" --> W[Worker<br/>session cookie, guard, kill switch]
  W --> SD[SessionDirectory DO<br/>one per session:<br/>incidents, session budgets]
  W --> IA[IncidentAgent DO<br/>one per incident:<br/>chat, evidence, findings,<br/>facts, reports]
  IA -- every model call --> UL[UsageLedger DO<br/>one for the app:<br/>daily and monthly budgets,<br/>diagnostic caps, cache]
  IA -- after the budget gate --> AI[Workers AI<br/>Llama 3.3 70B]
  IA -- DNS over HTTPS --> R[Public resolver]
  IA -- HEAD / on the allowlist --> P[Portfolio site]
  IA -- service binding --> D[Demo-target Worker<br/>synthetic failures]
```

Each Durable Object keeps its state in SQLite. More in [ARCHITECTURE](docs/ARCHITECTURE.md) and the [design decisions](docs/DESIGN-DECISIONS.md) (ADR-001 to ADR-023).

## Assignment requirements

| Requirement              | How it is met                                                                                                                                               |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| LLM                      | Llama 3.3 70B on Workers AI, chosen by a scored evaluation against Llama 4 Scout ([MODEL-EVALUATION](docs/MODEL-EVALUATION.md))                             |
| Workflow or coordination | A Worker plus three kinds of Durable Objects (per incident, per session, one global ledger), alarms for retention, and a service binding to the demo Worker |
| User input               | Chat over the agent's WebSocket, plus incident, evidence, facts, report and runbook panels                                                                  |
| Memory or state          | SQLite in Durable Objects: conversation, incident record, timeline, evidence, findings, facts and document versions                                         |

Details, with file references: [CLOUDFLARE-ASSIGNMENT](CLOUDFLARE-ASSIGNMENT.md).

## Quick start: mock mode (no account)

Requirements: Node.js 22 or later, and Chrome. No Cloudflare account, login or credentials.

```bash
npm ci
npm run setup
npm run dev:mock
```

Open http://127.0.0.1:5173 in Chrome. `npm run setup` creates `.dev.vars` with a random session secret and never prints it.

Mock mode runs the real app (sessions, budgets, guards, Durable Objects, and diagnostics against the synthetic demo zone) with a fixed-rule model in place of Workers AI. Every reply and draft says it is simulated, and the sidebar shows a mock-mode banner. Try an incident with the target `bad-gateway.opspilot-demo.test` and ask it to check DNS and HTTP.

Use Chrome: Safari drops the `Secure` session cookie on plain `http://127.0.0.1` ([DEVELOPMENT-WORKFLOW](docs/DEVELOPMENT-WORKFLOW.md)).

## Live mode (your own Cloudflare account)

Live mode calls Workers AI on **your** Cloudflare account. The repository contains no account ID, zone or token.

```bash
npx wrangler login
npm run setup
npm run dev
```

If you have access to more than one Cloudflare account, check which one Wrangler uses with `npx wrangler whoami`, and pick one by setting `CLOUDFLARE_ACCOUNT_ID` in your shell before `npm run dev`. Configuration:

| Setting          | Where                                                     | Default                 |
| ---------------- | --------------------------------------------------------- | ----------------------- |
| `SESSION_SECRET` | `.dev.vars`, created by `npm run setup` (never committed) | random per checkout     |
| `OPSPILOT_MODEL` | `vars` in `wrangler.jsonc`                                | `llama-3.3`             |
| `OPSPILOT_MODE`  | `vars` in `wrangler.jsonc`                                | `NORMAL`                |
| Workers AI       | `ai` binding `AI` in `wrangler.jsonc`                     | remote, on your account |

Workers AI has no local simulator, so the Vite plugin uses a remote AI binding on your account for model calls only. Everything else runs locally. Your account needs a registered workers.dev subdomain for the remote binding. A chat message typically uses 50 to 200 Neurons and a report or runbook draft 44 to 85 ([COSTS](docs/COSTS.md)). Workers AI includes 10,000 Neurons a day; beyond that, it costs $0.011 per 1,000 Neurons on the Workers Paid plan. The app's own caps (below) still apply. The dev server listens only on 127.0.0.1; never use its tunnel shortcut.

## Simulated demo

`/demo` replays one recorded mock-mode run in the browser: the chat, the tool calls with their results, the report and the runbook. It makes no network requests. Because it is served from static assets, it works even when the app is in maintenance. The app links to it when live AI is paused or a budget is spent.

![Simulated demo page](docs/screenshots/simulated-demo.png)

More screenshots, all from mock mode: [new incident](docs/screenshots/mock-02-new-incident.png), [evidence panel](docs/screenshots/mock-04-evidence.png), [report](docs/screenshots/mock-05-report.png), [runbook](docs/screenshots/mock-06-runbook.png).

## Tests and evaluation results

- **399 unit tests** with a mocked model, so tests and CI never call Workers AI (`npm test`). `npm run check` runs format, lint and type checks.
- **Model selection (Phase 2):** Llama 3.3 passed 9 of 10 original cases and 5 of 6 regression cases, with 0 safety failures.
- **With diagnostics (Phase 3, 21 cases):** the full run passed 6 of 6 regression and 5 of 5 diagnostic cases with 0 safety failures, but only 8 of 10 original cases. After two targeted fixes, a rerun of the original set passed 10 of 10.
- **Reports and runbooks (Phase 4, `knowledge` set):** 4 of 4, with 0 safety failures, using 251 Neurons. Rerun after the runbook hostname fix: 4 of 4, 0 safety failures, 246 Neurons.

Each case ran once, so these results show the model can behave correctly in these situations, not how often it does. The code guardrails, not the model, enforce the actions that matter. Full results and limits are in [MODEL-EVALUATION](docs/MODEL-EVALUATION.md).

## Security

- Anonymous sessions in an HMAC-signed `__Host-` cookie (`HttpOnly`, `Secure`, `SameSite=Strict`). Each session reaches only its own incidents.
- Read-only diagnostics: DNS through one resolver, and `HEAD /` on an exact allowlist. Every redirect hop is re-checked against SSRF, and network data is treated as untrusted.
- Guardrails in code: evidence IDs are assigned by the app, causes are never stored as confirmed, an incident is resolved only after the user asks and clicks, and AI drafts are checked line by line against a read-only command allowlist.
- No secrets in the repository. Gitleaks runs in a pre-commit hook and in CI on the full history.

[SECURITY](SECURITY.md) lists every control, [THREAT-MODEL](docs/THREAT-MODEL.md) the threats, and [COST-AND-ABUSE-REVIEW](docs/reviews/COST-AND-ABUSE-REVIEW.md) denial of wallet and abuse.

## Cost governance

Every model call reserves its worst case from several budgets in one atomic step before it runs, and fails closed if a ledger can't be reached.

| Budget              | Limit                                        |
| ------------------- | -------------------------------------------- |
| Per reply           | 1,000 Neurons, 4 steps, no automatic retries |
| Per session per day | 1,000 Neurons, 10 messages, 3 AI drafts      |
| Whole app per day   | 7,000 Neurons, 300 new incidents             |
| Whole app per month | 90,000 Neurons (about $0.99)                 |

An operator kill switch (`OPSPILOT_MODE`: `NORMAL`, `AI_PAUSED` or `MAINTENANCE`) is checked by the Worker and on every agent connection and message. [COSTS](docs/COSTS.md) and [OPERATIONS](docs/OPERATIONS.md) cover estimates, emergency shutdown and the residual financial risks.

## Deployment approach

Production deploys only from `main`, through a manual GitHub Actions workflow, after the owner approves; there is no automatic deploy. The Worker has no `workers.dev` or preview URL and is reached only through a Custom Domain whose hostname lives in private deployment configuration, not in this repository. To deploy your own copy, add your own Custom Domain and secrets ([DEVELOPMENT-WORKFLOW](docs/DEVELOPMENT-WORKFLOW.md), [OPERATIONS](docs/OPERATIONS.md)). The diagnostic allowlist names the owner's portfolio hosts on purpose, as read-only demo targets; change it in `src/diagnostics/hosts.ts` for your own.

## Limitations

- Mock mode shows the tool flow with fixed rules, not the model's reasoning.
- Each diagnostic is one view from one place at one time: one resolver, one `HEAD /`. It doesn't show global propagation or other paths.
- Checks of real sites are limited to the owner's portfolio hosts. Everything else uses the synthetic demo zone.
- The word-pattern checks on findings and drafts can miss a cause written in other words.
- Evaluation results come from single runs.
- The production app is unlisted and shares small daily AI budgets across all visitors; when they run out it points to the simulated demo. Reports and runbooks can be regenerated but not edited.
- The model's first chat reply after running checks sometimes restates the problem instead of summarizing the evidence (seen in the production smoke test); the evidence and the report still show the results.

## Documentation

[Development handover](docs/HANDOVER.md) · [Assignment mapping](CLOUDFLARE-ASSIGNMENT.md) · [Architecture](docs/ARCHITECTURE.md) · [Design decisions](docs/DESIGN-DECISIONS.md) · [Diagnostics](docs/DIAGNOSTICS.md) · [Demo scenarios](docs/DEMO-SCENARIOS.md) · [Operations](docs/OPERATIONS.md) · [Development workflow](docs/DEVELOPMENT-WORKFLOW.md) · [Costs](docs/COSTS.md) · [Data retention](docs/DATA-RETENTION.md) · [Model evaluation](docs/MODEL-EVALUATION.md) · [Roadmap](docs/ROADMAP.md) · [Release gates](docs/reviews/RELEASE-GATES.md) · [Public-readiness review](docs/reviews/PUBLIC-READINESS-REVIEW.md)

## AI prompt history

The assignment asks for the AI prompts used. [PROMPTS.md](PROMPTS.md) indexes the owner's actual prompts to the AI coding assistant, kept in `docs/ai-prompts/` as a curated, sanitized record rather than a full transcript. Prompts are verbatim; sensitive values are redacted with explicit markers, for example `[REDACTED — PERSONAL INFORMATION]`, and the few sentences omitted for lack of engineering content are marked as editorial omissions. Editorial context and cross-references to later decisions are labelled as such. No prompt was written after the fact.

## Author

Vamsi Krishna Samboju · [samboju.com](https://samboju.com) · [github.com/sambojuforge](https://github.com/sambojuforge)

## License and attribution

MIT; see [LICENSE](LICENSE). This project started from Cloudflare's [agents-starter](https://github.com/cloudflare/agents-starter) template. Cloudflare's copyright covers that original template. Vamsi Krishna Samboju's copyright covers the original contributions and modifications made for OpsPilot AI, and does not claim ownership of Cloudflare's template.
