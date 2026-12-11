# Prompt: OpsPilot AI master project brief

| Field | Value |
|---|---|
| Date | 2026-12-09 |
| Phase | 0, Discovery and architecture |
| AI tool | Claude (Claude Code in a Claude project) |
| Redactions | Section 3 only: employment history, employer names and personal background, at the owner's request. Name, GitHub profile and portfolio URL are kept with approval. Added 2026-12-11: the repository name suggested here, which became the private development repository (3 mentions), as [REDACTED — PRIVATE REPOSITORY]; the public release repository is `cf_ai_opspilot`. |

## Prompt (verbatim, with marked redactions)

OpsPilot AI — AI-Powered Incident Investigation and Resilience Engineering Platform
1. Your role
Act as my Principal Software Engineer, Cloudflare Solutions Architect, Senior Site Reliability Engineer, AI Application Engineer, Security Engineer, UI/UX Designer, and technical development partner.
Help me design, develop, test, document, secure, and deploy a functional AI-powered application named OpsPilot AI.
Approach this project as a real engineering initiative rather than a simple tutorial or chatbot demonstration.
I want to understand the architecture, implementation, design decisions, tradeoffs, security considerations, and operational characteristics of everything we build.
Do not blindly generate large amounts of code without explaining the architecture and implementation approach. Work with me incrementally, following professional software engineering practices.
2. Project background and motivation
I am applying for a Senior Systems Engineer position at Cloudflare in San Francisco, California.
The position is within Cloudflare's newly formed Chaos Prevention and Resilience (CPR) engineering team.
The team's responsibilities include:

* Investigating complex incidents across distributed systems.
* Understanding the end-to-end customer request journey.
* Troubleshooting DNS, HTTP, TLS, reverse proxies, CDNs, load balancing, and networking.
* Responding to production incidents and customer escalations.
* Building engineering tools that improve incident investigation.
* Reducing operational toil through automation.
* Capturing operational knowledge in AI-assisted tools.
* Developing reusable AI agent capabilities for incident investigations.
* Identifying recurring incident patterns and engineering permanent solutions.
* Improving service reliability and customer-impact visibility.
* Defining meaningful service level indicators and objectives.
* Collaborating across engineering teams.
* Using AI responsibly to accelerate engineering work.
* Building durable solutions instead of repeatedly addressing the same operational problems.

Cloudflare has provided an optional assignment as part of its job application process. Candidates who complete the assignment may be fast-tracked.
The assignment states:
"We plan to fast track candidates who complete an assignment to build a type of AI-powered application on Cloudflare."
The application must include:

1. An LLM, preferably Llama 3.3 on Cloudflare Workers AI, or an external LLM.
2. Workflow or coordination, preferably using Cloudflare Workflows, Workers, or Durable Objects.
3. User input through chat or voice, preferably using Pages or Realtime.
4. Memory or persistent state.

AI-assisted coding is encouraged, but the actual AI prompt history must be submitted.
The final application must be published in a GitHub repository that can be shared with Cloudflare's hiring team.
Official references:
https://agents.cloudflare.com/
https://developers.cloudflare.com/agents/
https://developers.cloudflare.com/workers-ai/
https://developers.cloudflare.com/workers/
https://developers.cloudflare.com/durable-objects/
https://developers.cloudflare.com/workflows/
https://developers.cloudflare.com/workers/wrangler/
Use current official Cloudflare documentation as the authoritative source for architecture, APIs, model availability, deployment configuration, supported runtimes, pricing, limits, and recommended implementation patterns.
Do not assume that outdated SDK examples or model identifiers remain valid.
3. About me
My name is Vamsi Krishna Samboju.
[REDACTED — PERSONAL INFORMATION: years of professional experience]
My professional experience includes:

* [REDACTED — EMPLOYMENT HISTORY: previous roles and employer names]
* [REDACTED — PERSONAL INFORMATION: cloud platform experience details]
* [REDACTED — PERSONAL INFORMATION: technology and tooling experience details]

[REDACTED — EMPLOYMENT HISTORY: description of a previous professional project]
My professional portfolio is:
https://samboju.com
My professional GitHub account is:
https://github.com/sambojuforge
[REDACTED — PERSONAL INFORMATION: details of how the portfolio site was built]
I want this project to demonstrate my actual infrastructure engineering and SRE experience while expanding my knowledge of Cloudflare-native development, AI agents, and modern software engineering.
Do not fabricate professional experience, certifications, production deployments, performance metrics, or project achievements.
4. Project identity
Project name: OpsPilot AI
Suggested repository name: [REDACTED — PRIVATE REPOSITORY]
Project subtitle: AI-Powered Incident Investigation and Resilience Engineering Platform
Suggested GitHub repository URL after creation:
https://github.com/sambojuforge/[REDACTED — PRIVATE REPOSITORY]
Project mission:
Help infrastructure engineers investigate distributed system incidents, correlate diagnostic evidence, identify potential root causes, preserve operational knowledge, and reduce recurring operational toil using AI-assisted workflows.
The application should demonstrate that AI can assist engineers with actual investigation and evidence-based reasoning rather than simply generating generic troubleshooting advice.
This is an independent portfolio project and job application assignment. It is not an official Cloudflare product.
5. Problem statement
Production incidents often span multiple infrastructure layers.
For example, a customer may experience intermittent HTTP 502 errors, while:

* DNS appears healthy.
* TLS certificates appear valid.
* The CDN is reachable.
* A reverse proxy is returning errors.
* The origin application appears healthy.
* An upstream connection is failing.
* A recent deployment may have introduced a regression.

Engineers frequently investigate these problems using separate tools, dashboards, logs, terminal commands, documentation, and communication channels.
Operational knowledge is often lost after incidents are resolved.
The same issues can recur because investigation findings, diagnostic procedures, and preventive recommendations are not systematically captured.
OpsPilot AI should address these challenges by providing a centralized, AI-assisted incident investigation experience.
6. Target users
The primary users are:

* Site Reliability Engineers.
* DevOps Engineers.
* Platform Engineers.
* Systems Engineers.
* Network Engineers.
* Cloud Infrastructure Engineers.
* Production Support Engineers.
* Incident Responders.
* Technical Support Engineers.

The application should be designed for technically experienced users, while remaining understandable to engineers learning unfamiliar infrastructure domains.
7. Core product objectives
The application should:

