# Prompt: Development resumption and final release strategy

| Field | Value |
|---|---|
| Date | 2026-12-10, 11:38 AM US Central |
| Phase | 4 to 7 |
| AI tool | Claude (Claude Code in a Claude project) |
| Redactions | The production URL, as [REDACTED — PRODUCTION URL], because the app is unlisted (this entry, section 5). Added 2026-12-11: account dashboard spending limits and alerts, as [REDACTED — ACCOUNT BILLING SETTING]; personal monthly cost targets, as [REDACTED — PERSONAL FINANCIAL TARGET]; two sentences about the owner's AI subscription usage limit and conversation size, marked as editorial omissions. Everything else is verbatim. |

**Context:** Sent when development resumed the next morning. The release batch from entries 21 and 22 (mock mode, simulated demo, release gates, README) was built and tested but not yet committed. This entry makes the production app unlisted and asks for a handover document.

## Prompt (verbatim excerpt, with documented omissions)

OpsPilot AI — Development Resumption and Final Release Strategy
I am resuming OpsPilot AI development today [EDITORIAL OMISSION — personal AI subscription and usage-limit detail].
Our primary objective is to complete the project and submit my Cloudflare job application as soon as possible, without compromising essential security, reliability or financial safeguards.
Please treat the following instructions as the finalized project direction, incorporating all previously approved requirements.
1. Review and recover the current development state
Before making further changes:

* Review the current repository state, branch, recent commits and uncommitted changes.
* Identify any incomplete operations interrupted by the Claude usage limit.
* Confirm completed and pending development phases.
* Review existing evaluation results, test results and implementation status.
* Identify any genuine blockers.
* Do not repeat completed work unnecessarily.

2. Optimize Claude context and usage
[EDITORIAL OMISSION — personal AI subscription and usage-limit detail]
Please create or update a concise but comprehensive development handover document in the repository, preferably under the existing documentation structure.
The handover must capture:

* Project objectives and Cloudflare assignment requirements.
* Current architecture and technology stack.
* Repository structure and development workflow.
* Completed implementation phases.
* Pending implementation tasks.
* Existing evaluation and test results.
* Security and privacy requirements.
* Financial safeguards and resource limits.
* Final production deployment strategy.
* Public repository publication requirements.
* Exact next steps, relevant files, commands and acceptance criteria.
* Outstanding risks and known limitations.
* Required approval gates.

Reuse existing documentation wherever possible instead of duplicating it.
Preserve the actual sanitized AI prompt history separately, as required by the Cloudflare assignment.
Prepare a concise continuation prompt that I can use in a fresh conversation within the same Claude project.
3. Cloudflare subscription and financial safeguards
I have successfully upgraded my Cloudflare account to the Workers Paid plan at $5 per month.
The following Cloudflare-native financial controls have been configured:
Workers

* Automatic usage blocking enabled.
* Spending limit: [REDACTED — ACCOUNT BILLING SETTING] per billing cycle.
* Early warning email: [REDACTED — ACCOUNT BILLING SETTING].
* Critical warning email: [REDACTED — ACCOUNT BILLING SETTING].

Durable Objects

* Automatic usage blocking enabled.
* Spending limit: [REDACTED — ACCOUNT BILLING SETTING] per billing cycle.
* Early warning email: [REDACTED — ACCOUNT BILLING SETTING].
* Critical warning email: [REDACTED — ACCOUNT BILLING SETTING].

Account-wide budget alerts

* Early warning: [REDACTED — ACCOUNT BILLING SETTING].
* Critical warning: [REDACTED — ACCOUNT BILLING SETTING].
* Budget reached: [REDACTED — ACCOUNT BILLING SETTING].

Overall monthly financial target

* Workers Paid subscription: [REDACTED — PERSONAL FINANCIAL TARGET].
* Workers usage: [REDACTED — PERSONAL FINANCIAL TARGET].
* Durable Objects usage: [REDACTED — PERSONAL FINANCIAL TARGET].
* Workers AI usage: [REDACTED — PERSONAL FINANCIAL TARGET].
* Contingency reserve: [REDACTED — PERSONAL FINANCIAL TARGET].
* Total target: [REDACTED — PERSONAL FINANCIAL TARGET].

