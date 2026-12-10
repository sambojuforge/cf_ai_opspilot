# Prompt: Mandatory FinOps and cost-management policy

| Field | Value |
|---|---|
| Date | 2026-12-09 |
| Phase | 1, Foundation |
| AI tool | Claude (Claude Code in a Claude project) |
| Redactions | None needed |

## Prompt (verbatim)

I will run the group 9 commands soon but first

Add a mandatory FinOps and cost-management policy to the OpsPilot AI project.
My objective is to develop, test, deploy, and initially operate OpsPilot AI using Cloudflare's Free plan without incurring additional infrastructure costs.
Requirements:

* Prefer free-tier Cloudflare services throughout development.
* Do not upgrade to any paid subscription or enable billable services without my explicit approval.
* Verify current Cloudflare pricing, free allowances, and service limits using official documentation.
* Monitor Workers AI neuron consumption, including inference requests from local development.
* Implement configurable per-session and global daily AI usage limits.
* Limit input tokens, output tokens, conversation context, and agent tool-calling iterations.
* Implement rate limiting and abuse prevention.
* Use mocked AI responses for automated tests wherever practical to avoid unnecessary inference costs.
* Ensure persistent WebSocket connections and Durable Objects use hibernation where appropriate.
* Prevent unnecessary background processing, polling, and recurring AI calls.
* Implement graceful degradation when free-tier limits are approached or exceeded.
* Ensure alternative endpoints cannot bypass usage controls.
* Document estimated costs for development, demonstration, and public usage.
* Create docs/COSTS.md with pricing references, assumptions, free-tier allowances, usage monitoring instructions, and potential scaling costs.
* Document cost optimization decisions in the architecture decision records.
* Treat $0 per month in additional infrastructure costs as the initial target.
* If a paid plan becomes necessary, explain the technical reason, expected monthly cost, alternatives, and potential overage risks before requesting my approval.

Cost efficiency and predictable resource consumption must be treated as core engineering requirements alongside security, reliability, and maintainability.

## AI response summary

- Checked Cloudflare's pricing and limits pages for Workers, Workers AI, Durable Objects and the Agents SDK. Findings are in `docs/COSTS.md`, each with its source link and check date.
- Wrote `docs/COSTS.md`: free allowances, per-model Neuron estimates, development, demonstration and public scenarios, planned controls, monitoring steps, and scaling costs.
- Added ADR-011 (Free plan only, $0 target). It supersedes the Phase 0 recommendation to enable Workers Paid in Phase 2.
- Updated `ROADMAP.md` so that Phase 2 includes Neuron budgets and cost-aware model evaluation.
- Added FinOps rules to `CLAUDE.md`.
- The usage controls are designed but not yet implemented. They are built and tested in Phase 2, with the agent.

## Validation

- Gitleaks and detect-secrets scans of the changed files; manual review for personal information.
- Pricing figures are marked with the date they were checked and must be checked again before release.
