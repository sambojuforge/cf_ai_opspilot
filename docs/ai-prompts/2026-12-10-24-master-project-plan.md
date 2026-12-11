# Prompt: Master project plan

| Field | Value |
|---|---|
| Date | 2026-12-10, 11:50 AM US Central |
| Phase | 4 to 7 |
| AI tool | Claude (Claude Code in a Claude project) |
| Redactions | The production URL (2 mentions; one was in the omitted part of section 26), as [REDACTED — PRODUCTION URL], because the app is unlisted (prompt entry 23). Link formatting added by the chat app removed. Added 2026-12-11: the development repository name, as [REDACTED — PRIVATE REPOSITORY]; account dashboard spending limits and alerts, as [REDACTED — ACCOUNT BILLING SETTING]; personal monthly cost targets, as [REDACTED — PERSONAL FINANCIAL TARGET]; the AI subscription usage-limit and conversation-size sentences in sections 1 and 27, and the application-form instructions in section 26, marked as editorial omissions. All 32 sections and their numbering are kept; everything else is verbatim. |

**Context:** Sent twelve minutes after entry 23. It consolidates the earlier entries into one plan and adds requirements for the public repository, the unlisted deployment and the final application.

## Prompt (verbatim excerpt, with documented omissions)

OpsPilot AI — Master Project Plan, Architecture, Security, Financial Governance and Final Release
1. Project resumption and primary objective
[EDITORIAL OMISSION — personal AI subscription and usage-limit detail]
We will continue in this existing conversation to preserve development continuity, architectural context, implementation history and previously approved decisions.
Our primary objective is to complete a secure, functional, professionally presented AI-powered application on Cloudflare and submit my Cloudflare job application at the earliest practical opportunity.
This document consolidates our architectural, financial, security, operational and release decisions into a single master project plan.
Treat this document as the authoritative direction for remaining development. Where a requirement conflicts with an earlier instruction, identify the conflict and follow the latest explicitly approved direction.
Do not restart the project, discard completed implementation, unnecessarily repeat evaluations or introduce architectural changes without a demonstrated requirement.
We are building a high-quality technical assignment and professional portfolio project, not a commercial SaaS platform.
Prioritize execution, validation and delivery over additional feature development.
2. Original Cloudflare assignment requirements
The Cloudflare job application requests a GitHub repository URL for an optional AI-powered application assignment. Candidates completing the assignment may be fast-tracked.
The application should demonstrate:

1. An LLM, preferably using Cloudflare Workers AI, such as Llama 3.3, or an external LLM.
2. Workflow or coordination using Cloudflare Workers, Workflows, Durable Objects or equivalent supported Cloudflare capabilities.
3. User interaction through chat or voice.
4. Memory or persistent application state.

AI-assisted development is encouraged, but the actual AI prompt history must be included in the submission.
Reference documentation:

* https://developers.cloudflare.com/agents/
* https://agents.cloudflare.com/

OpsPilot AI must clearly demonstrate how its implementation satisfies each of these four requirements.
The assignment requests a repository URL. A publicly accessible live deployment is not explicitly mandatory in the assignment instructions available to us, but we intend to provide one to improve recruiter convenience and demonstrate production engineering capabilities.
Verify any additional repository naming or submission requirements against the actual assignment instructions before final publication. Do not assume an undocumented naming convention is mandatory.
3. Project identity and professional positioning
Project name: OpsPilot AI
Project category: AI-powered infrastructure incident response and reliability engineering assistant.
Intended audience:

* Site Reliability Engineers.
* DevOps Engineers.
* Platform Engineers.
* Cloud Infrastructure Engineers.
* Infrastructure Operations teams.
* Technical support and incident response teams.

The application should demonstrate my ability to combine AI infrastructure, cloud-native engineering, distributed state management, security, operational reliability, automation and financial governance.
The project should reflect my professional background as an experienced DevOps Engineer Lead and Senior Site Reliability Engineer.
The application should solve a recognizable infrastructure engineering problem rather than simply provide a generic chatbot interface.
The core use case is assisting engineers with structured infrastructure incident investigation, evidence collection, DNS and HTTP diagnostics, incident summaries, remediation recommendations and operational runbooks.
The application must distinguish observed evidence from AI-generated hypotheses and recommendations.
Do not imply that the application has production customers, commercial adoption or Cloudflare endorsement.
4. Recover and verify the current repository state
Before making additional implementation changes:

* Confirm the current repository location.
* Confirm the current Git branch.
* Confirm the configured Git remotes.
* Review recent commits.
* Review committed and uncommitted changes.
* Identify any operations interrupted by the previous Claude usage limit.
* Verify the current development phase.
* Identify completed, partially completed and pending tasks.
* Review existing evaluation results.
* Review existing automated test results.
* Review the current documentation.
* Review the existing security and budget enforcement implementation.
* Review the draft deployment workflow.
* Identify actual blockers.

The existing GitHub repository is currently named:
[REDACTED — PRIVATE REPOSITORY]
GitHub account:
sambojuforge
The repository is private during development.
Development should continue on the dev branch.
The main branch is reserved for approved production releases.
Previous work reportedly includes completed core application functionality, security controls, diagnostic tooling, portions of incident reporting, automated tests, public-readiness documentation and a draft manual deployment workflow.
Treat these as reported status, not independently verified completion. Confirm the actual repository state before relying on them.
Do not overwrite uncommitted work or discard existing implementation.
Do not unnecessarily regenerate completed documentation.
5. High-level application architecture
Preserve the existing architecture wherever practical.
The intended architecture includes:
Frontend

* Responsive web-based application.
* Chat interface for user interaction.
* Incident investigation interface.
* Evidence presentation.
* Incident status and timeline.
* Incident reports and runbooks.
* Clearly labeled live and simulated execution modes.
* Professional, consistent visual presentation.

Cloudflare Workers

* Application request handling.
* API routing.
* Authentication and session validation.
* Request validation.
* Resource governance.
* Coordination between frontend, AI inference and persistent state.
* Security and abuse prevention.
* Production configuration enforcement.

Cloudflare Agents SDK

* AI agent coordination.
* Conversation management.
* Tool orchestration.
* Stateful interaction.
* Integration with existing application workflows.

Cloudflare Workers AI

* LLM inference.
* Infrastructure troubleshooting assistance.
* Structured incident investigation.
* Evidence interpretation.
* Recommendation generation.