These are financial targets and safeguards, not guaranteed absolute billing caps.
Account-wide alerts are notification-only. Workers and Durable Objects have native usage blocking configured, subject to Cloudflare's enforcement limitations.
Do not introduce additional paid services or increase the approved financial budget without my explicit approval.
4. Resume live AI development and evaluation
We no longer need to wait for the daily free Neuron allowance reset.
Verify current Workers AI pricing, account consumption and estimated evaluation costs before initiating additional live inference.
Retain the previously proposed bounded local-development-only evaluation allowance of up to 50,000 additional Neurons, subject to the approved financial budget and actual usage tracking.
This increased development allowance must never propagate to production.
Proceed with:

* Pending Phase 3 live evaluation.
* Previously agreed acceptance criteria.
* Essential functional and safety fixes.
* Targeted regression testing.
* Remaining Phase 4 implementation.
* Final security, financial and operational validation.

Avoid unnecessary repeated evaluations, excessive model calls, model changes and nonessential feature development.
5. Final production deployment strategy
We will retain a working production deployment at:
[REDACTED — PRODUCTION URL]
However, the production website will be unlisted and will not be publicly advertised.
The live demonstration URL will be shared directly with the Cloudflare recruiting team through my job application and subsequent recruiter communications if necessary.
The objective is to provide recruiters with immediate access to a working application without requiring them to create an account, configure credentials or contact me for authorization.
Recognize that an unlisted website remains publicly accessible and discoverable. Reduced discoverability is not a substitute for security controls.
Implement or verify the following:

* Appropriate noindex directives.
* No public sitemap advertising the application.
* Disabled public workers.dev endpoints.
* Disabled public preview URLs.
* No alternate endpoints that bypass application protections.
* No public administrative dashboard.
* No production credentials or sensitive configuration in public assets.

6. Public repository and portfolio strategy
The GitHub repository will eventually be public.
The public repository must include:

* Complete application source code.
* Professional README.
* Architecture documentation and diagrams.
* Cloudflare assignment requirement mapping.
* Verified quick-start instructions.
* Local mock execution instructions.
* Local live execution instructions.
* Automated test results.
* Actual AI evaluation results.
* Security architecture and threat model.
* Financial governance documentation.
* Known limitations.
* Actual sanitized AI prompt history.
* Licensing and attribution.

Do not advertise the actual production website URL in:

* README files.
* Source code.
* Public configuration files.
* Deployment documentation.
* Public prompt history.
* Screenshots.
* Recorded demonstrations.
* GitHub repository metadata.
* Public portfolio documentation.

Use configurable variables, placeholders and private deployment configuration wherever necessary.
Review the complete Git history and public repository assets for accidental disclosure of production-specific information before publication.
The README should explain that a working Cloudflare production deployment exists and that its URL has been provided separately to the Cloudflare recruiting team.
My personal portfolio at https://samboju.com will eventually showcase OpsPilot as an AI infrastructure engineering project, including architecture, screenshots, documentation and the public GitHub repository, without advertising the live application endpoint.
7. Independent local execution
The repository must support two execution modes.
Mock mode

* No Cloudflare account or credentials required.
* No live Workers AI inference.
* Representative simulated incident workflows.
* Clearly labeled simulated responses.
* Ability to explore application functionality without generating AI inference charges.

Live mode

* Reviewers use their own Cloudflare account.
* Prefer standard Wrangler authentication.
* Provide documented environment variable and secret configuration.
* Do not require my account identifiers, API tokens or credentials.
* Ensure inference consumption is attributed to the reviewer's configured Cloudflare account.

Verify the actual setup process from a clean repository checkout before publication.
8. Production financial protection and abuse prevention
Preserve or implement the following production safeguards:

* Global daily AI allowance: 7,000 Neurons.
* Proposed per-session daily allowance: 1,000 Neurons.
* Maximum 10 messages per session per day.
* Maximum 1,000 Neurons per turn.
* Maximum four model steps per turn.
* Conservative monthly AI spending target: [REDACTED — PERSONAL FINANCIAL TARGET].
* Atomic global budget reservation before inference.
* Reconciliation against actual or conservatively estimated consumption.
* Concurrency protection.
* Fail-closed budget enforcement.
* Protection against repeated anonymous session creation.
* Protection against denial-of-wallet attacks.
* Bounded retries and inference loops.
* Edge rate limiting and bot protection where available under our existing subscription.
* Bounded Worker CPU consumption.
* Bounded Durable Object operations and storage.
* Strict diagnostic target allowlists.
* Secure session management.
* Existing privacy and data retention requirements.

