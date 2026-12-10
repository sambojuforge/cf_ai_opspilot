# OpsPilot AI

OpsPilot AI is an AI-assisted incident investigation platform built on Cloudflare. An engineer describes a website or infrastructure incident in a chat, and an agent helps investigate it, keeps the incident's state, and records findings.

It is an independent portfolio project for a Cloudflare engineering assignment. It is not affiliated with or endorsed by Cloudflare.

> **Status: in development (Phases 1 to 3 of 7 complete; Phase 4 in progress).** The app runs only on the developer's machine and is not deployed. See [ROADMAP.md](docs/ROADMAP.md).

## What works today

- Chat UI (React, Vite) talking to an agent over a WebSocket.
- Anonymous sessions in a signed, `HttpOnly`, `Secure` cookie, and one agent per incident, built on the Cloudflare Agents SDK and backed by a SQLite Durable Object that keeps the conversation, the incident record, its timeline and findings.
- Agent tools to record findings and update the status, with model-independent guardrails in code: a finding must quote one of the user's chat messages, and the app stores a reference to that message. A resolution can only be proposed after the user asks to close the incident, and only the user's click confirms it. Tool-call text never reaches the user and is never executed ([ADR-015](docs/DESIGN-DECISIONS.md)).
- Automatic deletion after 7 days without activity, and user deletion of one or all incidents ([docs/DATA-RETENTION.md](docs/DATA-RETENTION.md)).
- Llama 3.3 70B on Workers AI (chosen by evaluation; configurable in `wrangler.jsonc`, see [docs/MODEL-EVALUATION.md](docs/MODEL-EVALUATION.md)) behind one usage gate: input and output token caps, per-turn, per-session and global daily Neuron budgets with atomic reservations, and message rate limits, with a plain message when a limit is reached ([docs/COSTS.md](docs/COSTS.md), [src/limits.ts](src/limits.ts)).
- An incident sidebar to create, switch between and delete incidents, with each incident's severity and status and the remaining daily usage.
- Read-only diagnostics as evidence: DNS lookups and HTTPS `HEAD /` checks against the owner's portfolio hosts (Cloudflare's public resolver, shared hourly and daily caps, 5-minute cache labelled cached or live), and synthetic failure scenarios (errors, timeouts, redirects, injected headers) served by a local demo Worker through a service binding. SSRF protections check every redirect hop. Every result gets an evidence ID, a timeline entry and a chip in the chat, and an Evidence panel lists them ([docs/DIAGNOSTICS.md](docs/DIAGNOSTICS.md)).
- Findings by category: observation, hypothesis or ruled out. Code refuses causal claims in observations and confirmed claims in hypotheses, so a possible cause is never shown as a root cause ([ADR-019](docs/DESIGN-DECISIONS.md)).
- Status and facts panel: the user sets status and severity and enters customer impact, affected services, confirmed root cause, mitigation and resolution. The model can't write these.
- Incident reports built by code from the stored record, with no AI call: every value says where it came from, and anything not entered is reported as unknown. The newest 5 versions are kept; export as Markdown (escaped) or JSON, or copy to the clipboard ([ADR-020](docs/DESIGN-DECISIONS.md)).
- Spend protection: a global monthly AI budget (90,000 Neurons, about $0.99) on top of the daily, session and per-reply budgets, no automatic retries, and an operator kill switch (`NORMAL`, `AI_PAUSED`, `MAINTENANCE`) set by a Worker variable ([ADR-021](docs/DESIGN-DECISIONS.md), [OPERATIONS](docs/OPERATIONS.md)).
- Tests with a mocked model, so CI never calls Workers AI.
- CI on every push: format, lint, typecheck, tests, build, dependency audit and a Gitleaks secret scan of the full history.

Reports and runbooks are built by code from the stored incident; when AI is available, a short narrative and runbook steps are added as an AI-assisted draft that code checks line by line (commands limited to read-only checks such as `dig` and `curl -I`). Still to come: the `knowledge` evaluation run, Scenario G in the browser, and release preparation.

## Tech stack

Cloudflare Workers, Durable Objects (SQLite), Workers AI, Agents SDK (`agents`, `@cloudflare/ai-chat`), AI SDK, React, Vite with the Cloudflare Vite plugin, Kumo UI, Tailwind, Vitest, oxlint and oxfmt.

## Run it locally

Requirements: Node.js (current or LTS), a Cloudflare account on the Free plan, and a registered workers.dev subdomain on that account. Workers AI has no local simulator, so local development uses an authenticated remote binding for AI calls only; everything else runs locally.

```bash
npm ci
npx wrangler login
umask 077 && printf 'SESSION_SECRET=%s\n' "$(openssl rand -base64 32)" > .dev.vars
npm run dev
```

Open http://127.0.0.1:5173. The dev server listens only on 127.0.0.1. Do not use the dev server's tunnel option. Each chat message uses part of the account's free daily Workers AI allowance.

Other commands:

```bash
npm test          # unit tests, mocked model, no inference
npm run check     # format check, lint, typecheck
npm run build     # production build
```

There is intentionally no deploy script. Production deploys run only from `main`, through a manual workflow, after approval ([DEVELOPMENT-WORKFLOW.md](docs/DEVELOPMENT-WORKFLOW.md)).

## Documentation

- [Cloudflare assignment mapping](CLOUDFLARE-ASSIGNMENT.md): each assignment requirement, how it is met, and where in the code.
- [Demo scenarios](docs/DEMO-SCENARIOS.md): synthetic scenarios A to G to try locally.
- [Operations](docs/OPERATIONS.md): what to watch, limits users can hit, common failures, rollback.
- [Development workflow](docs/DEVELOPMENT-WORKFLOW.md): branches, local-only development, CI, release process.
- [Architecture](docs/ARCHITECTURE.md): components, a chat turn, where state lives, Free-plan fit.
- [Design decisions](docs/DESIGN-DECISIONS.md): architecture decision records.
- [Diagnostics](docs/DIAGNOSTICS.md): the DNS and HTTP tools, allowlist, demo Worker, limits and limitations. [Threat model](docs/THREAT-MODEL.md). [Phase 3 review](docs/reviews/PHASE-3-REVIEW.md). [Public-readiness review](docs/reviews/PUBLIC-READINESS-REVIEW.md).
- [Model evaluation](docs/MODEL-EVALUATION.md): how the model was chosen, results, and the Phase 3 run with diagnostics.
- [Costs](docs/COSTS.md): Free plan allowances, usage estimates and cost controls (target: $0 a month).
- [Security](SECURITY.md): controls in place and how to report a vulnerability.
- [AI prompt history](PROMPTS.md): the development prompts given to the AI coding assistant, as the assignment requires.

## Author

Vamsi Krishna Samboju · [samboju.com](https://samboju.com) · [github.com/sambojuforge](https://github.com/sambojuforge)

## License

MIT; see [LICENSE](LICENSE). This project started from Cloudflare's [agents-starter](https://github.com/cloudflare/agents-starter) template. Cloudflare's copyright covers that original template. Vamsi Krishna Samboju's copyright covers the original contributions and modifications made for OpsPilot AI, and does not claim ownership of Cloudflare's template.