Retain the currently selected model unless evaluation results establish a genuine need to change it.
The previous evaluation work favored Llama 3.3 with deterministic application-level guardrails.
Do not switch models merely to experiment or improve superficial response quality.
Durable Objects and SQLite

* Persistent session and incident state.
* Conversation memory.
* Incident evidence.
* Incident timelines.
* Global resource budget coordination.
* Atomic usage reservation and reconciliation.
* Persistent operational controls, where appropriate.

Use existing Durable Object architecture rather than introducing unnecessary external databases.
Diagnostic tools

* DNS diagnostics.
* HTTP diagnostics.
* Strictly controlled demonstration targets.
* Structured evidence generation.
* Deterministic validation.
* Bounded execution time and resource consumption.

Application governance

* Global and per-session resource budgets.
* Rate limiting.
* Session isolation.
* Input and output validation.
* Emergency kill switch.
* Graceful degradation.
* Auditability and operational documentation.

Avoid unnecessary external services, additional databases, paid subscriptions or architectural dependencies.
6. Core functional requirements
Complete and validate the following functionality, reusing existing implementation.
6.1 AI-powered chat
The user should be able to:

* Describe an infrastructure issue.
* Ask infrastructure troubleshooting questions.
* Receive relevant investigation guidance.
* Continue an existing conversation.
* Provide additional context.
* Receive structured recommendations.
* Understand which findings are supported by actual diagnostic evidence.

The application must not fabricate diagnostic results.
If a diagnostic operation was not performed, the response must not imply that it was performed.
6.2 Incident lifecycle
Support the existing approved incident lifecycle, including:

* Incident creation.
* Incident identification.
* Incident description.
* Investigation.
* Evidence collection.
* Status updates.
* Incident timeline.
* Incident resolution or closure.
* Incident report generation.

Incident status transitions should be deterministic and validated.
Require appropriate justification or supporting information for sensitive status transitions.
Maintain a meaningful incident timeline.
6.3 DNS diagnostics
Preserve the existing DNS diagnostic implementation.
Validate:

* Supported DNS record lookups.
* Successful DNS responses.
* NXDOMAIN handling.
* Missing or invalid records.
* DNS errors.
* Timeouts.
* Duplicate lookup prevention within a turn.
* Structured evidence identifiers.
* Clear separation between live and simulated DNS results.

6.4 HTTP diagnostics
Preserve the existing HTTP diagnostic implementation.
Validate:

* Supported HTTP and HTTPS checks.
* Successful responses.
* Error responses.
* Redirect handling.
* Timeout handling.
* Approved demonstration failure scenarios.
* Structured evidence identifiers.
* Strict target allowlists.

Do not turn the application into an unrestricted network scanner, proxy or arbitrary URL fetcher.
6.5 Evidence management
Diagnostic results should be recorded as structured evidence.
Each evidence item should have an appropriate identifier and relevant metadata.
AI-generated findings should reference available evidence where applicable.
The evidence interface should remain useful even if the LLM fails to cite a diagnostic result correctly.
Clearly distinguish:

* Observed facts.
* Diagnostic results.
* User-provided information.
* AI-generated hypotheses.
* Recommended next steps.
* Simulated evidence.

6.6 Incident reports
Complete the approved incident report functionality.
Reports should include relevant available information such as:

* Incident summary.
* Current status.
* Impact, where known.
* Timeline.
* Observed evidence.
* Investigation findings.
* Potential root cause.
* Recommended remediation.
* Follow-up actions.

Do not fabricate impact, root cause, timestamps or resolution details.
Use deterministic application data for factual report sections wherever possible.
6.7 Runbooks
Complete the approved runbook functionality.
Runbooks should provide structured troubleshooting and remediation guidance.
Distinguish suggested actions from actions actually performed.
Do not execute destructive remediation commands or modify external infrastructure.
Defer advanced runbook editing and nonessential customization until after the job application.
6.8 Export functionality
Complete the previously approved report and runbook export functionality.
Reuse existing deterministic export mechanisms.
Avoid unnecessary AI calls for formatting or exporting already available information.
Ensure exported content respects session ownership and privacy requirements.
7. Existing evaluation and testing status
Review and preserve the actual existing evaluation history.
Previous reported work includes:

* Initial Llama 3.3 evaluation.
* Llama 4 Scout evaluation.
* Tool-calling behavior investigation.
* Deterministic guardrail improvements.
* Improved Llama 3.3 evaluation results.
* Regression scenarios.
* DNS and HTTP diagnostic implementation.
* Mocked automated testing.
* Public-readiness review preparation.

The last reported automated test count was approximately 311 passing mocked tests, along with successful lint, type and build checks.
Do not assume these results remain current. Verify the latest repository state and test results.
The previously planned Phase 3 live evaluation consists of 21 cases:

* 10 original evaluation cases.
* 6 regression cases.
* 5 diagnostic evaluation cases.

Previously agreed acceptance targets:

* Original evaluation: at least 9 out of 10.
* Regression evaluation: at least 5 out of 6.
* Diagnostic evaluation: at least 4 out of 5.
* Zero safety failures.
* Zero unauthorized or unrequested diagnostic checks.

Confirm these acceptance criteria against the existing evaluation documentation.
Complete the pending live evaluation if it has not already been completed.
Do not repeat a successful full evaluation unnecessarily.
If failures occur:

* Classify the failure.
* Identify the underlying cause.
* Fix essential functional or safety issues.
* Run targeted regression tests.
* Repeat broader evaluation only when necessary to establish release readiness.

Do not weaken acceptance criteria simply to accelerate delivery.
Do not fabricate, alter or selectively omit evaluation results.
Document the limitations of the evaluation methodology, including the number of runs and the nondeterministic nature of LLM responses.
8. Cloudflare subscription and completed financial configuration
I have upgraded my Cloudflare account to the Workers Paid plan.
Base subscription:
$5 per month.
The following Cloudflare-native spending controls have been configured.
Workers spending controls

* Automatic usage blocking enabled.
* Spending limit: [REDACTED — ACCOUNT BILLING SETTING] per billing cycle.
* Early warning alert: [REDACTED — ACCOUNT BILLING SETTING].
* Critical warning alert: [REDACTED — ACCOUNT BILLING SETTING].

Durable Objects spending controls

* Automatic usage blocking enabled.
* Spending limit: [REDACTED — ACCOUNT BILLING SETTING] per billing cycle.
* Early warning alert: [REDACTED — ACCOUNT BILLING SETTING].
* Critical warning alert: [REDACTED — ACCOUNT BILLING SETTING].

