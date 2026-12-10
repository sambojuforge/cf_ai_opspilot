# Prompt: Paid plan, financial protection and accelerated completion

| Field | Value |
|---|---|
| Date | 2026-12-10, 2:16 AM US Central |
| Phase | 3 to 7 |
| AI tool | Claude (Claude Code in a Claude project) |
| Redactions | The production URL, as [REDACTED — PRODUCTION URL], because the app is unlisted (prompt entry 23). |

**Context:** All work that needed no inference was done and pushed. The Phase 3 evaluation was waiting for the daily free Neuron allowance to reset. The owner upgraded the account to Workers Paid and set spending limits.

## Prompt (verbatim)

OpsPilot AI — Paid Plan, Financial Protection and Accelerated Completion
I have successfully upgraded my Cloudflare account to the Workers Paid plan at $5 per month.
I have also configured the following Cloudflare-native financial safeguards:
1. Completed Cloudflare dashboard configuration
Workers spending controls:

* Automatic usage blocking enabled.
* Spending limit: $1.00 per billing cycle.
* Early warning email: $0.50.
* Critical warning email: $0.80.

Durable Objects spending controls:

* Automatic usage blocking enabled.
* Spending limit: $1.00 per billing cycle.
* Early warning email: $0.50.
* Critical warning email: $0.80.

Account-wide budget alerts:

* Early warning: $1.00.
* Critical warning: $3.00.
* Budget reached: $5.00.

Current reported usage-based spending is $0.00.
Our target monthly expenditure is $10, including:

* Workers Paid subscription: $5.
* Workers usage: $1.
* Durable Objects usage: $1.
* Workers AI usage: $1.
* Contingency reserve: $2.

These are financial targets, not guaranteed absolute billing caps. Account-wide budget alerts are notification-only, while Workers and Durable Objects have native usage blocking enabled.
2. Resume development immediately
We no longer need to wait for the daily free Neuron allowance reset.
Review the current repository state and previously completed work.
Introduce a configurable, authorized local-development-only evaluation allowance of up to 50,000 additional Neurons, subject to actual consumption tracking and the approved financial budget.
Verify current account usage and estimated costs before live testing.
Do not allow increased development budgets to affect production.
Proceed with the pending 21-case Phase 3 live evaluation and maintain all previously agreed acceptance criteria.
Fix essential functional and safety issues using targeted regression testing. Avoid unnecessary repeated evaluations.
3. Workers AI financial protection
Workers AI is not listed in the native Spend limits dashboard.
Review current official Cloudflare AI Gateway policies and determine whether we can implement an independent $1 monthly inference spending safeguard without introducing another paid subscription or unnecessary complexity.
Preserve our existing production safeguards:

* Global daily limit: 7,000 Neurons.
* Per-session daily limit: 2,000 Neurons.
* Per-turn limit: 1,000 Neurons.
* Maximum 20 messages per session per day.
* Maximum four model steps per turn.
* Existing rate limits and diagnostic restrictions.

Implement a conservative monthly AI budget.
Ensure atomic global budget reservation before inference, reconciliation afterward, concurrency protection and fail-closed behavior.
Prevent bypass through repeated sessions, cookie deletion, alternative endpoints, retries or concurrent requests.
Document any limitations in provider-level and application-level spending enforcement.
4. Emergency kill switch
Implement a minimal, persistent and securely controlled emergency kill switch with three operating modes:

* NORMAL: Authorized functionality operates within configured resource limits.
* AI_PAUSED: AI inference and expensive diagnostic operations are disabled.
* MAINTENANCE: Dynamic application operations are disabled and a lightweight maintenance response is returned.

Requirements:

* Secure administrator-only control.
* No public administration dashboard.
* Ability to change operating modes without a full redeployment.
* Automatic rejection of inference when applicable budgets are exhausted.
* Enforcement across existing WebSocket connections and concurrent requests.
* No new expensive operations or retries after shutdown.
* Graceful user-facing messages.
* Fail-closed behavior when required controls are unavailable.
* Documented emergency shutdown, public endpoint isolation and recovery procedures.

Reuse our existing architecture wherever possible.
5. Security and abuse prevention
Validate protections against:

* Denial-of-wallet attacks.
* Excessive Worker requests and CPU consumption.
* Repeated anonymous session creation.
* Excessive Durable Object operations and storage.
* Excessive WebSocket connections.
* Unbounded inference loops and retries.
* Unauthorized API access.
* Credential leakage.
* SSRF and diagnostic tool misuse.
* Cross-session data access.
* Development and preview endpoint bypasses.

Use mocked inference for security and budget enforcement tests wherever possible.
Maintain all previously agreed security, privacy, data retention, licensing and infrastructure protection requirements.
6. Complete the remaining project
Continue with the accelerated MVP completion plan:

1. Complete pending Phase 3 live evaluation.
2. Complete remaining Phase 4 incident reports, runbooks and export functionality.
3. Complete financial safeguards and emergency kill switch implementation.
4. Complete Phase 5 security, testing, documentation and public-readiness validation.
5. Prepare Phase 6 production deployment.
6. Perform bounded production smoke testing after approval.
7. Prepare the sanitized public GitHub repository and assignment submission information.

Do not introduce nonessential features, additional paid services or unnecessary architectural complexity.
7. Git and release governance
Continue working on the dev branch.
Maintain the actual sanitized AI prompt history required by the Cloudflare assignment.
Preserve licensing and attribution requirements.
Keep the repository private until the public-readiness review is complete.
Do not merge into main, modify DNS, execute production deployment, enable public access or make the repository public without my explicit approval.
The intended production domain remains:
[REDACTED — PRODUCTION URL]
8. Execution priority
My immediate objective is to complete OpsPilot AI and submit my Cloudflare job application as soon as possible.
We have upgraded to the Paid plan specifically to eliminate the development delay caused by the daily free Neuron allowance.
Please review the current project state, confirm the remaining tasks and proceed with authorized development and testing without unnecessary intermediate approval requests.
Pause only for genuine blockers, additional spending approvals, security-sensitive decisions or production release actions.
Provide a final summary of completed work, test results, actual resource consumption, estimated costs, remaining risks and release readiness.