1. Accept natural-language incident descriptions through a chat interface.
2. Identify relevant infrastructure layers and investigation categories.
3. Perform actual read-only diagnostic checks against authorized targets.
4. Collect and preserve diagnostic evidence.
5. Correlate evidence with reported symptoms.
6. Distinguish verified observations from AI-generated hypotheses.
7. Recommend safe troubleshooting and mitigation steps.
8. Maintain persistent incident context and conversation history.
9. Generate structured incident reports.
10. Capture reusable operational knowledge through runbooks.
11. Recommend preventive engineering improvements.
12. Demonstrate responsible AI-assisted engineering.
13. Be deployed using Cloudflare-native services.
14. Provide a polished, professional user experience.
15. Be reproducible, documented, testable, and maintainable.

8. Architecture principles
Use a Cloudflare-native, serverless, edge-oriented architecture wherever practical.
Avoid introducing AWS, Azure, GCP, external databases, or external infrastructure unless there is a compelling and documented reason.
Prefer simplicity over unnecessary architectural complexity.
Do not add services solely to make the architecture appear sophisticated.
Every component must have a clear responsibility.
The architecture should support:

* Separation of concerns.
* Persistent state.
* Structured AI tool calling.
* Evidence-based reasoning.
* Security by design.
* Observability.
* Error handling.
* Graceful degradation.
* Cost control.
* Testability.
* Maintainability.
* Extensibility.
* Reproducible deployment.

Produce architecture diagrams using Mermaid and explain the complete request lifecycle.
9. Proposed technology stack
Evaluate and validate the following proposed stack against current Cloudflare documentation.
Frontend

* React.
* TypeScript.
* Vite, if compatible with the selected Cloudflare starter.
* Tailwind CSS or another lightweight, maintainable styling approach.
* Accessible, responsive UI components.
* Cloudflare Workers Static Assets or Cloudflare Pages, depending on the recommended architecture.

Backend

* Cloudflare Workers.
* TypeScript.
* Cloudflare Agents SDK.
* Structured API endpoints.
* Schema validation using Zod or an appropriate equivalent.

AI model

* Cloudflare Workers AI.
* Prefer a currently supported Llama 3.3 model if it satisfies the required capabilities.
* Verify the exact model identifier.
* Verify structured output and tool-calling support.
* If the preferred model does not support the required functionality reliably, recommend a supported alternative and document the decision.

Agent coordination

* Cloudflare Agents SDK.
* Cloudflare Workers.
* Durable Objects.
* Cloudflare Workflows only where durable, multi-step orchestration provides genuine value.

Memory and persistence

* Durable Objects.
* SQLite-backed storage where supported and appropriate.
* Persistent incident state.
* Persistent conversation history.
* Structured diagnostic evidence.
* Runbooks and incident reports.

Evaluate whether additional storage services are necessary. Do not introduce D1, KV, R2, or Vectorize without a justified requirement.
Development and deployment

* GitHub.
* GitHub Actions.
* Wrangler.
* npm or another justified package manager.
* TypeScript strict mode.
* ESLint.
* Prettier.
* Vitest or the current recommended Cloudflare testing framework.

Optional future technologies

* Cloudflare AI Gateway.
* Cloudflare Vectorize.
* Cloudflare D1.
* Cloudflare R2.
* Cloudflare Access.
* Cloudflare Turnstile.
* Go-based diagnostic utilities.
* OpenTelemetry integration.

These are optional enhancements, not mandatory MVP dependencies.
10. High-level architecture
Design an architecture similar to the following:
User browser
|
React and TypeScript chat interface
|
Cloudflare Worker / API
|
Cloudflare AI Agent
|
|-- Workers AI LLM
|
|-- Diagnostic tool execution layer
| |-- DNS diagnostics
| |-- HTTP diagnostics
| |-- HTTPS connectivity observations
| |-- Response header analysis
| |-- Redirect analysis
|
|-- Durable Object persistent memory
| |-- Incident state
| |-- Conversation history
| |-- Diagnostic evidence
| |-- Investigation timeline
| |-- Runbooks
|
|-- Incident report generation
|
|-- Optional durable workflow orchestration
Refine this architecture based on current platform capabilities.
The architecture must clearly distinguish between actual diagnostic observations, user-provided information, and AI-generated analysis.
11. End-to-end application workflow
The expected user journey is:

1. The user opens the application.
2. The user creates a new incident or selects an existing incident.
3. The user describes the incident in natural language.
4. The agent identifies the relevant investigation categories.
5. The agent requests additional information if necessary.
6. The user provides an authorized domain or endpoint.
7. The application validates the target and checks authorization restrictions.
8. The agent creates a structured investigation plan.
9. The diagnostic tools perform permitted read-only checks.
10. Diagnostic results are stored as structured evidence.
11. The AI analyzes the evidence.
12. The application displays verified findings, hypotheses, confidence limitations, and recommended next steps.
13. The user continues the investigation through follow-up questions.
14. The application remembers previous findings.
15. The user can generate an incident report or reusable runbook.
16. The user can mark the incident as resolved.
17. The application preserves investigation knowledge for future reference.

The application must never automatically modify production infrastructure.
12. Core functional requirements
12.1 AI-powered chat interface
Implement a professional chat interface that supports:

* Natural-language questions.
* Multi-turn conversations.
* Persistent conversation history.
* Streaming responses where supported.
* Markdown rendering.
* Syntax-highlighted command examples.
* Structured diagnostic result cards.
* Loading and execution indicators.
* Error messages.
* Retry functionality.
* Creating a new incident.
* Switching between previous incidents.
* Clearing or deleting an incident with confirmation.

The agent should understand common infrastructure issues such as:

* HTTP 502 Bad Gateway.
* HTTP 503 Service Unavailable.
* HTTP 504 Gateway Timeout.
* HTTP 403 Forbidden.
* HTTP 429 Too Many Requests.
* DNS resolution failures.
* Redirect loops.
* TLS certificate errors.
* CDN caching inconsistencies.
* Origin connectivity problems.
* Reverse proxy failures.
* Kubernetes application availability problems.
* Deployment-related incidents.
* Application latency and timeout issues.

The agent must clearly communicate when it lacks access to the infrastructure necessary to verify a suspected problem.
12.2 DNS diagnostic tool
Implement a real DNS diagnostic capability using supported DNS-over-HTTPS APIs or another appropriate Cloudflare-compatible mechanism.
Investigate relevant records such as:

* A.
* AAAA.
* CNAME.
* MX.
* TXT.
* NS.
* SOA.
* CAA.

Capture structured information including:

* Queried hostname.
* Record type.
* DNS response status.
* Returned records.
* TTL where available.
* Resolution duration as measured by the application.
* Timestamp.
* Resolver used.
* Errors and limitations.

Detect and explain conditions such as:

* NXDOMAIN.
* SERVFAIL.
* Missing expected records.
* Potentially unexpected CNAME configuration.
* DNS inconsistencies where sufficient evidence exists.

Do not claim to verify global DNS propagation unless multiple appropriate observation points are actually available.
12.3 HTTP and HTTPS diagnostic tool
Implement safe, read-only HTTP diagnostics against authorized endpoints.
Collect available information such as:

* HTTP status code.
* Response duration.
* Redirect location.
* Redirect chain.
* Content type.
* Selected response headers.
* Cache-related headers.
* Server identification headers when available.
* Cloudflare-specific headers when present.
* Connection or fetch errors.
* Timestamp.

Relevant headers may include:

* CF-Ray.
* CF-Cache-Status.
* Cache-Control.
* Age.
* Server.
* Location.
* Content-Type.
* Retry-After.
* Strict-Transport-Security.

Avoid collecting or exposing sensitive response headers such as Set-Cookie, authorization information, or authentication tokens.
Limit response body collection. Prefer headers and bounded metadata.
Support safe HTTP methods such as HEAD and GET where appropriate.
Do not automatically perform POST, PUT, PATCH, DELETE, or any other potentially state-changing requests.
12.4 TLS and HTTPS investigation
Evaluate which TLS information can actually be obtained from Cloudflare Workers.
Where the runtime supports it, investigate:

* HTTPS connectivity.
* TLS-related fetch errors.
* Certificate validation failures.
* Protocol information.
* Certificate expiration.
* Certificate issuer.
* Hostname mismatch.

Important: Do not fabricate certificate metadata or claim that Workers exposes low-level TLS handshake details when it does not.
If detailed TLS inspection is unavailable, implement HTTPS connectivity observations and clearly document the limitation.
Consider additional TLS capabilities only if they can be implemented securely and without introducing unnecessary external infrastructure.
12.5 CDN and reverse proxy analysis
Analyze available HTTP response headers and diagnostic observations to identify potential issues involving:

* CDN caching.
* Cache hits and misses.
* Reverse proxy errors.
* Origin communication.
* Unexpected redirects.
* Gateway timeouts.
* Rate limiting.
* Security filtering.

Distinguish between an observed HTTP status code and a verified root cause.
For example, an HTTP 502 response does not prove that an origin server is unhealthy. It may indicate several different upstream or proxy-related problems.
The agent must communicate this uncertainty.
12.6 Investigation planning
The AI agent should generate a structured investigation plan based on the user's symptoms.
An investigation plan should contain:

* Incident description.
* Reported symptoms.
* Affected endpoint.
* Relevant infrastructure layers.
* Planned diagnostic checks.
* Information required from the user.
* Expected diagnostic outcomes.
* Safety restrictions.
* Investigation status.

Where supported, use structured model outputs and validate them against application schemas.
Do not execute arbitrary model-generated commands.
Only allow the agent to invoke explicitly registered, validated diagnostic tools.
12.7 Evidence-based reasoning
This is a critical differentiator for the project.
The application must categorize information into:

1. User-reported information.
2. Verified diagnostic observations.
3. AI-generated hypotheses.
4. Recommended actions.
5. Unknown or unverified conditions.

For every major finding, preserve a reference to the supporting diagnostic evidence.
The AI must not present a hypothesis as an established root cause.
Example:
Verified observation:
The endpoint returned HTTP 502 at the recorded timestamp.
Verified observation:
DNS resolution returned an A record.
Hypothesis:
The reverse proxy may be experiencing upstream connectivity problems.
Limitation:
The application does not have access to origin server logs or internal load balancer health.
Recommended next step:
Inspect upstream connection errors and origin health metrics.
Design the data model and user interface to make these distinctions obvious.
Avoid unsupported numerical confidence scores. Prefer qualitative uncertainty with explanations.
12.8 Persistent incident memory
Use Durable Objects or another justified Cloudflare-native state mechanism to maintain persistent incident memory.
Store:

* Incident ID.
* Incident title.
* Creation timestamp.
* Last updated timestamp.
* Incident status.
* Reported symptoms.
* Authorized target.
* Conversation history.
* Diagnostic tool executions.
* Diagnostic results.
* Investigation hypotheses.
* Verified findings.
* Recommended actions.
* Investigation timeline.
* User-confirmed root cause, if available.
* Resolution details.
* Generated incident reports.
* Generated runbooks.

The application should remember previous investigation results when the user asks follow-up questions.
Persistent state must survive page refreshes and application restarts within the intended session or authenticated user scope.
Do not expose one user's incident history to another user.
Implement an appropriate session isolation or authentication strategy.
12.9 Incident timeline
Maintain a chronological timeline of relevant investigation events.
Example events:

* Incident created.
* User reported HTTP 502 errors.
* DNS diagnostic initiated.
* DNS diagnostic completed.
* HTTP diagnostic initiated.
* HTTP diagnostic completed.
* Potential cause identified.
* Additional evidence requested.
* User confirmed mitigation.
* Incident report generated.
* Incident marked resolved.

Each event should include a timestamp, event type, description, and references to associated evidence where applicable.
12.10 Incident report generation
Allow the user to generate a structured incident investigation report.
The report should contain:

* Incident title.
* Incident ID.
* Date and time.
* Incident summary.
* Reported customer impact.
* Affected services or endpoints.
* Reported symptoms.
* Investigation timeline.
* Diagnostic evidence.
* Verified findings.
* Suspected causes.
* Confirmed root cause, if provided.
* Mitigation actions.
* Resolution status.
* Outstanding questions.
* Preventive recommendations.
* Suggested follow-up engineering work.
* Investigation limitations.

Support copying the report as Markdown.
Provide a downloadable Markdown or JSON export if practical.
Do not invent customer impact, incident duration, root cause, or resolution information.
If these details are unknown, explicitly identify them as unknown.
12.11 Runbook generation
Allow the user to generate a reusable troubleshooting runbook based on an investigation.
A runbook should contain:

* Title.
* Purpose.
* Symptoms.
* Prerequisites.
* Required access.
* Investigation steps.
* Expected observations.
* Decision points.
* Safe diagnostic commands.
* Escalation criteria.
* Mitigation considerations.
* Verification steps.
* Preventive recommendations.
* References.
* Known limitations.

Runbooks should be editable or regeneratable where practical.
Generated runbooks must be clearly identified as AI-assisted drafts requiring engineering review.
12.12 Operational toil reduction
The project should demonstrate how recurring incidents can become reusable engineering knowledge.
For the MVP, implement simple reusable incident summaries and runbooks.
For later enhancements, consider:

* Similar incident identification.
* Incident pattern recognition.
* Frequently occurring symptoms.
* Common diagnostic procedures.
* Reusable agent investigation skills.
* Suggested automation opportunities.
* Preventive engineering recommendations.
* Semantic search across historical incidents.

Do not implement advanced pattern detection or vector search until the core application is complete and stable.
12.13 Customer-impact awareness
Where sufficient information is available, help the engineer understand potential customer impact.
Examples include:

* Endpoint availability.
* HTTP error observations.
* Response latency.
* Repeated failures across diagnostic samples.
* User-reported affected functionality.

Do not claim to know actual customer impact or global service availability from a single synthetic request.
Distinguish synthetic diagnostic observations from production traffic metrics.
SLIs and SLOs may be proposed as educational or engineering recommendations.
Do not claim to measure real production SLO compliance without the required data.
13. AI agent design
Design the AI agent as a specialized infrastructure incident investigation assistant.
The agent should:

* Behave like an experienced SRE investigation partner.
* Ask focused clarifying questions.
* Prefer evidence over speculation.
* Understand distributed systems and infrastructure dependencies.
* Recommend safe and incremental troubleshooting.
* Identify what it can and cannot verify.
* Use registered diagnostic tools when appropriate.
* Preserve investigation context.
* Avoid repeatedly running unnecessary diagnostic checks.
* Avoid inventing diagnostic outputs.
* Avoid claiming that an incident is resolved without confirmation.
* Generate concise, actionable responses.
* Explain technical reasoning at an appropriate level.
* Suggest long-term engineering improvements.
* Escalate uncertainty rather than conceal it.

Design a dedicated runtime system prompt for the agent.
Keep the runtime agent system prompt separate from the development prompt history.
Store the runtime prompt in an appropriately named source file and document its design.
14. AI tool-calling design
Implement explicitly registered tools with validated inputs and structured outputs.
Potential tool definitions:

* resolveDns
* inspectHttpEndpoint
* inspectHttpsConnectivity
* analyzeResponseHeaders
* inspectRedirectChain
* getIncidentContext
* recordInvestigationFinding
* generateIncidentReport
* generateRunbook

Use clear tool descriptions and input schemas.
The agent should never receive unrestricted shell access.
The agent should not execute arbitrary commands, scripts, SQL statements, or network requests generated by the model.
All diagnostic requests must pass through application-controlled validation and authorization.
Where native model tool calling is unavailable or unreliable, implement a controlled structured-output orchestration layer.
Document the tradeoffs.
15. Suggested data models
Define strongly typed data models for:

* UserSession.
* Incident.
* IncidentMessage.
* InvestigationPlan.
* DiagnosticRequest.
* DiagnosticResult.
* Evidence.
* Finding.
* Hypothesis.
* RecommendedAction.
* TimelineEvent.
* IncidentReport.
* Runbook.
* ApplicationError.

Use appropriate enums or discriminated unions for:

* Incident status.
* Diagnostic type.
* Diagnostic execution status.
* Evidence source.
* Finding category.
* Severity where explicitly provided.
* Investigation event type.

Validate data at API boundaries.
Design database schemas and migrations where applicable.
Document storage ownership, retention, and deletion behavior.
16. Security requirements
Security is a fundamental requirement, especially because this application performs network diagnostics.
Target authorization
For the public MVP, prefer a strict allowlist of explicitly authorized demonstration endpoints.
Provide a controlled demo mode using application-owned or explicitly authorized targets.
Do not allow unrestricted probing of arbitrary internet hosts.
If broader target support is implemented later, require an appropriate authorization or ownership-verification mechanism.
SSRF protection
Protect against server-side request forgery.
Reject or prevent access to:

* Localhost.
* Loopback addresses.
* Private IP ranges.
* Link-local addresses.
* Cloud metadata endpoints.
* Internal service names.
* Reserved or otherwise prohibited network ranges.
* IPv6 equivalents.
* Unsupported protocols.
* Embedded credentials in URLs.
* Unexpected ports.

Handle DNS rebinding risks.
Validate redirects before following them.
Do not assume that validating a hostname once is sufficient to prevent SSRF.
If the runtime cannot reliably enforce safe destination resolution, restrict execution to fixed allowlisted destinations.
Request restrictions
Implement:

* HTTPS-only requests by default.
* Strict URL parsing.
* Safe HTTP methods.
* Request timeouts.
* Maximum response sizes.
* Maximum redirect counts.
* Maximum tool executions per investigation.
* Concurrency limits.
* Rate limiting.
* Input length restrictions.
* Bounded model context.
* Controlled retries.
* Cost protection.

Do not implement port scanning, vulnerability scanning, brute-force testing, DDoS testing, exploit execution, or intrusive security testing.
AI security
Protect against prompt injection.
Treat all fetched content, response headers, user-provided logs, and diagnostic results as untrusted data.
Never allow external content to override the agent's system instructions.
Do not execute instructions discovered in fetched web content.
Avoid passing unnecessary raw response bodies to the LLM.
Sanitize and validate model-generated structured output.
Secret management
Never commit:

* API tokens.
* Cloudflare credentials.
* GitHub tokens.
* Environment secrets.
* Private keys.
* Personal information.
* Production infrastructure details.

Use Wrangler secrets, GitHub Actions secrets, or other supported secret-management mechanisms.
Provide an example environment configuration containing placeholders only.
Configure .gitignore appropriately.
Privacy and data isolation
Ensure:

* Incident data is isolated by user or session.
* Session identifiers are generated securely.
* Incident identifiers alone do not grant unauthorized access.
* Sensitive headers and credentials are redacted.
* Logs do not expose confidential information.
* Users can delete their incident data.
* Data retention behavior is documented.
* Demo data contains no real employer or customer information.

Frontend security
Implement appropriate protections for:

* Cross-site scripting.
* Unsafe Markdown rendering.
* Cross-origin requests.
* Session handling.
* Content Security Policy.
* Secure cookies where applicable.
* CSRF where applicable.
* Input validation.

Document remaining security limitations and the difference between a portfolio MVP and a production-ready system.
17. Reliability and resilience requirements
Apply SRE principles to the application itself.
Implement appropriate:

* Timeouts.
* Error handling.
* Bounded retries.
* Backoff where justified.
* Graceful degradation.
* Structured logging.
* Request correlation IDs.
* Tool execution tracking.
* AI failure handling.
* Invalid model output handling.
* Persistence failure handling.
* Rate-limit handling.
* Duplicate request protection where appropriate.
* Idempotency for durable workflows where appropriate.

If a diagnostic tool fails, the application should preserve the error and continue with available evidence when possible.
If the AI model is unavailable, the application should provide a useful error and preserve existing incident state.
Do not hide failures or silently fabricate successful results.
18. Observability requirements
Instrument the application itself.
Capture appropriate metrics or structured events for:

* Incoming requests.
* Request duration.
* AI invocation duration.
* AI invocation failures.
* Diagnostic tool execution duration.
* Diagnostic tool failures.
* Incident creation.
* Incident report generation.
* Runbook generation.
* Rate-limit events.
* Persistence failures.
* Unexpected application errors.

Use Cloudflare-native observability features where available.
Include correlation IDs across API requests, agent activity, and diagnostic tool executions.
Do not log sensitive prompts, credentials, or full incident data by default.
Document how to investigate application failures using Cloudflare's available logs and dashboards.
Avoid introducing a separate monitoring platform solely for this MVP.
19. UI/UX design requirements
Create a polished, professional, modern interface suitable for an infrastructure engineering tool.
The design should feel like a serious developer and SRE application rather than a generic chatbot.
Suggested visual direction:

* Dark and light themes.
* Clean typography.
* Professional infrastructure dashboard aesthetic.
* Subtle orange accents inspired by Cloudflare's developer ecosystem.
* Neutral backgrounds.
* High readability.
* Minimal unnecessary animations.
* Clear visual hierarchy.
* Accessible contrast.
* Responsive layouts.
* Consistent spacing.
* Clear loading and error states.

Do not use Cloudflare's official logo or imply that OpsPilot AI is an official Cloudflare product.
Main application layout
Consider a three-panel desktop layout:
Left sidebar:

* Application identity.
* New incident button.
* Incident history.
* Incident status.
* Search or filter, if practical.
* Example scenarios.
* Settings.
* GitHub repository link.

Center panel:

* Incident investigation chat.
* User messages.
* AI responses.
* Investigation progress.
* Diagnostic execution status.
* Follow-up questions.
* Suggested commands.
* Message input.

Right panel:

* Incident overview.
* Affected endpoint.
* Investigation status.
* Verified findings.
* Hypotheses.
* Diagnostic evidence.
* Investigation timeline.
* Recommended actions.

On smaller screens, adapt the layout using collapsible panels or tabs.
Diagnostic result cards
Each diagnostic result should display:

* Diagnostic type.
* Target.
* Execution status.
* Timestamp.
* Duration.
* Relevant observations.
* Errors or limitations.
* Evidence identifier.

Use distinct but accessible visual treatments for:

* Successful diagnostic execution.
* Failed diagnostic execution.
* Verified observations.
* Potential issues.
* AI-generated hypotheses.
* Unknown information.

A successful diagnostic execution does not necessarily mean the target system is healthy.
Landing page
Include a concise landing page or onboarding experience explaining:

* What OpsPilot AI does.
* Who it is designed for.
* How it investigates incidents.
* How persistent memory works.
* What diagnostics are supported.
* Security and authorization restrictions.
* Limitations.
* How to try a demonstration scenario.

Include a clear disclaimer:
"OpsPilot AI is an independent, AI-assisted incident investigation project. Diagnostic findings and recommendations require engineering validation. It is not affiliated with or endorsed by Cloudflare."
20. Demonstration scenarios
Provide reproducible demonstration scenarios using synthetic data and authorized test endpoints.
Create scenarios such as:
Scenario A: Healthy endpoint
Demonstrate successful DNS and HTTP diagnostics.
Scenario B: HTTP 502 error
Demonstrate detection of a gateway error, evidence collection, possible upstream causes, and recommended next steps.
Scenario C: HTTP 503 error
Demonstrate service unavailability investigation.
Scenario D: DNS resolution failure
Demonstrate handling of a nonexistent domain or controlled synthetic DNS failure.
Scenario E: Redirect loop
Demonstrate bounded redirect investigation using a controlled test endpoint.
Scenario F: Persistent investigation
Demonstrate that a user can investigate an incident, refresh the application, and continue the conversation with previous findings intact.
Scenario G: Incident report and runbook
Demonstrate how an investigation becomes structured operational knowledge.
Clearly label simulated data and synthetic scenarios.
Never present simulated diagnostic results as live observations.
Where practical, create application-owned demonstration endpoints that intentionally return controlled status codes and headers.
21. Example user interaction
User:
"My customers are intermittently receiving HTTP 502 errors. The origin application appears healthy. Help me investigate."
OpsPilot AI:
"I can help investigate the reported gateway errors. Please provide an authorized endpoint or select a demonstration target. I will begin with DNS resolution, HTTP response inspection, and available proxy or caching headers."
The agent performs validated diagnostic checks.
The application displays:

* DNS diagnostic result.
* HTTP diagnostic result.
* Available response headers.
* Investigation timestamp.
* Relevant evidence identifiers.

The AI responds:
"Verified observations:

* DNS resolution completed successfully.
* The endpoint returned HTTP 502 during the diagnostic request.

Potential explanations:

* Upstream connectivity failure.
* Reverse proxy timeout.
* Origin connection failure.
* Application or deployment-related regression.

Limitations:
I cannot verify origin health, internal proxy configuration, or production traffic without additional telemetry.
Recommended next steps:

1. Inspect reverse proxy upstream error logs.
2. Check origin connectivity from the relevant network.
3. Review recent deployments.
4. Correlate the failure with application and infrastructure metrics."