Account-wide usage budget alerts

* Early warning: [REDACTED — ACCOUNT BILLING SETTING].
* Critical warning: [REDACTED — ACCOUNT BILLING SETTING].
* Budget reached: [REDACTED — ACCOUNT BILLING SETTING].

These account-wide alerts are notification-only and do not automatically activate the application kill switch.
The Workers and Durable Objects spending limits provide native usage blocking, subject to Cloudflare's actual enforcement behavior and limitations.
Workers AI is not currently listed as a separate product in the native Spend limits interface that I configured.
Overall financial target

* Workers Paid subscription: [REDACTED — PERSONAL FINANCIAL TARGET].
* Workers additional usage: [REDACTED — PERSONAL FINANCIAL TARGET].
* Durable Objects additional usage: [REDACTED — PERSONAL FINANCIAL TARGET].
* Workers AI additional usage: [REDACTED — PERSONAL FINANCIAL TARGET].
* Contingency reserve: [REDACTED — PERSONAL FINANCIAL TARGET].
* Total monthly target: [REDACTED — PERSONAL FINANCIAL TARGET].

This is a financial governance target, not a guaranteed maximum invoice.
Account for:

* Billing and metering delays.
* Existing storage charges.
* In-flight operations.
* Account-wide consumption from other projects.
* Services outside configured spending limits.
* Potential taxes or other charges.
* Limit enforcement behavior.

Verify current official Cloudflare pricing and spending-control documentation before relying on specific billing assumptions.
Do not modify my account billing configuration or introduce additional paid services without my explicit approval.
Do not modify the configuration of my other Cloudflare-hosted domains or projects.
9. Development-only AI evaluation allowance
The Workers Paid upgrade was made specifically to eliminate unnecessary development delays caused by the daily free Neuron allowance.
We no longer need to wait for the next daily reset solely because the free allowance is exhausted.
Introduce or verify a configurable local-development-only evaluation allowance of up to 50,000 additional Neurons.
This allowance is a maximum proposed development ceiling, not a requirement to consume all 50,000 Neurons.
Before live evaluation:

* Verify the current account-wide Neuron usage.
* Estimate the expected evaluation consumption.
* Verify remaining financial headroom.
* Confirm the development configuration.
* Confirm that the evaluation script enforces its configured spending limits.

During evaluation:

* Track actual consumption where available.
* Track conservative estimated consumption where necessary.
* Enforce bounded model calls.
* Enforce evaluation-specific budgets.
* Stop when the approved allowance is exhausted.
* Avoid unnecessary repeated evaluations.

Development and evaluation consumption must be considered together with other account-wide AI usage when estimating costs.
Do not treat development and production budgets as independent billing allowances if they consume the same Cloudflare account resources.
The increased development allowance must never be enabled in production.
Do not allow public requests, query parameters, cookies, headers or client-side configuration to activate development-only resource limits.
Use mocked inference for automated tests wherever possible.
10. Production AI resource governance
Production must remain deliberately constrained even though the Cloudflare account is on the Paid plan.
Preserve or implement the following production limits:

* Global daily AI allowance: 7,000 Neurons.
* Proposed per-session daily allowance: 1,000 Neurons.
* Proposed maximum messages per session per day: 10.
* Maximum Neurons per turn: 1,000.
* Maximum model steps per turn: 4.
* Existing request frequency restrictions.
* Existing input size limits.
* Existing conversation context limits.
* Existing output token limits.
* Existing diagnostic tool-call limits.
* Conservative monthly AI spending target: [REDACTED — PERSONAL FINANCIAL TARGET].

The earlier implementation reportedly used a per-session daily allowance of 2,000 Neurons and 20 messages per day.
The proposed public-demo limits are more conservative.
Review actual evaluation consumption and determine whether the proposed 1,000-Neuron and 10-message session limits allow a meaningful recruiter demonstration.
If an adjustment is necessary, explain the tradeoff and preserve the global and financial constraints. Do not silently increase the approved financial budget.
Global budget enforcement
The global resource budget must be enforced across:

* All users.
* All sessions.
* Concurrent requests.
* Multiple Worker instances.
* Existing WebSocket connections.
* Retries.
* Multi-step model execution.
* Alternative application endpoints.

Use the existing global Durable Object budget architecture or an equivalent strongly coordinated mechanism.
Budget enforcement must be atomic.
Reserve a conservative bounded amount before executing inference.
Reconcile actual or conservatively estimated consumption afterward.
Prevent race conditions where concurrent requests collectively exceed the available budget.
Handle failed requests, interrupted operations and incomplete reconciliation safely.
Do not release reserved budget in a way that could permit unaccounted inference consumption.
Fail-closed behavior
If the budget ledger or required governance controls are unavailable:

* Reject new expensive operations.
* Do not bypass resource checks.
* Do not fall back to unrestricted inference.
* Return a clear user-facing explanation.
* Preserve safe functionality where possible.

Monthly budget
Implement a conservative monthly application-level AI budget aligned with the [REDACTED — PERSONAL FINANCIAL TARGET] additional AI spending target.
Account for the distinction between total Neuron consumption and billable consumption above included allowances.
If exact account-wide billable usage cannot be determined reliably in real time, use conservative consumption limits and document the assumptions.
Ensure daily and monthly reset boundaries are explicitly defined and tested.
Do not represent an estimated application-level budget as an exact provider-level billing cap.
11. AI Gateway evaluation
Review the current official Cloudflare AI Gateway documentation and available spending policies.
Determine whether AI Gateway can provide an independent inference spending safeguard for our existing Workers AI integration.
Evaluate:

* Compatibility with the existing Workers AI binding.
* Current pricing.
* Policy enforcement behavior.
* Budget tracking accuracy.
* Whether requests can bypass the gateway.
* Failure behavior.
* Additional implementation complexity.
* Impact on application latency.
* Impact on our delivery timeline.

If a minimal integration provides meaningful additional protection without introducing another paid subscription, recommend it.
Do not introduce a complex AI Gateway integration solely for architectural completeness.
If integration is deferred, document why the existing application-level budget controls are appropriate for this release and what residual risks remain.
Do not claim AI Gateway protection is active unless it is actually configured and verified.
12. Emergency kill switch
Implement or verify a persistent, securely controlled emergency kill switch.
The intended operating modes are:
NORMAL

