# Prompt: Revised release strategy and accelerated completion

| Field | Value |
|---|---|
| Date | 2026-12-10, 2:45 AM US Central |
| Phase | 4 to 7 |
| AI tool | Claude (Claude Code in a Claude project) |
| Redactions | The production URL, as [REDACTED — PRODUCTION URL], because the app is unlisted (prompt entry 23). Added 2026-12-11: account dashboard spending limits and alerts, as [REDACTED — ACCOUNT BILLING SETTING], and the personal monthly cost target, as [REDACTED — PERSONAL FINANCIAL TARGET]. |

**Context:** Phase 3 had passed its evaluation and the safeguards from entry 20 were committed. Phase 4 commit 3 (AI narrative and runbooks) was being built. The owner changed the release from a public deployment to a repository reviewers run themselves.

## Prompt (verbatim, with documented redactions)

OpsPilot AI — Revised Release Strategy and Accelerated Completion
I have reconsidered our public deployment strategy due to the financial and security risks of exposing live AI inference to anonymous internet users.
The Cloudflare job assignment requests a GitHub repository URL and AI prompt history. Based on the assignment instructions available to us, a publicly accessible live AI application is not explicitly mandatory.
Our immediate priority is completing the project and submitting my Cloudflare job application as soon as possible.
1. Completed Cloudflare configuration
I have upgraded to the Workers Paid plan at $5 per month.
I have configured:

* Workers automatic spending limit: [REDACTED — ACCOUNT BILLING SETTING] per billing cycle.
* Durable Objects automatic spending limit: [REDACTED — ACCOUNT BILLING SETTING] per billing cycle.
* Early and critical product-level alerts: [REDACTED — ACCOUNT BILLING SETTING].
* Account-wide usage budget alerts: [REDACTED — ACCOUNT BILLING SETTING].

Our target monthly Cloudflare expenditure remains [REDACTED — PERSONAL FINANCIAL TARGET], including the subscription. This is a financial target, not a guaranteed billing cap.
We no longer need to wait for the daily free Neuron allowance reset.
2. Revised immediate release strategy
Prioritize a complete, professional, publicly accessible GitHub repository that reviewers can clone and run locally.
Do not make live AI inference publicly accessible through my Cloudflare account.
The repository should support two execution modes:
Mock mode

* No Cloudflare account or credentials required.
* No live AI inference charges.
* Allow reviewers to explore the application interface, incident workflows, evidence collection, reports and representative simulated AI responses.
* Clearly identify simulated responses as mock data.

Live mode

* Reviewers authenticate using their own Cloudflare account.
* Use standard Wrangler authentication wherever possible.
* Provide clear instructions for configuring Workers AI bindings and required local secrets.
* Do not require reviewers to use my Cloudflare account, credentials, account identifiers or API tokens.
* Ensure live AI consumption is attributed to the reviewer's configured Cloudflare account.

Review and verify the actual local setup process from a clean repository checkout.
3. Complete remaining development immediately
Continue with the previously approved accelerated MVP completion plan.

* Review current repository and phase completion status.
* Complete the pending 21-case Phase 3 live evaluation.
* Maintain previously agreed acceptance criteria.
* Fix essential functional and safety issues using targeted regression testing.
* Complete remaining Phase 4 functionality.
* Complete security, quality, testing and public-readiness validation.
* Maintain a configurable, bounded local development evaluation allowance of up to 50,000 additional Neurons, subject to approved financial limits.

Avoid unnecessary repeated evaluations, model changes and scope expansion.
4. Preserve financial and security safeguards
Preserve existing production daily, per-session, per-turn, message and model-step limits.
Implement or verify atomic global budget enforcement, conservative monthly AI limits, fail-closed behavior and a minimal secure emergency kill switch.
Keep local development and production configurations strictly separated.
Evaluate AI Gateway spending policies, but defer integration if it is unnecessary for the immediate repository-based release.
Do not introduce additional paid services without my explicit approval.
5. Professional GitHub presentation
Prepare the repository with:

* Professional README.
* Clear project overview and use cases.
* Cloudflare architecture diagram.
* Explanation of how the application satisfies each assignment requirement.
* Verified quick-start instructions.
* Mock and live execution instructions.
* Application screenshots.
* A concise demonstration video recording plan.
* Test and evaluation results.
* Security architecture and threat model.
* Resource governance and cost-management documentation.
* Known limitations.
* Actual sanitized AI prompt history.
* Appropriate licensing and attribution.

Make the project easy for a recruiter or engineer to understand without having to run it.
Do not fabricate evaluation results or demonstration evidence.
6. Future protected production showcase
Retain the intended production domain:
[REDACTED — PRODUCTION URL]
Our eventual preferred architecture is:

* Public static project showcase.
* Public simulated demonstration that does not invoke Workers AI.
* Protected live AI demonstration requiring explicit authorization.
* Cloudflare Access or an equivalent secure authentication mechanism for live functionality.
* No anonymous public AI inference.
* No public administrative dashboard.
* No alternate endpoint that bypasses authentication or budget enforcement.

Treat this production showcase as a separate release milestone. Do not delay the job application for it unless explicitly required by the assignment.
7. Git and release governance
Continue development on the dev branch.
Keep the repository private until the final public-readiness review is complete.
Preserve licensing, security, privacy, data retention and infrastructure protection requirements.
Do not merge into main, modify DNS, execute the production deployment workflow, expose live AI endpoints or make the repository public without my explicit approval.
8. Execution priority
Review this revised strategy against our current implementation and identify the minimum remaining work required for a strong repository-based submission.
Reuse existing components wherever possible.
Proceed with authorized development and testing without unnecessary intermediate approval requests.
Our primary objective is submitting a high-quality Cloudflare job application at the earliest practical opportunity, while avoiding unnecessary financial exposure.
Provide a concise completion plan, then proceed with the remaining work.

## Editorial notes (added 2026-12-11)

- This was an intermediate release strategy. Six minutes later entry 22 amended it to keep a controlled public production deployment, and entries 23 and 24 made that deployment unlisted. The decision above is recorded as it was made; it does not describe the final implementation.
- The "demonstration video recording plan" requirement was later removed by entry 31.
- Numeric Neuron, message, step and per-turn limits are application configuration defaults that the repository publishes (README, `src/limits.ts`, `docs/COSTS.md`), so they are kept as written. They are not account billing settings.

## Outcome

Claude mapped the strategy onto the existing work: the Phase 3 evaluation had already passed, and the safeguards were committed. The remaining work was the Phase 4 commit and its `knowledge` evaluation, a mock mode needing no Cloudflare account, live-mode instructions for the reviewer's own account, a clean-checkout check with real mock-mode screenshots, a README rewrite and final validation. The production showcase became a separate later milestone.