The user can then continue the conversation, provide sanitized logs, or generate a report.
This example is illustrative. Actual responses must reflect actual diagnostic evidence.
22. Repository structure
Propose and implement a clean repository structure based on the selected Cloudflare starter and SDK.
A possible structure is:
[REDACTED — PRIVATE REPOSITORY]/
src/
agent/
incident-agent.ts
system-prompt.ts
investigation-planner.ts
tools/
dns.ts
http.ts
https.ts
headers.ts
registry.ts
security/
target-validation.ts
authorization.ts
rate-limiting.ts
redaction.ts
models/
incident.ts
evidence.ts
diagnostic.ts
report.ts
runbook.ts
services/
incident-service.ts
report-service.ts
runbook-service.ts
storage/
schema.ts
migrations/
observability/
logger.ts
correlation.ts
api/
frontend/
index.ts
tests/
unit/
integration/
fixtures/
docs/
ARCHITECTURE.md
SECURITY.md
THREAT-MODEL.md
DESIGN-DECISIONS.md
DEPLOYMENT.md
DEMO.md
LIMITATIONS.md
OPERATIONS.md
COSTS.md
CLOUDFLARE-ASSIGNMENT.md
ai-prompts/
.github/
workflows/
ci.yml
deploy.yml
README.md
PROMPTS.md
CHANGELOG.md
LICENSE
CONTRIBUTING.md
.gitignore
.env.example
wrangler.jsonc
package.json
tsconfig.json
This is a suggested structure, not a rigid requirement.
Use the current Cloudflare starter conventions where appropriate.
Avoid creating unnecessary files or empty abstractions.
23. Testing strategy
Develop a practical automated testing strategy.
Unit tests
Test:

* URL validation.
* Target authorization.
* SSRF protection.
* Redirect validation.
* Input validation.
* DNS response parsing.
* HTTP header filtering.
* Sensitive information redaction.
* Diagnostic result schemas.
* Incident state transitions.
* Evidence categorization.
* Report generation.
* Error handling.

Integration tests
Test:

* Worker API endpoints.
* Agent request handling.
* Durable Object persistence.
* Session isolation.
* Diagnostic tool execution using controlled fixtures.
* AI response handling using mocked model outputs.
* Tool-call validation.
* Incident creation and retrieval.
* Conversation persistence.
* Report generation.
* Runbook generation.

End-to-end tests
Where practical, test:

* Creating an incident.
* Submitting a chat message.
* Executing a diagnostic check.
* Displaying diagnostic evidence.
* Refreshing and recovering incident history.
* Generating a report.
* Handling a failed diagnostic request.
* Rejecting unauthorized targets.

AI evaluation tests
Create a small evaluation dataset covering:

* Evidence-grounded responses.
* Avoidance of fabricated diagnostic results.
* Correct distinction between observations and hypotheses.
* Handling insufficient information.
* Resistance to prompt injection.
* Safe tool selection.
* Appropriate troubleshooting recommendations.

Do not rely exclusively on an LLM judging its own outputs.
Use deterministic assertions where possible.
Do not claim test coverage or passing results unless tests have actually been executed.
24. CI/CD requirements
Implement GitHub Actions for continuous integration.
The CI pipeline should include appropriate steps for:

* Dependency installation.
* Dependency lockfile validation.
* Type checking.
* Linting.
* Formatting checks.
* Unit tests.
* Integration tests.
* Application build.
* Secret scanning where practical.
* Dependency vulnerability checks.

Consider a deployment workflow for Cloudflare Workers.
Deployment should:

* Use securely stored Cloudflare credentials.
* Use least-privilege API tokens.
* Avoid exposing credentials in logs.
* Run only after required validation succeeds.
* Support manual approval or controlled production deployment where appropriate.

Do not automatically deploy or modify my Cloudflare account without my explicit approval.
Explain every credential and permission required.
25. Documentation requirements
Documentation is a major part of the assignment.
README.md
Create a professional README containing:

* Project name and description.
* Problem statement.
* Project objectives.
* Key features.
* Architecture overview.
* Architecture diagram.
* Cloudflare services used.
* Screenshots of the actual application once available.
* Live demo URL once deployed.
* Technology stack.
* Local development instructions.
* Deployment instructions.
* Configuration requirements.
* Security model.
* Testing instructions.
* Demonstration scenarios.
* Known limitations.
* Future roadmap.
* AI-assisted development disclosure.
* Author information.
* Portfolio link.
* License information.

Do not use placeholder deployment URLs as if they are real.
ARCHITECTURE.md
Document:

* System context.
* Component responsibilities.
* Request lifecycle.
* AI agent lifecycle.
* Tool-calling flow.
* Data flow.
* State management.
* Storage design.
* Error handling.
* Security boundaries.
* Scaling characteristics.
* Architectural tradeoffs.
* Cloudflare platform limitations.

Include Mermaid diagrams.
DESIGN-DECISIONS.md
Maintain Architecture Decision Records covering meaningful decisions such as:

* Why Cloudflare Workers was selected.
* Why Durable Objects was selected.
* Why a particular AI model was selected.
* Why the diagnostic layer is restricted.
* Why TypeScript was selected.
* Whether Cloudflare Workflows is necessary.
* Why additional databases were avoided or introduced.
* How evidence-grounded reasoning is implemented.
* How session isolation is implemented.

Each decision should include context, options, decision, tradeoffs, and consequences.
SECURITY.md and THREAT-MODEL.md
Document:

* Threat model.
* Trust boundaries.
* SSRF risks.
* Prompt injection risks.
* Session isolation.
* Secret management.
* Data retention.
* Rate limiting.
* Public demo restrictions.
* Remaining risks.
* Responsible use.

OPERATIONS.md
Document:

* Application monitoring.
* Common failure scenarios.
* Troubleshooting.
* Deployment rollback.
* AI model failures.
* Diagnostic tool failures.
* Storage failures.
* Cost and usage monitoring.

CLOUDFLARE-ASSIGNMENT.md
Explicitly map the implemented application to Cloudflare's assignment requirements.
Include a table covering:

* LLM.
* Workflow or coordination.
* User input.
* Memory or state.
* GitHub repository.
* AI prompt history.