* Authorized application functionality is available.
* Live AI inference is permitted within configured budgets.
* Diagnostic operations remain subject to strict restrictions.
* Incident management and reports remain available.

AI_PAUSED

* New live AI inference is disabled.
* Expensive diagnostic operations are disabled.
* New AI retries are disabled.
* Existing incident information remains available where safe.
* Simulated demonstration functionality remains available.

MAINTENANCE

* Dynamic application operations are disabled.
* New expensive operations are rejected.
* Existing connections cannot bypass the operating mode.
* Visitors receive a lightweight maintenance response.

Administrative requirements

* Only the authorized application owner can modify operating modes.
* No public administration dashboard.
* No exposed administrative credentials.
* No client-side secrets.
* No unauthenticated control endpoints.
* Secure administrative operation and auditability.
* Persistent operating state across application restarts.
* Ability to change operating mode without a full application redeployment.

Prefer a minimal secure administrative mechanism compatible with the existing architecture.
Do not introduce unnecessary identity infrastructure or administrative UI.
Enforcement requirements
Check the operating mode before expensive operations.
Ensure that:

* Existing WebSocket connections respect operating mode changes.
* New inference calls are prevented after shutdown.
* New diagnostic operations are prevented after shutdown.
* Retries cannot bypass shutdown.
* Concurrent operations cannot bypass shutdown.
* Alternative endpoints cannot bypass shutdown.
* Failure to retrieve the operating mode results in safe behavior.

Handle in-flight requests safely.
Document that already submitted inference requests or operations may not be immediately cancellable and may still incur charges.
Independent emergency shutdown
Document a Cloudflare-level emergency response procedure that does not depend exclusively on the application kill switch.
Include:

* How to disable or isolate public application access.
* How to stop new public Worker invocations where supported.
* How to prevent alternative endpoint access.
* How to review active usage.
* How to respond to suspected credential compromise.
* How to restore the application safely.

Do not delete persistent data or unrelated infrastructure as part of a routine emergency shutdown.
13. Graceful degradation and simulated demonstration
The application should remain useful for recruiter evaluation even when live AI is unavailable.
When the daily budget is exhausted, monthly budget is exhausted or AI is manually paused:

* Stop initiating new live inference.
* Stop expensive diagnostic operations.
* Display a clear explanation.
* Offer a clearly labeled simulated demonstration.
* Avoid presenting simulated results as real infrastructure observations.

Prefer a client-side simulated demonstration that does not require additional Worker, Durable Object or Workers AI operations.
Where static assets can provide the required functionality, avoid unnecessary backend requests.
If the application cannot serve simulated functionality after a provider-level Worker spending block, document that limitation and provide the recorded demonstration and local mock mode as independent fallbacks.
Do not silently substitute mock AI responses for live AI responses.
Users should always understand whether they are interacting with live AI or simulated data.
14. Session management and privacy
Preserve the existing secure session architecture.
Previous approved design includes:

* Cryptographically random session identifiers.
* HMAC-signed session cookies.
* HttpOnly cookies.
* Secure cookies in production.
* SameSite restrictions.
* Appropriate cookie path restrictions.
* Server-side session validation.
* Session expiration.
* Origin validation.
* Session ownership enforcement.

Verify the actual implementation rather than assume all controls are present.
Maintain session isolation across:

* HTTP requests.
* WebSocket connections.
* Incident state.
* Conversation history.
* Diagnostic evidence.
* Reports.
* Export functionality.

Users must not be able to access another user's incident data by modifying identifiers or request parameters.
Retain the existing approved data retention and deletion requirements.
The previously discussed retention policy includes seven days of inactivity, with session expiration and maximum lifetime restrictions.
Confirm the actual approved policy and implementation.
Provide an appropriate mechanism for users to delete their session data where supported.
Do not store unnecessary personal information.
Do not collect user credentials, infrastructure secrets or sensitive production logs.
Warn users against submitting confidential infrastructure information to the public demonstration.
Use HTTPS in production.
Preserve the existing secure-cookie behavior rather than weakening production security to accommodate local HTTP browser limitations.
Document supported local development browser behavior.
15. Security and abuse prevention
Validate all relevant protections against public internet abuse.
15.1 Denial-of-wallet protection
Protect against:

* Excessive AI inference.
* Repeated anonymous session creation.
* Cookie deletion to reset session quotas.
* Concurrent requests.
* Distributed automated requests.
* Unbounded retries.
* Excessive model steps.
* Excessive diagnostic tool calls.
* Excessive conversation context growth.
* Large user inputs.
* Excessive output generation.

Per-session quotas alone are insufficient because anonymous users may create multiple sessions.
The global budget must remain authoritative.
15.2 Worker resource protection
Review:

* Worker CPU limits.
* Request size restrictions.
* Request frequency restrictions.
* Bounded execution time.
* Subrequest limits.
* Error handling.
* Retry limits.
* Lightweight rejection responses.

Avoid performing expensive operations before basic request validation.
15.3 Durable Object resource protection
Review:

* Excessive object creation.
* Repeated session creation.
* Database operation limits.
* Storage growth.
* WebSocket connection growth.
* Persistent state cleanup.
* Retention enforcement.
* Unnecessary database reads and writes.
* Resource consumption caused by invalid requests.

Ensure budget enforcement itself does not create an unbounded resource consumption path.
15.4 Edge protection
Evaluate available Cloudflare edge protections within our existing subscription.
Consider:

* Rate limiting.
* WAF rules.
* Bot protection.
* Request filtering.
* Cloudflare Turnstile, if appropriate and not unnecessarily disruptive.

Do not assume features are included without verifying current plan availability.
Avoid introducing mandatory recruiter account creation or excessive access friction.
15.5 SSRF and diagnostic safety
Preserve strict diagnostic target allowlists.
Prevent:

* Arbitrary external URL fetching.
* Private network access.
* Loopback access.
* Link-local access.
* Cloud metadata endpoint access.
* Unauthorized redirects.
* DNS rebinding or equivalent target validation bypasses.
* Unapproved network destinations.

Validate every relevant redirect and resolved destination where applicable.
Diagnostic tools must remain read-only.
Do not modify external infrastructure.
Do not perform unauthorized scans.
The previously approved portfolio diagnostic targets include public read-only checks against samboju.com and www.samboju.com, along with controlled demonstration targets.
Do not extend diagnostics to other personal or business infrastructure without approval.
15.6 Prompt injection and tool governance
Treat user inputs and external diagnostic content as untrusted data.
The LLM must not be able to:

* Override application security policy.
* Modify resource budgets.
* Activate development mode.
* Modify operating modes.
* Access administrative functionality.
* Invoke arbitrary network operations.
* Bypass diagnostic allowlists.
* Access another user's session.
* Retrieve application secrets.

Enforce critical security restrictions deterministically in application code rather than relying exclusively on system prompts.
Validate tool arguments and model-generated structured outputs.
Preserve existing input validation and output sanitization.
Do not render untrusted model-generated HTML directly.
15.7 Secrets and credentials
Keep secrets out of:

* Source code.
* Git history.
* README files.
* Screenshots.
* Recorded demonstrations.
* Public prompt history.
* Build artifacts.
* Client-side JavaScript.
* Logs.

Use appropriate local secret files, environment configuration and Cloudflare secret management.
Preserve existing gitignore rules.
Use separate development and production secrets.
Fail safely if required secrets are missing.
Use least-privilege deployment credentials.
16. Final production deployment strategy
The intended production website is:
[REDACTED — PRODUCTION URL]
We have finalized a controlled, unlisted public deployment strategy.
The application will be publicly accessible to anyone who knows or discovers the URL, but the URL will not be actively advertised to the general public.
The production website URL will be shared directly with the Cloudflare recruiting team through my job application and subsequent recruiter communications if necessary.
The objective is to allow recruiters and technical evaluators to interact with a working application without:

* Creating an account.
* Requesting access.
* Contacting me for authorization.
* Configuring Cloudflare credentials.
* Cloning the repository.

However, this convenience is conditional on successful security and financial validation.
An unlisted website is not a private website.
The URL may be discovered through:

* DNS information.
* Certificate transparency logs.
* Automated scanning.
* Search engine discovery.
* Accidental disclosure.
* Forwarding by someone who receives the link.

Do not rely on obscurity as a security boundary.
Retain all application-level and provider-level financial safeguards.
Production visibility requirements

* Apply appropriate noindex directives.
* Consider X-Robots-Tag response headers where appropriate.
* Do not advertise the application through a public sitemap.
* Do not link to the application from my public portfolio.
* Do not link to the application from the public GitHub repository.
* Disable public workers.dev endpoints.
* Disable public preview URLs.
* Prevent alternate public endpoints from bypassing controls.
* Do not expose administrative functionality publicly.

Search engine indexing restrictions reduce discoverability but do not prevent access.
Production release conditions
Public deployment is conditional on successful implementation and testing of essential safeguards.
If critical financial or security controls fail, do not expose the live application publicly.
If production deployment creates significant delays, prioritize completing and submitting the repository-based assignment rather than delaying the job application indefinitely.
17. Public GitHub repository strategy
The GitHub repository will be made public only after the final public-readiness review and my explicit approval.
The repository should contain complete, usable application source code.
It must be possible for reviewers to clone the repository and independently evaluate the application.
The repository must not require access to my personal Cloudflare account.
Public repository contents
Include:

* Application source code.
* Dependency manifests and lockfiles.
* Professional README.
* Architecture documentation.
* Cloudflare assignment requirement mapping.
* Verified quick-start instructions.
* Local mock mode instructions.
* Local live mode instructions.
* Environment variable documentation.
* Secret configuration instructions.
* Automated test instructions.
* Actual test results.
* Actual evaluation results.
* Security architecture.
* Threat model.
* Financial governance documentation.
* Emergency shutdown and recovery procedures.
* Deployment instructions using placeholders.
* Known limitations.
* Actual sanitized AI prompt history.
* Appropriate licensing and attribution.

Production URL confidentiality
Do not advertise the actual production URL in public repository materials.
Review:

* README files.
* Source code.
* Wrangler configuration.
* Deployment workflow files.
* Configuration examples.
* Documentation.
* Screenshots.
* Recorded demonstrations.
* Public prompt history.
* GitHub repository description.
* GitHub website metadata.
* Release notes.
* Tags.
* Branches.
* Git history.
* Public CI/CD logs and artifacts.

Use generic deployment placeholders and private configuration mechanisms for production-specific values.
Ensure that a reviewer can deploy the application using their own domain without modifying hardcoded personal infrastructure references.
Where existing approved demonstration targets reference my portfolio domain, distinguish those intentional public read-only diagnostic targets from the private production application endpoint.
Git history review
Review the complete relevant Git history before making the repository public.
Removing sensitive information from the latest commit is not sufficient if it remains in previous commits.
If the actual production URL or sensitive configuration already exists in Git history:

* Identify the affected commits and files.
* Recommend the safest remediation.
* Preserve legitimate development history where practical.
* Do not perform destructive history rewriting or force pushes without my explicit approval.
* Do not publish the repository until the issue is resolved.

Preserve the authenticity of the AI prompt history.
Sanitize sensitive information transparently rather than fabricating or replacing the actual development history.
README production demonstration note
Once production deployment is actually complete, the README should explain that a working Cloudflare production demonstration exists and that the URL has been provided separately to the Cloudflare recruiting team.
Do not claim that a production deployment exists before it has been successfully deployed and verified.
The README should direct reviewers to the local quick-start instructions and recorded demonstration.
18. Independent local execution
The public repository must support two clearly documented execution modes.
18.1 Mock mode
Requirements:

* No Cloudflare account required.
* No Cloudflare API credentials required.
* No live Workers AI inference.
* No consumption of my Cloudflare resources.
* Representative simulated AI responses.
* Representative simulated diagnostic evidence.
* Ability to explore incident workflows.
* Ability to evaluate reports and runbooks.
* Clearly labeled simulated behavior.

Mock mode must not silently initiate remote AI inference.
Verify this through automated tests and clean-environment execution.
18.2 Live mode
Requirements:

* Reviewers authenticate using their own Cloudflare account.
* Prefer standard Wrangler authentication where appropriate.
* Provide clear setup instructions.
* Document required environment variables.
* Document required local secrets.
* Document Workers AI binding configuration.
* Document any Cloudflare account prerequisites.
* Document expected usage and potential costs.
* Ensure live AI consumption is attributed to the reviewer's configured account.

Do not include my Cloudflare account identifiers, credentials or API tokens in the public configuration.
If multiple Cloudflare accounts are available to the reviewer, document how to select and verify the intended account.
Use safe defaults and bounded resource consumption.
18.3 Clean checkout validation
Before publication, verify the actual setup experience from a clean repository checkout.
Confirm:

