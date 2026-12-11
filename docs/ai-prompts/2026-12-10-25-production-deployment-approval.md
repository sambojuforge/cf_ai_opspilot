# Prompt: Production deployment approval

| Field | Value |
|---|---|
| Date | 2026-12-10, 12:40 PM US Central |
| Phase | 6 |
| AI tool | Claude (Claude Code in a Claude project) |
| Redactions | The production hostname (2 mentions), as [REDACTED — PRODUCTION URL], because the app is unlisted (prompt entry 23). Added 2026-12-11: the personal monthly cost target, as [REDACTED — PERSONAL FINANCIAL TARGET]. |

**Context:** Claude had reported that all repository-side release gates passed and asked the owner to choose a deployment option. The owner chose deployment with one WAF rate-limiting rule, with the conditions below.

## Prompt (verbatim, with documented redactions)

I approve Option A — Deploy with WAF rule, subject to the following final verification requirements.
Proceed with the controlled production deployment plan for the unlisted OpsPilot AI application.
Production build and secret protection
Before merging or deploying, please address the reported local check:dist failure.
I understand that the local development setup copies .dev.vars into the build and that CI does not contain this file. However, please explicitly verify that:

* Production builds cannot contain .dev.vars, local environment files or sensitive credentials.
* The production CI/CD workflow runs check:dist successfully and blocks deployment if it fails.
* No secrets are included in publicly served static assets.
* Production deployment uses a clean CI-generated build rather than existing local build artifacts.
* The production SESSION_SECRET is securely configured and differs from the development secret.

Do not weaken the existing security checks to accommodate local development behavior.
Deployment approval
I authorize the following activities, subject to successful verification:

* Commit the remaining release-readiness documentation to dev.
* Prepare and merge the approved PR from dev into main.
* Configure the required least-privilege GitHub deployment credentials, with my assistance.
* Execute the manual production deployment workflow.
* Configure the production SESSION_SECRET securely.
* Attach the approved custom domain, [REDACTED — PRODUCTION URL].
* Create the required custom domain DNS configuration.
* Configure one free WAF rate-limit rule scoped exclusively to [REDACTED — PRODUCTION URL].
* Perform the bounded production smoke test using fewer than 1,000 Neurons.
* Perform a second controlled deployment if necessary to verify that the dashboard-managed custom domain remains attached.

Do not enable zone-wide Bot Fight Mode or introduce changes affecting my existing portfolio website or other infrastructure.
Explain the proposed WAF rule expression, rate threshold, mitigation duration and expected behavior before configuration.
Production financial safeguards
Retain all approved financial controls, including:

* Global daily allowance of 7,000 Neurons.
* Monthly allowance of 90,000 Neurons.
* Existing session and per-turn quotas.
* Atomic budget reservation and reconciliation.
* Fail-closed enforcement.
* Workers and Durable Objects spending limits.
* Account-wide budget alerts.
* Emergency kill switch.
* Graceful degradation and simulated demonstration.

Our overall monthly financial target remains [REDACTED — PERSONAL FINANCIAL TARGET].
Do not introduce additional paid services or increase the approved budget.
Production smoke testing
Start the production application in MAINTENANCE mode.
Where practical, configure and verify edge protection before enabling NORMAL mode.
Verify:

* HTTPS and secure session behavior.
* Production configuration isolation.
* No public workers.dev endpoint.
* No public preview endpoint.
* Appropriate noindex response headers.
* Hostname-specific WAF enforcement.
* Live chat functionality.
* Incident reports and runbooks.
* Persistent application state.
* Global and monthly budget enforcement.
* Emergency kill-switch operation.
* Existing WebSocket behavior when the operating mode changes.
* Graceful degradation and simulated demonstration.
* Custom domain persistence across subsequent deployments.

Confirm how authorized operating-mode changes are performed and whether they require a new Worker version or deployment. Our original requirement was to support emergency suspension without requiring a full application redeployment.
If a critical security or financial safeguard fails, immediately return the application to MAINTENANCE mode or isolate the public endpoint.
Repository visibility and confidentiality
The repository must remain private throughout deployment and production validation.
Do not advertise the production URL in public repository materials.
Do not rewrite Git history, force push, rename the repository or change its visibility without my separate explicit approval.
We will resolve the F1, F5 and F6 findings before public repository publication.
Execution
Guide me through the required GitHub and Cloudflare dashboard operations step by step.
Keep responses concise and focus on execution.
After deployment and smoke testing, provide the actual results, Neuron consumption, estimated costs, remaining risks and next steps.
Our priority remains completing the assignment and submitting my Cloudflare job application as soon as possible.

## Editorial notes (added 2026-12-11)

- The WAF rule approved here was not configured. Four minutes later entry 26 skipped it, because a Free-plan rate-limiting rule could not be scoped to the app hostname without affecting the rest of the zone (ADR-024).
- The `check:dist` concern was resolved as requested: CI builds from a clean checkout with no `.dev.vars`, runs `check:dist` and Gitleaks on the build output, and blocks deployment on failure; results in `docs/reviews/RELEASE-GATES.md`.
- Numeric Neuron, message, step and per-turn limits are application configuration defaults that the repository publishes (README, `src/limits.ts`, `docs/COSTS.md`), so they are kept as written. They are not account billing settings.

## Validation

- Copied from the stored conversation; reviewed for personal information, credentials and account identifiers.
- Scanned with Gitleaks before commit.
