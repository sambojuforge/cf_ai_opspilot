# Prompt: Production deployment strategy update

| Field | Value |
|---|---|
| Date | 2026-12-10, 2:51 AM US Central |
| Phase | 4 to 7 |
| AI tool | Claude (Claude Code in a Claude project) |
| Redactions | The production URL, which is shared only with the recruiting team (prompt entry 23). Added 2026-12-11: personal monthly cost targets, as [REDACTED — PERSONAL FINANCIAL TARGET]. |

**Context:** Six minutes after entry 21, which had replaced the public deployment with a repository reviewers run themselves. Phase 4 commit 3 was ready to commit and mock mode was being built. The owner amended entry 21 to keep a controlled public deployment as well.

## Prompt (verbatim, with documented redactions)

OpsPilot AI — Production Deployment Strategy Update
I have reconsidered our previous decision regarding public deployment.
While a repository-based submission satisfies the stated assignment requirements, a working public demonstration would better showcase our Cloudflare architecture, production engineering capabilities, security controls, financial governance and operational readiness.
Since we are implementing multiple layers of financial protection, security guardrails and an emergency kill switch, I would like to retain controlled public production deployment as part of our release plan.
Please treat this as an amendment to my previous prompt, not a replacement. Continue the current development work without restarting or discarding completed tasks.
1. Revised delivery strategy
Our intended deliverables are:

* Public GitHub repository with complete source code and documentation.
* Publicly accessible live application at [REDACTED — PRODUCTION URL].
* Local execution using the reviewer's own Cloudflare account.
* Mock execution without Cloudflare credentials.
* Recorded demonstration as a fallback.
* Actual test results, evaluation results and sanitized AI prompt history.

The Cloudflare recruiting team should ideally be able to evaluate the live application without creating an account, requesting access or configuring credentials.
2. Controlled public access
Do not expose unrestricted AI inference.
Implement or verify the following production safeguards:

* Global daily AI allowance: 7,000 Neurons.
* Per-session daily allowance: proposed 1,000 Neurons.
* Maximum 10 messages per session per day.
* Maximum 1,000 Neurons per turn.
* Maximum four model steps per turn.
* Conservative monthly AI spending target: [REDACTED — PERSONAL FINANCIAL TARGET].
* Atomic global budget reservation and reconciliation.
* Concurrency protection and fail-closed behavior.
* Protection against repeated anonymous session creation and distributed abuse.
* Edge-level rate limiting and bot protection where available within our existing subscription.
* Strict diagnostic target allowlists.
* Secure session management.
* Bounded Worker CPU consumption and Durable Object resource usage.
* Private administrative controls.
* Disabled public workers.dev and preview endpoints.

Review these proposed limits against actual evaluation results and recommend adjustments if they would prevent a meaningful recruiter demonstration. Do not increase the overall financial budget without my approval.
3. Graceful degradation
When the global AI budget is exhausted, the monthly AI spending threshold is reached, or live AI is manually paused:

* Stop initiating new AI inference requests.
* Prevent retries and alternative execution paths from bypassing the restrictions.
* Provide a clear user-facing explanation.
* Allow visitors to explore a clearly labeled simulated demonstration.
* Prefer entirely client-side simulated functionality to minimize additional backend resource consumption.

The application should remain useful for evaluation even when live inference is unavailable.
4. Emergency kill switch
Preserve the previously proposed operating modes:

* NORMAL
* AI_PAUSED
* MAINTENANCE

Ensure that the kill switch is securely controlled, persistent and enforced across all relevant execution paths, including existing WebSocket connections.
Document an independent Cloudflare-level emergency shutdown procedure in case application-level controls fail.
5. Financial protection
Our overall Cloudflare monthly expenditure target remains [REDACTED — PERSONAL FINANCIAL TARGET]:

* Workers Paid subscription: [REDACTED — PERSONAL FINANCIAL TARGET].
* Workers usage: [REDACTED — PERSONAL FINANCIAL TARGET].
* Durable Objects usage: [REDACTED — PERSONAL FINANCIAL TARGET].
* Workers AI usage: [REDACTED — PERSONAL FINANCIAL TARGET].
* Contingency reserve: [REDACTED — PERSONAL FINANCIAL TARGET].

The previously configured Cloudflare spending controls and account-wide budget alerts remain unchanged.
Recognize that these controls are not guaranteed absolute billing caps. Document residual financial risks, metering delays, enforcement limitations and emergency response procedures.
Do not introduce additional paid services without my explicit approval.
6. Mandatory production release gates
Before requesting approval for public deployment, verify:

* Global and monthly budget enforcement.
* Concurrent request handling.
* Session quota enforcement.
* Denial-of-wallet protection.
* Emergency kill switch functionality.
* Existing WebSocket shutdown behavior.
* Graceful degradation to simulated mode.
* Unauthorized access prevention.
* Prevention of alternative endpoint bypasses.
* Secret scanning and public repository readiness.
* Production configuration isolation from development allowances.

Use mocked inference for abuse and financial enforcement tests wherever possible.
If any critical security or financial protection fails, do not proceed with public deployment.
7. Execution priority
Continue the accelerated MVP completion plan.
Avoid unnecessary architectural changes, additional features, repeated evaluations or scope expansion.
Our primary objective remains submitting my Cloudflare job application as soon as possible.
If public deployment introduces significant delays or unresolved financial risks, prioritize completing the repository-based submission and report the remaining production blockers separately.
Continue working on the dev branch and keep the repository private until final approval.
Do not merge into main, modify DNS, deploy to production, expose public endpoints or make the repository public without my explicit approval.
Please acknowledge this amendment, incorporate it into the existing implementation plan and continue the authorized development work.

## Editorial notes (added 2026-12-11)

- The safeguards above were proposed requirements at this point, not verified implementation. What was built and verified is recorded in `docs/reviews/RELEASE-GATES.md` and `SECURITY.md`.
- Later decisions: entries 23 and 24 made the deployment unlisted (shared directly, not advertised); entry 26 deferred edge rate limiting (no WAF rule, no Bot Fight Mode); entry 31 removed the recorded demonstration.
- Numeric Neuron, message, step and per-turn limits are application configuration defaults that the repository publishes (README, `src/limits.ts`, `docs/COSTS.md`), so they are kept as written. They are not account billing settings.

## Validation

- Copied from the stored conversation; reviewed for personal information, credentials and account identifiers.
- Scanned with Gitleaks before commit.