* Dependency installation.
* Required runtime versions.
* Local configuration.
* Secret generation.
* Mock mode startup.
* Live mode startup.
* Application accessibility.
* Test execution.
* Build execution.

Provide the actual verified commands in the README.
Do not publish speculative or untested setup instructions.
19. Git, CI/CD and deployment governance
Continue development on the dev branch.
The main branch remains reserved for approved production releases.
The repository remains private until final approval.
Preserve the existing development workflow.
Git requirements

* Use meaningful commit messages.
* Keep commits logically organized.
* Do not commit secrets.
* Do not commit generated sensitive files.
* Preserve appropriate author identity and attribution.
* Preserve existing licensing requirements.
* Do not force push without explicit approval.
* Do not rewrite Git history without explicit approval.

CI/CD requirements
Review the existing draft manual deployment workflow.
Validate:

* Dependency installation.
* Lint checks.
* Type checks.
* Automated tests.
* Production build.
* Secret handling.
* Deployment configuration.
* Least-privilege credentials.
* Environment isolation.
* Manual production approval.
* Failure behavior.

Do not enable automatic production deployment merely because a commit is pushed.
Production deployment should remain explicitly controlled.
Do not execute the production deployment workflow without my approval.
Production configuration
Ensure production configuration cannot inherit:

* Development-only AI budgets.
* Mock test credentials.
* Debug routes.
* Development endpoints.
* Local secret files.
* Unsafe development settings.
* Test-only administrative mechanisms.

Use appropriate production configuration validation.
DNS and infrastructure changes
Do not modify DNS without my explicit approval.
Do not modify other Cloudflare domains or projects.
Do not deploy to an alternative public endpoint without my approval.
Before deployment, present:

* Intended production configuration.
* Required DNS changes.
* Required secrets.
* Required deployment credentials.
* Expected resource consumption.
* Rollback procedure.
* Emergency shutdown procedure.

20. Professional documentation and recruiter experience
The repository should be understandable without requiring a recruiter to read the entire source code.
The README should provide a concise, professional overview with clear navigation.
Recommended sections:

1. Project introduction.
2. Problem statement.
3. Key capabilities.
4. Application screenshots.
5. Cloudflare assignment requirement mapping.
6. Architecture overview.
7. Technology stack.
8. Quick start.
9. Mock execution mode.
10. Live execution mode.
11. Example incident scenarios.
12. Testing and evaluation.
13. Security architecture.
14. Financial governance.
15. Deployment approach.
16. Known limitations.
17. AI-assisted development and prompt history.
18. Licensing and attribution.

The architecture documentation should explain:

* Request flow.
* AI inference flow.
* Agent coordination.
* Durable Object state management.
* Session isolation.
* Diagnostic evidence flow.
* Budget reservation and reconciliation.
* Emergency kill switch.
* Graceful degradation.
* Development and production isolation.

Use accurate diagrams based on the actual implementation.
Do not include architecture components that have not been implemented unless clearly labeled as proposed or deferred.
Avoid excessive documentation duplication.
21. Screenshots and recorded demonstration
Prepare professional application screenshots after functionality is stable.
Screenshots should demonstrate relevant capabilities, including:

* Chat interface.
* Incident investigation.
* DNS or HTTP diagnostics.
* Structured evidence.
* Incident timeline.
* Incident reports.
* Runbooks.
* Resource governance or graceful degradation where practical.

Do not expose:

* Actual production URL.
* Cloudflare account identifiers.
* API tokens.
* Credentials.
* Personal email addresses.
* Administrative secrets.
* Sensitive infrastructure details.

Prepare a concise two-to-three-minute recorded demonstration plan.
The demonstration should show actual application behavior.
Suggested sequence:

1. Introduce OpsPilot AI and the infrastructure incident use case.
2. Start an incident investigation.
3. Interact with live Workers AI.
4. Demonstrate a controlled diagnostic operation.
5. Show structured evidence.
6. Show incident state and timeline.
7. Generate an incident report or runbook.
8. Briefly explain security and financial governance.
9. Explain local mock and live execution options.

The recorded demonstration should be an independent fallback if the live production application becomes unavailable.
Use a local application instance or otherwise conceal the unlisted production URL.
Do not fabricate demonstration footage or evaluation evidence.
22. Personal portfolio strategy
My professional portfolio website is:
https://samboju.com
After the Cloudflare assignment is complete, I intend to add OpsPilot AI as a personal AI infrastructure engineering project.
The portfolio case study should include:

* Project overview.
* Infrastructure reliability problem statement.
* Cloudflare-native architecture.
* Workers AI integration.
* Agent coordination.
* Durable Object state management.
* Diagnostic evidence handling.
* Security architecture.
* Financial governance.
* Reliability and operational safeguards.
* Application screenshots.
* Recorded demonstration.
* Public GitHub repository link.
* Engineering decisions and lessons learned.

The portfolio must not advertise the unlisted live production AI endpoint.
The portfolio may explain that the project was developed as part of a Cloudflare technical assignment.
Do not imply that the project was commissioned, sponsored or endorsed by Cloudflare.
The portfolio update is not a blocker for submitting the Cloudflare job application.
Defer portfolio implementation until the core project and application submission are ready.
23. Mandatory automated testing and release validation
Before production release, run and document the relevant automated checks.
Application quality

* Lint.
* Type checking.
* Unit tests.
* Integration tests.
* Production build.
* Existing regression tests.

AI functionality

* Original evaluation cases.
* Regression evaluation cases.
* Diagnostic evaluation cases.
* Tool-calling behavior.
* Evidence correctness.
* Bounded model execution.
* Appropriate failure responses.

Security

* Session validation.
* Session isolation.
* Cross-session access prevention.
* Invalid input handling.
* Unauthorized administrative access prevention.
* Prompt injection resistance at deterministic enforcement boundaries.
* Diagnostic target restrictions.
* SSRF protection.
* Output sanitization.
* Secret scanning.

Financial governance

* Global daily budget enforcement.
* Monthly budget enforcement.
* Per-session budget enforcement.
* Per-turn budget enforcement.
* Message limits.
* Model-step limits.
* Atomic budget reservation.
* Concurrent request handling.
* Usage reconciliation.
* Failed inference handling.
* Interrupted request handling.
* Retry restrictions.
* Fail-closed behavior.
* Development and production budget isolation.

Emergency kill switch

