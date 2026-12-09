# Prompt: Phase 2 clarification questions

| Field | Value |
|---|---|
| Date | 2026-12-09 |
| Phase | 2, Assignment MVP (design) |
| AI tool | Claude (Claude Code in a Claude project) |
| Redactions | None needed |

**Context:** Claude had published the Phase 2 design (incident agent, sessions, usage budgets, model evaluation) and asked for approval.

## Prompt (verbatim)

I am supportive of the proposed Phase 2 direction, including session security, routing guards, AI usage controls, and model evaluation.
Before proceeding with implementation, please summarize the following:

1. The proposed global daily, per-session, and per-message AI usage budgets.
2. Estimated Workers AI neuron consumption during development and model evaluation.
3. How session cookies are generated, signed, validated, expired, and protected.
4. How session isolation is enforced for Durable Objects, API endpoints, and WebSocket connections.
5. The model evaluation methodology, evaluation criteria, and estimated resource consumption.
6. How signing secrets will be generated and stored securely in local development and production.
7. How we will prevent unauthorized access, prompt injection, excessive tool execution, and unexpected infrastructure costs.

I want to retain model evaluation because it demonstrates evidence-based engineering decisions.
Our existing requirements remain unchanged:

* Development exclusively on the dev branch and localhost.
* No public deployments or preview URLs.
* Cloudflare Free plan as the initial target.
* No paid services without explicit approval.
* No sensitive information committed to Git.
* No changes to existing domains or DNS.
* Main branch remains unchanged.
* Incremental commits with validation and security scanning.
* Preserve sanitized AI-assisted development prompt history.

Once these details are confirmed, we can proceed with Phase 2.

## AI response summary

Claude answered all seven points: budgets (7,000 Neurons a day globally, 2,000 per session, 20 messages a day, a new 1,000-Neuron cap per turn), Neuron estimates (0 for tests, about 500 per manual turn, 2,500 to 4,500 for the evaluation), the signed cookie design, session isolation through server-built agent names and routing hooks, the evaluation method and pass bar, secret generation and storage, and the controls against unauthorized access, prompt injection, excessive tool use and unexpected cost.