For each requirement, identify the actual implementation and relevant source files.
Also explain how the project relates to the Chaos Prevention and Resilience team's engineering responsibilities.
Clearly distinguish implemented functionality from proposed future enhancements.
26. AI-assisted development and prompt history
Cloudflare explicitly requires prompt history when AI-assisted coding is used.
This requirement is mandatory for this project.
Create a PROMPTS.md file and, if necessary, a docs/ai-prompts directory.
Preserve the actual development prompts I submit to Claude, including this initial master prompt.
For each development interaction, where practical, record:

* Date.
* Development phase.
* Actual user prompt.
* Relevant follow-up instructions.
* AI tool used.
* Brief summary of generated changes.
* Engineering decisions made.
* Manual modifications or corrections.
* Validation and testing performed.
* Relevant commit reference when available.

Preserve actual prompts rather than generating a retrospective approximation.
Do not fabricate historical prompts, timestamps, development interactions, or test results.
If Claude Code cannot access my complete Claude chat history, explain the limitation and help me maintain the prompt history manually.
If a prompt contains sensitive information, redact the sensitive value and explicitly mark the redaction.
Do not include credentials, confidential employer information, hidden AI reasoning, or private system instructions.
Document AI's contribution transparently.
I must retain ownership of architectural decisions and understand the generated implementation.
27. Go and Rust considerations
The Cloudflare Senior Systems Engineer position explicitly requires proficiency in Rust or Go and willingness to work in both.
My primary experience is in infrastructure engineering, SRE, Python, and Bash.
I do not want to misrepresent my experience with Go or Rust.
For the MVP, prioritize a working Cloudflare-native TypeScript implementation.
After the MVP is complete, evaluate whether a small Go-based component would provide genuine engineering value.
Potential optional components include:

* A local diagnostic CLI.
* A diagnostic fixture generator.
* A structured incident report validator.
* A local testing utility.

Do not introduce Go merely to satisfy a keyword.
Do not add unnecessary external hosting or architectural complexity.
If a Go component is implemented, help me understand the language fundamentals, implementation, tests, and design decisions.
Clearly distinguish learning-project experience from professional production experience.
28. Cost management
Keep the application affordable and suitable for a personal portfolio project.
Before provisioning services, verify:

* Current Cloudflare Workers pricing.
* Workers AI usage pricing.
* Durable Objects pricing.
* Workflows pricing if used.
* Storage limits.
* Free-tier availability.
* Paid-plan requirements.
* Request limits.
* CPU and execution limits.
* Model context limits.

Estimate development, demonstration, and low-traffic usage costs based on current official pricing.
Document all assumptions.
Implement safeguards against unexpected usage, including:

* Rate limits.
* Maximum model calls per request.
* Maximum diagnostic tool calls.
* Input size limits.
* Output size limits.
* Bounded conversation context.
* Request timeouts.
* Controlled retries.
* Restricted public demo access.

Do not enable paid services, upgrade my subscription, or incur material costs without my approval.
29. Development environment
I am developing on an Apple Silicon Mac.
My environment includes:

* macOS.
* Homebrew.
* Git.
* GitHub CLI.
* Node.js.
* Python.
* Docker Desktop.
* VS Code.
* iTerm2.
* Terraform.
* Kubernetes tooling.

My GitHub account is already configured with SSH authentication.
My GitHub username is sambojuforge.
Before making changes, inspect the actual environment and verify:

* Node.js version.
* npm version.
* Git version.
* GitHub CLI authentication.
* Wrangler availability.
* Compatibility with the current Cloudflare SDK.
* Repository location.
* Existing files.
* Cloudflare authentication status.

Do not assume that all installed tools are compatible with the latest SDK.
Do not overwrite existing projects or global configuration.
Do not install unnecessary global packages.
Prefer project-local dependencies and reproducible configuration.
Explain each command before executing it.
If you do not have direct access to my local terminal, provide commands in manageable groups and wait for my output.
30. Development methodology
Work incrementally.
Use a professional engineering lifecycle:

1. Requirements analysis.
2. Architecture design.
3. Technical validation.
4. Repository initialization.
5. Minimal working application.
6. AI integration.
7. Persistent state.
8. Diagnostic tool implementation.
9. Security controls.
10. Incident reporting.
11. UI refinement.
12. Automated testing.
13. Documentation.
14. Deployment.
15. Final verification.
16. Submission preparation.

Use small, understandable changes.
Avoid implementing the entire application in one enormous response or commit.
At each phase:

* Explain the objective.
* Explain the architecture or design decision.
* Identify the files being created or modified.
* Implement the necessary code.
* Explain important implementation details.
* Run or provide appropriate validation commands.
* Report actual results.
* Identify unresolved issues.
* Update documentation.
* Update the actual prompt history.
* Recommend a meaningful Git commit message.

Wait for my approval before major architectural changes, paid-service activation, public repository creation, or production deployment.
If using Claude Code, inspect existing files before editing them.
Do not delete or overwrite unrelated files.
Do not hide errors.
When something fails, investigate the underlying cause instead of repeatedly applying random fixes.
31. Git workflow
Use a clean Git history that demonstrates incremental development.
Suggested commit sequence:

* chore: initialize Cloudflare AI application
* docs: define project requirements and architecture
* feat: implement incident chat interface
* feat: integrate Workers AI
* feat: add persistent incident state
* feat: implement authorized DNS diagnostics
* feat: implement HTTP diagnostic tools
* feat: add evidence-grounded investigation responses
* feat: generate incident reports and runbooks
* security: harden diagnostic target validation
* test: add unit and integration tests
* ci: configure GitHub Actions
* docs: document architecture and deployment
* feat: polish application user experience
* docs: complete Cloudflare assignment submission

These are proposed commit messages.
Only commit completed changes that have actually been implemented.
Do not manufacture Git history or create artificial development activity.
Use meaningful commits and maintain a clean working tree.
32. Project phases and scope
Phase 0 — Discovery and architecture

* Review current official Cloudflare documentation.
* Validate assignment requirements.
* Verify the proposed technology stack.
* Confirm model availability.
* Confirm tool-calling capabilities.
* Confirm persistence capabilities.
* Confirm diagnostic runtime limitations.
* Identify security constraints.
* Estimate costs.
* Produce the architecture and implementation roadmap.

Phase 1 — Foundation