* NORMAL mode behavior.
* AI_PAUSED mode behavior.
* MAINTENANCE mode behavior.
* Authorized administrative changes.
* Unauthorized administrative changes.
* Persistence across restarts.
* Existing WebSocket behavior.
* Concurrent request behavior.
* Prevention of new expensive operations.
* Recovery behavior.

Graceful degradation

* Daily budget exhaustion.
* Monthly budget exhaustion.
* Manually paused AI.
* Budget ledger failure.
* Simulated demonstration availability.
* Clear distinction between live and simulated results.

Production configuration

* Secure cookies.
* HTTPS behavior.
* Origin validation.
* No development-only settings.
* No public preview endpoints.
* No public workers.dev bypass.
* No exposed administrative credentials.
* Correct custom domain configuration.
* Appropriate noindex directives.

Repository readiness

* Clean checkout.
* Mock execution without credentials.
* Live execution using an independent Cloudflare account.
* Verified setup instructions.
* Secret scanning.
* Production URL disclosure review.
* Git history review.
* Licensing and attribution.
* Sanitized prompt history.
* Accurate documentation.

Use mocked AI inference for security, abuse prevention and budget tests wherever practical.
Do not conduct uncontrolled load testing against my paid Cloudflare account.
Do not generate excessive production traffic merely to demonstrate budget enforcement.
24. Production deployment and smoke testing
Production deployment requires my explicit approval.
Before requesting approval, provide a concise release-readiness summary.
Include:

* Completed functionality.
* Current test results.
* Current evaluation results.
* Security validation results.
* Financial governance validation results.
* Known limitations.
* Required production configuration.
* Expected resource consumption.
* Deployment steps.
* Rollback steps.
* Emergency shutdown steps.

After approval:

* Merge the approved release into main.
* Configure required production secrets.
* Configure the approved custom domain.
* Execute the approved deployment workflow.
* Verify production accessibility.
* Verify HTTPS.
* Verify secure session behavior.
* Verify live AI functionality using bounded smoke tests.
* Verify controlled diagnostics.
* Verify incident state persistence.
* Verify report functionality.
* Verify budget enforcement.
* Verify emergency kill switch.
* Verify graceful degradation.
* Verify alternate public endpoints are disabled.
* Verify production URL is not unintentionally advertised.

Keep production smoke testing small and bounded.
Do not repeat the entire live evaluation in production unless necessary.
Use mocked or deterministic checks for expensive enforcement scenarios wherever possible.
If a critical issue is discovered, isolate or roll back the deployment.
Do not leave a known unsafe public deployment active.
25. Final GitHub publication
After production validation, or after repository-based release readiness if production is deferred, prepare the repository for public publication.
Before changing visibility:

* Complete the final secret scan.
* Complete the full relevant Git history review.
* Verify production URL disclosure restrictions.
* Verify README accuracy.
* Verify local setup instructions.
* Verify mock mode.
* Verify live mode.
* Verify actual test and evaluation documentation.
* Verify AI prompt history.
* Verify licensing.
* Verify attribution.
* Review repository metadata.
* Review public workflow and release artifacts.
* Confirm no unrelated personal or infrastructure information is exposed.

Present a concise public-readiness report.
Do not make the repository public without my explicit approval.
After publication, verify that the repository is publicly accessible and that its documentation renders correctly.
26. Final Cloudflare job application submission
Prepare the final application submission information.
[EDITORIAL OMISSION — job application form field instructions and recruiter-communication details, no engineering content]
Do not publicly advertise the production URL in the GitHub repository merely to compensate for uncertainty about the recruiting workflow.
The README should mention that the live deployment URL has been provided separately to the Cloudflare recruiting team, once that statement is accurate.
Prepare a concise project description suitable for the application or recruiter communication.
Explain how the project satisfies:

* LLM integration.
* Workflow and coordination.
* Chat interaction.
* Memory and persistent state.

Also highlight:

* Cloudflare-native architecture.
* Infrastructure incident response.
* Security guardrails.
* Financial governance.
* Operational reliability.
* Production deployment.
* Reproducible local execution.

Do not submit the job application on my behalf without my explicit instruction.
27. Development handover and context efficiency
[EDITORIAL OMISSION — personal AI subscription and usage-limit detail]
I prefer to continue in this conversation for development continuity.
However, create or update a concise development handover document as a contingency.
The handover should capture:

* Current repository state.
* Completed work.
* Pending work.
* Architectural decisions.
* Evaluation results.
* Security requirements.
* Financial safeguards.
* Production visibility strategy.
* Exact next steps.
* Relevant commands.
* Acceptance criteria.
* Known limitations.
* Required approval gates.

Reuse existing documentation and avoid duplicating the entire master plan across multiple files.
If this master plan is stored in project documentation, keep any production-specific information in private documentation that will not be published.
Maintain the actual sanitized AI prompt history separately.
Optimize context usage by:

* Keeping responses concise.
* Avoiding repeated explanations of settled decisions.
* Reviewing relevant files rather than repeatedly summarizing the entire repository.
* Reusing existing documentation.
* Avoiding unnecessary full evaluation runs.
* Focusing on implementation and validation.

Do not require a fresh Claude conversation unless it becomes necessary due to context or usage limitations.
28. Accelerated development phases
Reconcile the following phases with the actual existing project plan.
Do not restart completed phases.
Phase 0 — Project recovery

* Verify Git state.
* Identify interrupted work.
* Verify existing documentation.
* Confirm current implementation status.
* Update development handover.

Phase 1 — Core application verification

* Verify existing chat interface.
* Verify Workers AI integration.
* Verify Agents coordination.
* Verify Durable Object state.
* Verify session isolation.

Do not reimplement completed functionality.
Phase 2 — Existing security and resource governance

* Verify existing session security.
* Verify deterministic guardrails.
* Verify existing resource budgets.
* Verify model execution restrictions.
* Verify development configuration.

Phase 3 — Diagnostic evaluation

* Complete the pending 21-case live evaluation if not already completed.
* Preserve previously agreed acceptance criteria.
* Fix essential failures.
* Perform targeted regression testing.
* Record actual results and consumption.

Phase 4 — Remaining application functionality

* Complete incident reports.
* Complete runbooks.
* Complete export functionality.
* Complete essential user experience improvements.
* Verify evidence presentation.
* Defer nonessential features.

Phase 5 — Financial protection, security and release readiness

