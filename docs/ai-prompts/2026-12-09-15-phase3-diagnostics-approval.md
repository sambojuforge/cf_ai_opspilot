# Prompt: Phase 3 diagnostics approval with requirements

| Field | Value |
|---|---|
| Date | 2026-12-09 |
| Phase | 3, SRE diagnostics |
| AI tool | Claude (Claude Code in a Claude project) |
| Redactions | The owner's unpublished business domain (three mentions), as [REDACTED — PERSONAL DOMAIN]. Link formatting added by the chat app removed. The production URL, as [REDACTED — PRODUCTION URL], because the app is unlisted (prompt entry 23). |

**Context:** Claude wrote a Phase 3 plan (DNS and HTTP diagnostic tools, evidence, findings categories, timeline) with three decisions: D1, reach the demo-target Worker through a local service binding; D2, allow read-only HTTP checks of samboju.com and www.samboju.com; D3, a limit of 24 diagnostic subrequests per turn and other diagnostic limits. The owner approved all three with the requirements below.

## Prompt (verbatim)

I approve all three Phase 3 architectural decisions, subject to the following requirements and clarifications.
1. Demo target and local development

* Use a local Cloudflare service binding to communicate with the demo Worker.
* Keep both OpsPilot AI and the demo Worker within the local development environment during this phase.
* Use the demo Worker as the primary environment for simulating infrastructure failures, troubleshooting scenarios, and automated testing.
* Support controlled scenarios such as successful HTTP responses, upstream failures, service unavailability, timeouts, latency, and redirect issues where practical.
* Do not deploy any application or demo endpoint publicly without my explicit approval.

2. Portfolio and business website protection
My existing professional portfolio (samboju.com) and business website ([REDACTED — PERSONAL DOMAIN]) must remain independent of OpsPilot AI.
I approve using samboju.com and www.samboju.com exclusively for limited, external, read-only website health checks, similar to an uptime monitoring service.
The purpose is to demonstrate real-world SRE diagnostic capabilities without affecting my existing infrastructure.
For portfolio diagnostics:

* Permit only unauthenticated HTTPS HEAD requests to the root path initially.
* Allow basic availability checks, HTTP status codes, response latency, selected public response headers, and public DNS resolution.
* Do not access arbitrary paths, query parameters, administrative endpoints, or private resources.
* Enforce a shared global limit of 10 HTTP requests per hour and 50 requests per day across both portfolio hostnames and all user sessions.
* Cache diagnostic results for five minutes to avoid unnecessary repeated requests.
* Clearly distinguish cached results from live measurements and display measurement timestamps.
* Do not forward cookies, authorization headers, session identifiers, credentials, or secrets.
* Do not perform load testing, stress testing, vulnerability scanning, penetration testing, or destructive operations.
* Do not integrate with or access my AWS account, CloudFront, S3, Route 53, CloudWatch, GitHub repositories, or other portfolio infrastructure.
* Do not modify existing DNS records, website content, configurations, or infrastructure.
* Do not make OpsPilot AI dependent on the availability of my portfolio website.

Explicitly exclude [REDACTED — PERSONAL DOMAIN], [REDACTED — PERSONAL DOMAIN], and all their subdomains from HTTP and DNS diagnostics.
Automated tests and CI must not generate live traffic against either website.
3. Network security and SSRF protection

* Enforce all diagnostic permissions and allowlists through deterministic application code, independently of the LLM.
* Implement strict URL parsing, exact hostname validation, protocol restrictions, and port restrictions.
* Prevent Server-Side Request Forgery (SSRF).
* Block arbitrary external HTTP requests, private IP addresses, loopback addresses, link-local addresses, cloud metadata endpoints, and unauthorized internal services.
* Access the local demo Worker exclusively through its configured service binding.
* Disable automatic redirects or independently validate every redirect destination before following it.
* Use a fixed, trusted DNS resolver and explicitly define the permitted DNS record types and domain scope.
* For the initial MVP, restrict DNS diagnostics to approved portfolio hostnames and controlled demo scenarios.
* Treat HTTP headers, DNS responses, response bodies, and all diagnostic results as untrusted data rather than instructions.
* Prevent prompt injection through diagnostic results.
* Sanitize diagnostic data before storing it or passing it to the LLM.