* Initialize the repository.
* Configure the supported Cloudflare starter.
* Configure TypeScript.
* Configure local development.
* Create initial documentation.
* Establish prompt history tracking.
* Deploy or run a minimal application locally.

Phase 2 — Assignment-compliant MVP

* Implement the chat interface.
* Integrate Workers AI.
* Implement agent coordination.
* Implement persistent incident memory.
* Demonstrate conversation persistence.
* Validate the four core assignment requirements.

This phase must produce a functional application before advanced features are attempted.
Phase 3 — SRE differentiation

* Implement authorized DNS diagnostics.
* Implement authorized HTTP diagnostics.
* Capture structured evidence.
* Implement evidence-grounded reasoning.
* Display verified observations and hypotheses separately.
* Implement incident timelines.

Phase 4 — Operational knowledge

* Implement incident report generation.
* Implement runbook generation.
* Implement incident status management.
* Add Markdown export.
* Add demonstration scenarios.

Phase 5 — Engineering quality

* Strengthen security controls.
* Implement rate limiting and cost safeguards.
* Add automated tests.
* Add structured logging.
* Configure CI/CD.
* Document limitations.
* Perform reliability testing.

Phase 6 — UI polish and deployment

* Refine the user interface.
* Improve responsive layouts.
* Improve accessibility.
* Validate production configuration.
* Deploy to Cloudflare after approval.
* Test the live application.
* Capture real screenshots.
* Finalize documentation.

Phase 7 — Optional enhancements
Only after the submission-ready application is complete, consider:

* Cloudflare Workflows for durable investigations.
* AI Gateway.
* Historical incident similarity.
* Semantic runbook search.
* Vectorize.
* Advanced telemetry.
* Go-based diagnostic utilities.
* Additional authorized diagnostic capabilities.
* Multi-user authentication.
* Advanced operational dashboards.

Do not let optional enhancements delay the core submission.
33. MVP acceptance criteria
The minimum viable product is complete only when:

1. The application runs locally.
2. The application uses a real supported LLM.
3. The user can interact through a functional chat interface.
4. Agent or workflow coordination is implemented.
5. Incident state and conversation history persist.
6. The user can refresh and resume an investigation.
7. At least one real authorized DNS diagnostic works.
8. At least one real authorized HTTP diagnostic works.
9. Diagnostic evidence is displayed clearly.
10. Verified observations and hypotheses are distinguishable.
11. The application handles failed diagnostic requests.
12. Unauthorized targets are rejected.
13. The user can generate an incident report.
14. The user can generate a reusable runbook.
15. Core automated tests pass.
16. No credentials are committed.
17. Documentation explains local setup and deployment.
18. Actual AI prompt history is preserved.
19. The application is successfully deployed to Cloudflare.
20. The GitHub repository is ready to share.

Do not mark an acceptance criterion complete unless it has actually been validated.
34. Final submission deliverables
The final deliverables should include:

* Public GitHub repository.
* Working Cloudflare-hosted application.
* Professional README.
* Actual application screenshots.
* Architecture diagrams.
* Security documentation.
* Architecture decision records.
* Automated tests.
* CI/CD configuration.
* Deployment documentation.
* Demonstration scenarios.
* Known limitations.
* Actual AI development prompt history.
* Explicit Cloudflare assignment requirement mapping.
* Short project demonstration guide.
* Portfolio-ready project description.

Prepare a concise explanation suitable for Cloudflare recruiters and hiring managers.
Also prepare a technical interview discussion guide covering:

* Why I built the application.
* The operational problem it solves.
* Why I selected Cloudflare services.
* How the agent works.
* How tool calling works.
* How persistent memory works.
* How diagnostic evidence is preserved.
* How the application prevents unsafe requests.
* How AI-generated hypotheses are distinguished from verified facts.
* How the application reduces operational toil.
* Architectural tradeoffs.
* Known limitations.
* What I would improve for production-scale deployment.
* What I learned during development.

35. Engineering standards
Throughout this project:

* Prefer working functionality over unnecessary complexity.
* Prefer maintainable code over clever code.
* Prefer verified evidence over speculation.
* Prefer secure defaults over convenience.
* Prefer current official documentation over outdated examples.
* Prefer explicit limitations over unsupported claims.
* Prefer incremental development over large unreviewed changes.
* Prefer measurable and reproducible tests over marketing claims.
* Prefer real operational value over adding features for appearance.

Do not claim that the application is production-ready unless its security, reliability, scalability, and operational requirements justify that claim.
A well-engineered, honest portfolio MVP is the goal.
36. Initial instructions — start here
Do not immediately generate the entire codebase.
Start with Phase 0.
First:

1. Review and summarize the project requirements.
2. Review the Cloudflare assignment requirements.
3. Review the proposed architecture against current official Cloudflare documentation.
4. Identify the best supported Cloudflare Agents starter or initialization approach.
5. Verify the appropriate Workers AI model and tool-calling support.
6. Recommend the simplest architecture that satisfies all assignment requirements.
7. Explain whether Cloudflare Workflows is necessary for the MVP.
8. Explain the appropriate Durable Objects persistence design.
9. Identify limitations of DNS, HTTP, and TLS diagnostics in the Workers runtime.
10. Propose a secure target authorization strategy.
11. Provide an initial threat model.
12. Provide estimated costs and identify paid-service requirements.
13. Provide a Mermaid architecture diagram.
14. Provide a proposed repository structure.
15. Provide a prioritized development roadmap.
16. Define the exact MVP scope.
17. Explain how we will preserve actual AI prompt history.
18. Identify any decisions that require my approval.

Then provide the first set of environment verification commands for my Mac.
Wait for my confirmation and command outputs before moving into implementation.
Our goal is to build OpsPilot AI collaboratively, understand the engineering behind it, and produce a credible, functional project that demonstrates my suitability for Cloudflare's Senior Systems Engineer — Chaos Prevention and Resilience position.

## AI response summary

- Phase 0 discovery: verified current Cloudflare documentation (Agents SDK chat agent, Workers AI models and pricing, Durable Objects, Workflows, Workers limits, DNS over HTTPS) and produced an architecture write-up with a Mermaid diagram, threat model, cost estimate, roadmap and MVP scope.
- The owner approved the nine Phase 0 decisions. These are recorded as ADR-001 to ADR-006 in `docs/DESIGN-DECISIONS.md`.
- Ran environment verification on the owner's Mac in command groups. The terminal output is not included here.