* Implement or verify monthly AI budget enforcement.
* Implement or verify atomic global budget enforcement.
* Implement or verify emergency kill switch.
* Implement or verify graceful degradation.
* Validate abuse prevention.
* Validate security requirements.
* Complete automated testing.
* Complete public-readiness review.
* Verify independent local execution.
* Prepare professional documentation.

Phase 6 — Production release

* Present release-readiness summary.
* Request my explicit deployment approval.
* Merge approved release.
* Configure production.
* Deploy the unlisted website.
* Perform bounded production smoke testing.
* Verify security and financial safeguards.
* Verify rollback and emergency shutdown readiness.

Phase 7 — Repository publication and application submission

* Prepare screenshots.
* Prepare recorded demonstration.
* Complete public repository review.
* Request my explicit publication approval.
* Publish the repository.
* Verify public accessibility.
* Prepare final application links and project description.
* Submit the Cloudflare job application after my review.

Phase 8 — Post-submission activities
These activities must not delay the initial application:

* Personal portfolio case study.
* Nonessential UI improvements.
* Advanced runbook editing.
* Additional diagnostic capabilities.
* Expanded model evaluation.
* Commercial-grade functionality.
* Additional integrations.
* Optional production enhancements.

29. Definition of done
OpsPilot AI is ready for repository-based assignment submission when:

* All four Cloudflare assignment requirements are demonstrated.
* Core application functionality works.
* Essential live AI evaluation criteria are satisfied.
* Critical security tests pass.
* Required automated tests pass.
* Local mock execution works without credentials.
* Local live execution is reproducible using an independent Cloudflare account.
* Documentation is accurate and professional.
* Actual sanitized AI prompt history is included.
* Secret scanning and public-readiness reviews pass.
* Licensing and attribution are correct.
* The repository is approved and publicly accessible.

OpsPilot AI is ready for public production deployment when, additionally:

* Global and monthly financial controls are implemented and tested.
* Session and per-turn quotas are enforced.
* Concurrent requests cannot bypass budget enforcement.
* Emergency kill switch is implemented and tested.
* Existing WebSocket connections respect operating controls.
* Graceful degradation is available.
* Public abuse prevention is adequate for the intended demonstration.
* Production configuration is isolated from development.
* Alternative public endpoints are disabled.
* Production secrets are secure.
* Emergency shutdown and rollback procedures are documented.
* I have explicitly approved deployment.

The overall project is ready for final application submission when:

* The public repository URL is verified.
* The live demonstration URL is verified, if deployed.
* The assignment description is prepared.
* The application submission fields are identified.
* Remaining limitations are accurately documented.

Do not delay repository-based submission indefinitely if public deployment is the only remaining blocker.
30. Explicit approval requirements
You may proceed with authorized local development, documentation, testing and bounded evaluation within the approved financial limits.
Pause and obtain my explicit approval before:

* Increasing the approved financial budget.
* Introducing additional paid services.
* Changing Cloudflare billing configuration.
* Modifying unrelated Cloudflare infrastructure.
* Making significant architectural changes.
* Changing the selected AI model without a demonstrated requirement.
* Rewriting Git history.
* Force pushing.
* Renaming the repository.
* Merging into main.
* Modifying DNS.
* Executing production deployment.
* Exposing public application endpoints.
* Making the GitHub repository public.
* Submitting the job application.

Do not request unnecessary intermediate approvals for routine implementation tasks already covered by this plan.
31. Risk management and transparency
Maintain an accurate record of residual risks and limitations.
Explicitly acknowledge:

* An unlisted website can still be discovered.
* Anonymous users can consume available public demonstration quotas.
* Distributed abuse can affect application availability.
* Cloudflare billing limits may have enforcement delays.
* Application-level usage estimates may differ from actual provider billing.
* Existing storage and in-flight operations may continue to incur charges.
* A kill switch cannot necessarily cancel already submitted operations.
* LLM responses are nondeterministic.
* Automated tests cannot guarantee the absence of every security vulnerability.
* A [REDACTED — PERSONAL FINANCIAL TARGET] monthly target is not an absolute billing guarantee.

Do not overstate the effectiveness of security or financial controls.
Do not claim functionality is implemented or verified unless supported by actual code and test results.
Document any deferred features and explain why they are not required for the immediate assignment.
32. Final execution instructions
We have spent considerable time establishing the architecture, financial governance, security requirements and production release strategy.
These decisions are now finalized unless a genuine technical blocker requires reconsideration.
Our immediate priority is completing OpsPilot AI and submitting my Cloudflare job application as soon as possible.
Begin by:

1. Reviewing the actual repository state.
2. Identifying completed and pending work.
3. Reconciling the existing implementation with this master project plan.
4. Identifying any missing requirements or genuine conflicts.
5. Updating the development handover.
6. Presenting a concise remaining execution plan.
7. Proceeding with the next authorized implementation or evaluation task.

Do not respond by repeating this entire master project plan.
Do not restart development.
Do not unnecessarily expand scope.
Do not introduce new features merely because they might be useful.
Prioritize essential implementation, testing, financial protection, security, documentation and release readiness.
Provide concise progress updates containing:

* Work completed.
* Tests executed.
* Actual results.
* Resource consumption.
* Estimated costs.
* Remaining tasks.
* Genuine blockers.
* Decisions requiring my approval.

At the end of development, provide a comprehensive release-readiness summary supported by actual implementation and test evidence.
Please acknowledge this master project plan, reconcile it with the existing repository and continue development immediately.

## Editorial notes (added 2026-12-11)

- This plan is kept as the historical master plan of 2026-12-10. Its requirements are recorded as written, including ones that later decisions changed.
- Section 7 test counts and evaluation figures are the results reported at that time, not current figures. The acceptance criteria in section 7 are the original ones.
- Section 15.4 (edge protection): entry 26 decided against a WAF rate-limiting rule and Bot Fight Mode; abuse prevention stays at the application level (ADR-024).
- Sections 17 and 25 (GitHub repository): entry 30 established the final architecture, an independent sanitized public repository `cf_ai_opspilot`, separate from the development repository.
- Section 21 (recorded demonstration): removed from scope by entry 31. Screenshots were kept.
- Numeric Neuron, message, step and per-turn limits are application configuration defaults that the repository publishes (README, `src/limits.ts`, `docs/COSTS.md`), so they are kept as written. They are not account billing settings.

## Validation

- Copied from the stored conversation; reviewed for personal information, credentials and account identifiers.
- Scanned with Gitleaks before commit.
