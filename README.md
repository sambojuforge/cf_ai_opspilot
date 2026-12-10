# OpsPilot AI

OpsPilot AI is an AI-assisted incident investigation platform built on Cloudflare. An engineer describes a website or infrastructure incident in a chat, and an agent helps investigate it, keeps the incident's state, and records findings.

It is an independent portfolio project for a Cloudflare engineering assignment. It is not affiliated with or endorsed by Cloudflare.

> **Status: in development (Phase 1 of 7 complete).** The app runs only on the developer's machine and is not deployed. See [ROADMAP.md](docs/ROADMAP.md).

## What works today

- Chat UI (React, Vite) talking to an agent over a WebSocket.
- Anonymous sessions in a signed, `HttpOnly`, `Secure` cookie, and one agent per incident, built on the Cloudflare Agents SDK and backed by a SQLite Durable Object that keeps the conversation, the incident record, its timeline and findings.
- Agent tools to record findings and update the status, with model-independent guardrails in code: a finding must quote one of the user's chat messages, and the app stores a reference to that message. A resolution can only be proposed after the user asks to close the incident, and only the user's click confirms it. Tool-call text never reaches the user and is never executed ([ADR-015](docs/DESIGN-DECISIONS.md)).
- Automatic deletion after 7 days without activity, and user deletion of one or all incidents ([docs/DATA-RETENTION.md](docs/DATA-RETENTION.md)).
- Llama 3.3 70B on Workers AI (chosen by evaluation; configurable in `wrangler.jsonc`, see [docs/MODEL-EVALUATION.md](docs/MODEL-EVALUATION.md)) behind one usage gate: input and output token caps, per-turn, per-session and global daily Neuron budgets with atomic reservations, and message rate limits, with a plain message when a limit is reached ([docs/COSTS.md](docs/COSTS.md), [src/limits.ts](src/limits.ts)).
- An incident sidebar to create, switch between and delete incidents, with each incident's severity and status and the remaining daily usage.
- DNS lookups as evidence: the agent can look up the owner's portfolio hosts through Cloudflare's public resolver, and synthetic scenarios served by a local demo Worker through a service binding. Every result gets an evidence ID and a timeline entry, within strict limits ([docs/DIAGNOSTICS.md](docs/DIAGNOSTICS.md)).
- Tests with a mocked model, so CI never calls Workers AI.
- CI on every push: format, lint, typecheck, tests, build, dependency audit and a Gitleaks secret scan of the full history.

Still to come: the HTTP check, findings by category and the evidence view (rest of Phase 3), then reports, runbooks and the dashboard (Phases 4 and 5).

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

- [Development workflow](docs/DEVELOPMENT-WORKFLOW.md): branches, local-only development, CI, release process.
- [Design decisions](docs/DESIGN-DECISIONS.md): architecture decision records.
- [Diagnostics](docs/DIAGNOSTICS.md): the DNS tool, allowlist, demo Worker, limits and limitations. [Threat model](docs/THREAT-MODEL.md).
- [Costs](docs/COSTS.md): Free plan allowances, usage estimates and cost controls (target: $0 a month).
- [Security](SECURITY.md): controls in place and how to report a vulnerability.
- [AI prompt history](PROMPTS.md): the development prompts given to the AI coding assistant, as the assignment requires.

## Author

Vamsi Krishna Samboju · [samboju.com](https://samboju.com) · [github.com/sambojuforge](https://github.com/sambojuforge)

## License

MIT; see [LICENSE](LICENSE). This project started from Cloudflare's [agents-starter](https://github.com/cloudflare/agents-starter) template. Cloudflare's copyright covers that original template. Vamsi Krishna Samboju's copyright covers the original contributions and modifications made for OpsPilot AI, and does not claim ownership of Cloudflare's template.