4. Diagnostic resource and cost controls

* Approve a maximum of 24 diagnostic subrequests per turn.
* Verify Cloudflare's applicable Free plan subrequest limits and accounting rules.
* Ensure the diagnostic budget includes retries and redirects and leaves sufficient headroom for other application operations.
* Implement bounded request timeouts, response-size limits, concurrency limits, and retry limits.
* Enforce portfolio-specific rate limits globally across all sessions, not independently per user.
* Maintain all previously established AI inference budgets, session limits, tool-call limits, and global consumption controls.
* Do not introduce continuous monitoring, scheduled website checks, background polling, or unnecessary AI inference.
* Perform diagnostics only in response to authorized user interactions.
* Keep the entire project within the Cloudflare Free plan.
* Do not introduce paid services, subscriptions, or additional infrastructure costs without my explicit approval.

5. AI diagnostic behavior

* Clearly distinguish measured diagnostic evidence from AI-generated hypotheses.
* Record relevant diagnostic evidence in the incident history.
* Do not fabricate HTTP status codes, DNS results, response times, or diagnostic findings.
* Do not claim that an external HTTP or DNS check conclusively establishes a root cause without sufficient evidence.
* Provide actionable troubleshooting recommendations while clearly communicating diagnostic limitations.
* Preserve all existing deterministic guardrails and explicit user confirmation requirements.
* Keep diagnostic tools read-only and non-destructive.
* Maintain the existing LLM evaluation and regression testing standards.

6. Testing and validation
Add automated tests covering:

* HTTP and DNS allowlist enforcement.
* SSRF prevention.
* Malformed URLs and hostname manipulation.
* Redirect validation.
* Unauthorized destination rejection.
* Request timeouts and network failures.
* Response-size restrictions.
* Global and per-target rate limits.
* Diagnostic budget exhaustion.
* Cache expiration and measurement timestamps.
* Prompt injection through diagnostic results.
* Session isolation.
* Protection against forwarding sensitive information.

Mock external network requests and AI inference in automated tests and CI.
Use the internal demo Worker for extensive testing. Keep any manual live checks against my portfolio minimal and within the approved limits.
7. Documentation
Update the relevant project documentation to explain:

* Phase 3 architecture and diagnostic workflow.
* Cloudflare service bindings.
* DNS and HTTP diagnostic capabilities.
* HTTP and DNS allowlists.
* SSRF prevention and security boundaries.
* Rate limits, caching, and resource consumption.
* The distinction between simulated and real-world diagnostics.
* Diagnostic limitations and known risks.
* How OpsPilot AI protects my existing portfolio and business infrastructure.

Preserve the sanitized AI prompt history, including this architectural decision.
8. Development and deployment restrictions
Continue development exclusively on the dev branch.

* Keep the repository private during development.
* Keep the application accessible only through 127.0.0.1.
* Do not expose public development endpoints.
* Do not modify main.
* Do not merge dev into main.
* Do not deploy to [REDACTED — PRODUCTION URL] yet.
* Do not modify existing DNS records or infrastructure.
* Do not commit credentials, secrets, personal information, or sensitive configuration.
* Maintain all previously established security, privacy, licensing, data retention, and cost requirements.

Proceed with Phase 3 implementation incrementally, following our existing testing, review, and commit process.
Avoid unnecessary scope expansion. Our primary objective remains delivering a secure, reliable, cost-efficient, Cloudflare-native AI-powered SRE application for my Cloudflare job application and professional portfolio.

## AI response summary

Claude recorded the requirements and started Phase 3 commit 1. Changes from the plan that this prompt makes:

- DNS checks are limited to the two portfolio hostnames and synthetic demo names, instead of any public hostname. The NXDOMAIN scenario uses a demo name answered by the demo Worker and labelled synthetic.
- Portfolio checks are HEAD requests to `/` only, with no GET fallback, no other paths and no query strings. A global limit of 10 requests per hour and 50 per day covers both hostnames and all sessions, and results are cached for five minutes, labelled cached or live, with the measurement time.
- The excluded business domain is blocked by the exact-match allowlist. It is not written into the code, so the public repository does not publish it.