Validate the proposed production limits against actual evaluation results. Recommend adjustments only if necessary to support a meaningful recruiter demonstration, without increasing the approved financial budget.
Review whether Cloudflare AI Gateway offers useful additional spending protection, but do not introduce unnecessary integration or additional paid services.
9. Emergency kill switch and graceful degradation
Implement or verify a minimal, persistent, securely controlled emergency kill switch with the following operating modes:

* NORMAL: Application operates within approved resource limits.
* AI_PAUSED: Live AI inference and expensive diagnostic operations are disabled.
* MAINTENANCE: Dynamic application operations are disabled and a lightweight maintenance response is returned.

Requirements:

* Secure owner-only administration.
* Ability to change operating modes without a full redeployment.
* Enforcement across all relevant execution paths.
* Enforcement across existing WebSocket connections.
* No new expensive operations or retries after shutdown.
* Automatic rejection of inference when applicable budgets are exhausted.
* Fail-closed behavior if required controls become unavailable.
* Clear user-facing messages.
* Documented recovery procedures.

When live inference is unavailable, allow visitors to explore a clearly labeled simulated demonstration, preferably running entirely client-side.
Document an independent Cloudflare-level emergency shutdown and endpoint isolation procedure in case application-level controls fail.
10. Mandatory production release gates
Before requesting approval for production deployment, verify:

* All four Cloudflare assignment requirements are satisfied.
* Required live AI evaluations pass.
* Essential functionality works.
* Global and monthly budget enforcement works.
* Concurrent requests cannot bypass resource limits.
* Session quotas and rate limits work.
* Emergency kill switch works.
* Existing WebSocket connections respect shutdown controls.
* Graceful degradation works.
* Unauthorized administrative access is prevented.
* Alternative endpoint bypasses are prevented.
* Diagnostic restrictions and SSRF protections work.
* Cross-session data isolation works.
* Development and production configurations remain isolated.
* Secret scanning passes.
* Public repository readiness review passes.
* Local mock and live setup instructions are verified.

Use mocked inference for security, abuse prevention and budget enforcement tests wherever practical.
Do not proceed with public deployment if critical security or financial protection tests fail.
11. Accelerated completion plan
Prioritize the remaining work in the following order:

1. Recover and verify the current development state.
2. Prepare the development handover and fresh-conversation continuation prompt.
3. Complete pending Phase 3 live evaluation.
4. Fix essential issues using targeted regression tests.
5. Complete remaining Phase 4 functionality.
6. Implement and validate financial safeguards and the emergency kill switch.
7. Complete Phase 5 security, testing, documentation and public-readiness validation.
8. Prepare Phase 6 production deployment.
9. Deploy and perform bounded production smoke testing after my approval.
10. Prepare screenshots and a concise recorded demonstration.
11. Publish the sanitized GitHub repository after my approval.
12. Prepare the final Cloudflare job application submission information.

If production deployment introduces significant delays or unresolved financial risks, prioritize completing the repository-based assignment submission and report the remaining deployment blockers separately.
12. Git and release governance

* Continue development on the dev branch.
* Keep the GitHub repository private until final approval.
* Preserve existing licensing and attribution.
* Maintain the actual sanitized AI prompt history.
* Keep credentials and production-specific configuration private.
* Do not merge into main without my explicit approval.
* Do not modify DNS without my explicit approval.
* Do not execute production deployment without my explicit approval.
* Do not expose public endpoints without my explicit approval.
* Do not make the GitHub repository public without my explicit approval.

13. Execution priorities
We have finalized the architecture, financial governance and release visibility strategy.
Do not restart development, revisit settled architectural decisions or introduce unnecessary scope expansion.
My immediate objective is to submit a high-quality Cloudflare job application at the earliest practical opportunity.
Please begin by reviewing the current repository state, preparing the development handover and providing the continuation prompt for a fresh Claude conversation.
Keep your response concise and focus on execution rather than repeating the entire project plan.

## Editorial notes (added 2026-12-11)

- Section 5 states the key visibility rule kept throughout: an unlisted website is still publicly reachable and discoverable, so it is not access-controlled and needs the same security controls.
- Entry 24 followed twelve minutes later as the consolidated master plan. Later decisions: entry 26 (no WAF rule), entry 30 (final repository architecture), entry 31 (no recorded demonstration, which item 10 of section 11 had asked for).
- Numeric Neuron, message, step and per-turn limits are application configuration defaults that the repository publishes (README, `src/limits.ts`, `docs/COSTS.md`), so they are kept as written. They are not account billing settings.

## Validation

- Copied from the stored conversation; reviewed for personal information, credentials and account identifiers.
- Scanned with Gitleaks before commit.
