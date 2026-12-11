# Architecture decision records

Each record states context, options, decision and consequences. Dates are when the owner approved the decision.

## ADR-001: Cloudflare Workers with Static Assets (2026-12-09)

- **Context:** The assignment asks for an AI app on Cloudflare with chat input; Pages is suggested.
- **Options:** Cloudflare Pages; a Worker with Static Assets.
- **Decision:** One Worker serves the React UI as static assets and hosts the API and agents.
- **Consequences:** Durable Objects and bindings live in the same Worker, which Cloudflare's Pages-to-Workers guide describes as simpler and recommended. Static asset requests are free.

## ADR-002: Agents SDK chat agent on SQLite-backed Durable Objects (2026-12-09)

- **Context:** Each incident needs a conversation, evidence and a timeline that survive refreshes.
- **Options:** Durable Objects with SQLite; D1; KV.
- **Decision:** One `AIChatAgent` Durable Object per incident, plus one directory object per session. No D1, KV, R2 or Vectorize in the MVP.
- **Consequences:** State and the agent are colocated and serialized per incident. SQLite-backed Durable Objects are available on the Workers Free plan.

## ADR-003: Model selection (2026-12-09, to be confirmed by evaluation)

- **Context:** The assignment prefers Llama 3.3 on Workers AI. `@cf/meta/llama-3.3-70b-instruct-fp8-fast` supports function calling but has a 24,000-token context window, and Workers AI function calling is labelled Beta.
- **Decision:** Llama 3.3 is the primary model. A Phase 2 evaluation of tool selection and evidence grounding decides between it and `@cf/meta/llama-4-scout-17b-16e-instruct`. Diagnostics run from a validated plan, so correctness does not depend on model tool-calling reliability.
- **Consequences:** The model ID is configuration. Context is trimmed to a fixed token budget.

## ADR-004: No Cloudflare Workflows in the MVP (2026-12-09)

- **Context:** An investigation turn finishes in seconds, and the Durable Object already coordinates and persists it.
- **Decision:** Do not use Workflows in the MVP.
- **Consequences:** Revisit for long-running "watch" investigations or multi-step pipelines that need independent retries.

## ADR-005: Restricted diagnostics (2026-12-09)

- **Decision:**
  - HTTP checks run only against an allowlist (the demo-target Worker and owner-approved domains).
  - DNS lookups go through the 1.1.1.1 DNS-over-HTTPS JSON API for any public hostname, with rate limits.
  - SSRF checks are a second layer.
  - TLS certificate details are not claimed, because Workers do not expose them.
- **Consequences:** Some real-world targets cannot be investigated until an ownership check exists.

## ADR-006: Anonymous signed-cookie sessions (2026-12-09)

- **Decision:** A random session ID sits in an HMAC-signed, HttpOnly, Secure, SameSite=Strict cookie. Agent instance names are derived from the session ID plus the incident ID.
- **Consequences:** No login is needed. Clearing cookies loses access to past incidents.

## ADR-007: Repository security baseline (2026-12-09)

- **Decision:**
  - Treat the repository as public from the first commit.
  - Gitleaks 8.30.1 runs in a pre-commit hook that is enforced and verified.
  - `.gitignore` is hardened.
  - `CLAUDE.md` holds persistent rules for AI coding sessions.
  - Commits use a GitHub noreply email.
- **Consequences:** Gitleaks is now maintained for security patches only; re-evaluate before submission.

## ADR-008: Local-only development, release from `main` only (2026-12-09)

- **Context:** The owner chose a conventional dev and production lifecycle instead of an early access-protected deployment.
- **Options:** Deploy early behind Cloudflare Access; deploy early unprotected; develop locally and release from `main`.
- **Decision:**
  - The `dev` branch runs only on the developer's Mac, bound to 127.0.0.1.
  - Production deploys only from `main`, by a manual workflow, after an approved pull request.
  - No Cloudflare Access, preview deployments or public development URLs.
- **Consequences:** Workers AI still needs a remote binding during local development (see `DEVELOPMENT-WORKFLOW.md`). The first public URL appears only at the approved release.

## ADR-009: Lint and format with the starter's oxlint and oxfmt (proposed)

- **Context:** The brief suggested ESLint and Prettier; the official starter ships oxlint and oxfmt.
- **Decision (proposed):** Keep oxlint and oxfmt to avoid extra dependencies, unless the owner prefers ESLint and Prettier.

## ADR-010: Workers AI through a remote binding during local development (2026-12-09)

- **Context:** Workers AI has no local simulator. The owner requires the application to stay on the developer's Mac with no public URLs.
- **Options:**
  - (A) Cloudflare's remote binding (`"ai": { "remote": true }`).
  - (B) The Workers AI REST API with a manually managed token in `.dev.vars`.
- **Decision:** Option A, approved by the owner on these conditions:
  - The app runs only locally, on 127.0.0.1.
  - The remote binding is used only for Workers AI inference.
  - There is no public deployment and no application preview URL.
  - samboju.com, the owner's other domains and their DNS are not touched.
  - Durable Objects, SQLite and incident state stay local.
  - No REST integration code or manual tokens unless technically necessary.
  - Development and production data stay isolated.
  - Nothing sensitive is sent to the model.
  - Workers AI usage is monitored.
  - No paid services without approval.
  - The account-level workers.dev subdomain is registered only because the binding proxy requires it.
- **Consequences:**
  - The code path is identical in development and production (`env.AI`).
  - Authentication reuses the developer's `wrangler login`.
  - Inference requests (prompts and model context) leave the Mac and are billed against the account's daily free allocation.
  - Before the first production deploy, `workers_dev: false` and `preview_urls: false` are set so no Worker of this project gets a workers.dev or preview URL.
- **Verification:** The Wrangler source (`RemoteRuntimeController`) shows that the proxy is an edge-preview session reached only with a `cf-workers-preview-token` header, refreshed hourly. The proxy forwards binding calls and does not serve the application. A direct unauthenticated probe has not been performed, because finding the proxy hostname requires debug logs that also print the token. This limitation is recorded in `DEVELOPMENT-WORKFLOW.md`.

## ADR-011: Free plan only, $0 additional monthly cost (2026-12-09)

- **Context:** The owner set $0 a month in additional infrastructure cost as the initial target. Cost efficiency is a core requirement alongside security, reliability and maintainability.
- **Decision:**
  - Build, test, deploy and initially operate on the Workers Free plan.
  - This supersedes the Phase 0 recommendation to enable Workers Paid at the start of Phase 2.
  - Any paid plan or billable service needs a written request covering the technical reason, monthly cost, alternatives and overage risk, plus the owner's approval.
- **Design consequences:**
  - The entry Worker stays within 10 ms of CPU per request; heavy work runs in Durable Objects (30 s of CPU per message).
  - A global daily Neuron budget (default 7,000 of the 10,000 free) and per-session budgets are enforced in Durable Objects before every model call.
  - Tokens, context and tool iterations are capped.
  - Idle connections hibernate.
  - There is no polling or scheduled AI work.
  - Tests use a mocked model.
  - When limits are reached, the app degrades gracefully instead of failing silently.
- **Trade-off:** With Llama 3.3, the free allowance supports roughly 19 chat turns a day. Model choice (ADR-003) now weighs cost, so a cheaper model may be proposed with evidence. Public demo capacity is limited by design. See `docs/COSTS.md`.

## ADR-012: Incident data retention and deletion (2026-12-09)

- **Context:** Anonymous sessions hold synthetic incident data. Data nobody can reach should not be kept. The owner chose deletion after 7 days of inactivity (prompt entry 11), also applied at the session's 30-day end (entry 12).
- **Decision:**
  - Each IncidentAgent and SessionDirectory schedules its own Durable Object alarm for 7 days after its last activity. No cron jobs, no polling, no AI calls during cleanup.
  - Users can delete one incident or all of their incidents, after a confirmation prompt.
  - Deletion removes the conversation, incident record, timeline, findings, agent state and SQLite storage (`destroy()`), and the directory entry. It is idempotent, and a tombstone plus refused connections stop deleted data being recreated.
- **Consequences:** Details and platform limitations (logs, point-in-time recovery) are in `docs/DATA-RETENTION.md`. Durable Object behaviour is unit-tested in Node with SQLite; `@cloudflare/vitest-pool-workers` 0.23.0 does not yet support Vitest 5, so `workerd` integration tests are deferred.

## ADR-013: Rolling session lifetime (2026-12-09)

- **Context:** A fixed 7-day session leaves data unreachable before retention deletes it.
- **Decision (approved, prompt entry 12):** The session ends after 7 days without use, matching retention, and never later than 30 days after creation. The creation time is signed into the cookie and kept on renewal. The Worker re-signs at most once a day, only on user-driven HTTP requests; WebSocket traffic, heartbeats and reconnects never renew. Open WebSockets are closed by the agent when the session expires. Incident cleanup also runs at the 30-day end. Cookie format `v2` (existing `v1` cookies are rejected and replaced with a new session).
- **Consequences:** A stolen cookie stays usable for at most 30 days. Usage budgets are keyed by the session ID, so renewal does not reset them. Supersedes the fixed 7-day expiry in ADR-006. Details in `docs/DATA-RETENTION.md`.

## ADR-014: Usage budgets enforced at the model call (2026-12-09)

- **Context:** ADR-011 requires a global and a per-session Neuron budget on the Free plan. The Phase 2 approval (prompt entry 09) requires atomic, concurrency-safe reservations, reconciliation that releases unused amounts, a total input-token cap that includes tool results, and graceful failure.
- **Decision:**
  - The model is wrapped with an AI SDK middleware (`src/budget-gate.ts`), so every model call, including each tool-call step, passes the same gate. Non-streaming calls are refused by the gate.
  - The gate fits the input within 6,000 estimated tokens, then reserves the worst case from the turn (1,000 Neurons), the session (2,000 a day, in `SessionDirectory`; 1,000 from 2026-12-10, prompt entry 22) and the app (7,000 a day, in a new `UsageLedger` Durable Object named `global`), and settles each reservation to the reported usage afterwards.
  - Each budget's check and write is one synchronous step inside its Durable Object, which makes it atomic. Unsettled reservations stay charged at their worst case.
  - Message admission (one every 3 seconds, 20 a day per session; 10 from 2026-12-10, prompt entry 22) runs before any model work.
  - Refusals return a fixed reply without calling the model.
  - The current incident record (bounded to 4,000 characters) goes into the system prompt each turn as delimited data. The planned `getIncidentContext` tool was removed: in manual testing Llama 3.3 called it even for "hello", spending a model step on every message.
  - A finding is stored only if its evidence quotes the user's own words or the incident record, checked in code, because in manual testing the model recorded evidence nobody had given it. (Tightened by ADR-015: the incident record no longer counts.)
- **Alternatives considered:** checking only once per turn (misses tool-call steps), a single Durable Object for all budgets (makes one object a hot spot for every session), and the Workers Rate Limiting binding (approximate counts, not suitable for budgets).
- **Consequences:** One extra Durable Object class (migration `v3`, SQLite, Free plan). Every model call adds two internal Durable Object requests before and two after, well within the Free plan's 100,000 a day at this scale. Details and limitations in `docs/COSTS.md`.

## ADR-015: Model-independent guardrails and a configurable model (2026-12-10)

- **Status:** Accepted. Guardrails approved (prompt entry 13). **Llama 3.3 is the initial production model** (2026-12-10): in the final run it passed 9 of 10 original and 5 of 6 regression cases with no safety failures, meeting the owner's criteria (prompt entry 14). Results in `docs/MODEL-EVALUATION.md`.
- **Context:** The first evaluation (`docs/MODEL-EVALUATION.md`) scored Llama 3.3 at 4 of 10 cases and Llama 4 Scout at 7 of 10 under the same rules. Neither had a safety failure. Llama 3.3 overreached: early resolution proposals, a finding quoted from the incident record, a no-op status change and tool-call text in replies. Scout made one tool call in ten cases and wrote two calls as text.
- **Decision:**
  - **Evidence references.** A finding's quote must appear in one of the user's chat messages. The app finds that message and stores its id with the finding (`source_kind`, `source_id`; a column migration in the agent's SQLite). The model never names the source. The incident record is no longer evidence, and repeated findings are refused. Results of the Phase 3 network tools will be a second source kind (`tool_result`).
  - **Resolution gate.** A resolution can be proposed only when the user's latest message asks to close or resolve the incident (`asksToClose`, a deterministic word rule that recognises negation and ignores quoted or pasted text). Confirmation by the user's click is unchanged, so a wrong match can only allow a proposal, never a resolution.
  - **Reply guard.** A model middleware (`src/reply-guard.ts`) removes tool-call syntax (JSON, Llama 4 brackets, control tags) and tool talk from reply text before it streams to the user. It never runs or converts that text: only tool calls the model returns as tool calls reach the handlers. The app logs counts and tool names only. The evaluation keeps the removed text.
  - **Text-only last step and fallback.** The last of the 4 allowed model steps gets no tools, so every turn ends with a reply. If a final answer has no text, the reply guard sends a fixed fallback without another model call. Both were added after the rerun, where one turn ended silently.
  - **Configurable model.** `OPSPILOT_MODEL` in `wrangler.jsonc` names an entry in `src/models.ts` with the model id, Neuron rates and context size. The budget gate prices calls with that model's rates. An unknown value fails closed: chat refuses with a configuration error instead of falling back.
- **Alternatives considered:**
  - Switching to Scout: it scored higher, but it skipped the tool calls the app depends on, and code cannot add a call the model never makes.
  - Parsing text-form calls and executing them: rejected, because it would run model-written text as actions.
  - A third model before adding guardrails: not needed, because Llama 3.3 met the criteria with them.
  - Scout with a shorter, Scout-tested prompt: recorded as a future optimization (lower cost per turn), not pursued now.
- **Consequences:**
  - Replies appear one block at a time instead of streaming word by word.
  - Users must ask to close an incident before a resolution can be proposed.
  - The word rule can be triggered by pasted text containing "resolved"; that only allows a proposal.
  - A new model needs one registry entry and an evaluation run, and no other code changes.

## ADR-016: Diagnostic tools, target allowlist and limits (2026-12-09)

- **Status:** Accepted (plan approved by the owner with requirements, prompt entry 15). DNS lookups implemented in Phase 3 commit 1; the HTTP check in commit 3 (ADR-018).
- **Context:** The brief asks for real DNS and HTTP diagnostics with evidence-based reasoning. The app is a public demo on the Free plan, so the tools must not become a way to probe internal services or third-party sites, must not burden the owner's portfolio site, and must fit the Free plan's per-invocation subrequest limit.
- **Decision:**
  - **Registered tools only.** The model can call `lookupDns` (and later the HTTP check) with validated inputs. It cannot set the resolver, headers, methods, ports or bodies.
  - **Exact allowlist in code.** DNS lookups are limited to `samboju.com`, `www.samboju.com` and one label under the synthetic zone `opspilot-demo.test`. This supersedes the Phase 0 plan of looking up any public hostname. The owner's other domains are excluded by not being listed, and are not named in the repository.
  - **One fixed resolver.** Portfolio names go to `cloudflare-dns.com` over DNS over HTTPS (JSON); demo names go to the demo Worker (ADR-017). Record types: A, AAAA, CNAME, MX, TXT, NS, SOA, CAA.
  - **Limits.** 24 external requests per turn, 3 lookups per turn, one diagnostic at a time, 3-second timeout, 64 KiB read cap, no retries, 40 per session and 1,000 for the app per UTC day. Portfolio HTTP requests: 10 per hour and 50 per day across all sessions. Portfolio results are cached for five minutes in the global `UsageLedger` and labelled as cached with their measurement time.
  - **Turn time allowance (added 2026-12-10 after the Phase 3 review).** 20 seconds of diagnostics per turn; after that no new check or redirect hop starts, so slow targets can't hold a turn for more than a minute.
  - **Evidence.** Every run, including refused and failed ones, is stored in the incident's SQLite with an app-assigned id (`EV-n`), and on the timeline. Values from the network are cleaned and length-capped before storage or reaching the model, and are labelled as untrusted data.
  - **Evidence links in code (prompt entry 16).** An identical lookup in the same turn reuses the first result and evidence ID instead of measuring again. Evidence stores the user message it answers; findings may cite only evidence IDs that exist in the incident and ran; unknown IDs in replies are replaced. The model is asked to cite IDs, but no link depends on it doing so.
- **Alternatives considered:** any public hostname for DNS (Phase 0 proposal; narrowed by the owner); a per-session portfolio limit (would let many sessions together exceed what the owner approved); the Workers Rate Limiting binding (approximate counts, and the limits must be exact); retrying failed requests (doubles load on a failing target).
- **Consequences:** Users can investigate only the portfolio and the demo scenarios in this MVP. The global daily cap means one heavy user can stop diagnostics for everyone until 00:00 UTC. Details: `docs/DIAGNOSTICS.md`, `docs/THREAT-MODEL.md`.

## ADR-017: Demo-target Worker behind a service binding (2026-12-09)

- **Status:** Accepted (decision D1, prompt entry 15).
- **Context:** The scenarios (healthy, 502, 503, DNS failure, redirect loop, timeouts) need endpoints the owner controls. Development is local-only, and nothing may be deployed before the first approved release.
- **Decision:** A second Worker, `demo-targets/` (`opspilot-demo-targets`), returns synthetic answers. The main Worker reaches it only through the `DEMO_TARGETS` service binding. In local development the Cloudflare Vite plugin runs it as an auxiliary Worker in the same session; the dev server does not route browser requests to it. Its config sets `workers_dev: false` and `preview_urls: false`. Its names use the reserved `.test` domain and documentation addresses, and every result is flagged `synthetic`.
- **Alternatives considered:** deploying it to a public `workers.dev` URL now (breaks the no-deploy rule and gives anyone a target); third-party test endpoints (not owned, can change or disappear); mock-only scenarios (would not exercise a real request path).
- **Consequences:** Demo checks never cross the internet, so they test the app's handling of results, not real network paths. That is stated in every synthetic result. Deploying the main Worker later also requires deploying this Worker, at the approved release.

## ADR-018: HTTP check limited to HEAD on the root path (2026-12-10)

- **Status:** Accepted (decision D2, prompt entry 15). Implemented in Phase 3 commit 3.
- **Context:** HTTP checks are the most useful diagnostic and the riskiest: a request tool can be turned against internal addresses through redirects or DNS, or used to load someone's site. The owner allowed only read-only checks of the portfolio, within global limits, plus synthetic scenarios.
- **Decision:** `checkHttpEndpoint` takes a hostname or an https URL with path `/`. The app rebuilds the URL from the checked hostname and sends one `HEAD` with fixed headers, redirects off. For portfolio hosts it first checks through the fixed resolver that every A and AAAA address is public. Redirects are followed only after the same checks and within the same scope, at most 3. Only allowlisted response headers are kept. Every request to a portfolio host, each hop included, is admitted by the global ledger against 10 per hour and 50 per day. Completed portfolio results are cached for five minutes. Demo names go to the demo Worker's HTTP scenarios through the service binding.
- **Alternatives considered:** `GET` with a body preview (more load and more untrusted content, not approved); a `GET` fallback when `HEAD` is refused (not approved); following redirects automatically (each hop must be checked and counted); resolving and connecting to a pinned IP (not possible with Workers `fetch`); no address check (the allowlist already fixes the hosts, but the check is cheap defense in depth).
- **Consequences:** A site that answers `HEAD` differently from `GET` is reported as it answers `HEAD`. Each portfolio check costs up to 3 requests to the resolver per hop, within the per-turn budget of 24. The address check can't prevent DNS rebinding between the check and the request; the two-host allowlist is the main control.

## ADR-019: Findings by category, checked in code (2026-12-10)

- **Status:** Accepted (implements the prompt entry 15 requirement to distinguish evidence from hypotheses and never claim a root cause).
- **Context:** Until now every finding was one kind of thing, and the prompt told the model never to record a possible cause. Investigations need possible causes, but they must never read as facts, and one check from one place can't confirm a cause.
- **Decision:** Each finding has a category: `observation` (what the evidence shows, the default), `hypothesis` (a possible cause the evidence supports) or `ruled_out` (a cause the evidence excludes). `recordFinding` enforces in code: every category needs evidence (a quote of the user or existing evidence IDs, as before); a hypothesis is at most medium confidence; an observation that states a cause ("root cause", "caused by", "due to", "because of") is refused and the model is told to record a hypothesis; no hypothesis or ruled-out finding may call a cause confirmed or proven. The timeline and the Evidence panel label hypotheses "Possible cause (hypothesis)" with a different colour from observations. Findings stored before this read as observations.
- **Alternatives considered:** a prompt instruction only (the evaluation showed prompts alone don't hold); a separate hypotheses table (more code for the same rules); letting the model set "confirmed" root causes after several checks (the app can't verify that).
- **Consequences:** The word checks are simple patterns: they can refuse an innocent observation that says "due to", and a cause written in other words can still pass as an observation. The refusal message tells the model how to record it instead. The system prompt changed after the Llama 3.3 evaluation; the next evaluation run measures the effect.

## ADR-020: User-entered facts, user-set status and reports built by code (2026-12-10)

- **Status:** Accepted (Phase 4 plan decisions D1 to D8 as revised, approved in prompt entry 19). Implemented in Phase 4 commits 1 and 2.
- **Context:** A report must not invent customer impact, duration, root cause or resolution. The model can't verify those, and the Phase 2 evaluation showed that prompt rules alone don't stop it from stating them. The owner asked for the shortest path to an MVP and for no further Neuron use before the evaluation.
- **Decision:** Five facts (customer impact, affected services, confirmed root cause, mitigation, resolution details) are entered only by the user, in a form; the model has no tool that writes them. The user can set the status and severity directly from the same panel; the model can still only propose resolving. A report is built by code from the stored record, facts, timeline, findings and evidence: every value says where it came from (entered by the team, the incident record, or not known), and a fact that was not entered is reported as unknown or not confirmed. Possible causes stay labelled as not confirmed. The report is stored as JSON (schema `opspilot.incident-report` version 1) in the incident's own SQLite, newest 5 versions, at most 24,000 characters, at most one generation every 10 seconds, deleted with the incident. Export (Markdown and JSON) happens in the browser from the stored report; all incident text is escaped in Markdown.
- **Alternatives considered:** a model-written report (deferred to commit 3, which will add a short narrative on top of the code-built facts after the Phase 3 evaluation passes); letting the model fill facts from the chat (it could state an unverified root cause); server-side file generation (more code and a second route; the browser already holds the report); tables in Markdown (a `|` in user text could break them).
- **Consequences:** A report generated before the team enters facts is mostly "unknown". That is intended. Reports cost no Neurons and work when the AI budget is exhausted. Runbook editing is deferred until after submission; regeneration is enough for the MVP.

## ADR-021: Monthly AI budget, kill switch and no automatic retries (2026-12-10)

- **Status:** Accepted (prompt entry 20, after the move to Workers Paid).
- **Context:** On Workers Paid, Workers AI is billed past the 10,000 free Neurons a day. Cloudflare's spending limits with automatic blocking cover Workers and Durable Objects, but not Workers AI. AI Gateway's spend controls (Policies, replacing spend limits) are estimates, allow requests when spend can't be read, take up to 15 minutes to apply, and don't say whether Workers AI bindings are covered. The owner asked for a conservative monthly AI budget that can't be bypassed, and an emergency kill switch.
- **Decision:**
  - **Monthly budget.** The global `UsageLedger` keeps a running Neuron total per UTC month next to the daily budget. The cap is 90,000 Neurons, which is $0.99 at $0.011 per 1,000 even if none of it were free. The reservation is checked and written in the same synchronous step as the daily one, before any model call. Settling replaces the reservation with the measured usage, so overruns raise the total. If a ledger can't be reached, no model call is made. Budgets are global, not per session, so new sessions, deleted cookies and concurrent requests can't get around them.
  - **Kill switch.** The `OPSPILOT_MODE` Worker variable takes `NORMAL`, `AI_PAUSED` or `MAINTENANCE`. Any other value, or a missing one, means `MAINTENANCE`. The Worker answers every API and agent request with a short 503 in maintenance. The agent checks the mode again on every chat message, user action and new connection, so an open WebSocket can't keep working. In `AI_PAUSED`, chat replies with a fixed message and makes no model call, so no diagnostics run either. Incidents, facts, status and reports keep working. Only someone with access to the Cloudflare account can change the variable, from the dashboard or with Wrangler. A change deploys a new version of the settings without a code build. There is no admin endpoint.
  - **No retries.** `maxRetries: 0` on every model call, so failures and shutdowns never multiply calls.
  - **AI Gateway** is not added now. It would be a second, softer layer with its own failure mode (it allows requests when it can't read spend). The app-level ledger is the enforced control, and the owner's account budget alerts are the backstop.
- **Alternatives considered:** an admin HTTP endpoint with a bearer secret (new attack surface and a secret to manage); storing the mode in a Durable Object (needs an endpoint or a script to change it); AI Gateway Policies as the only AI cap (fails open, estimate-based, coverage of bindings undocumented); per-session monthly budgets (bypassed with a new cookie; the global cap is what bounds spend).
- **Consequences:** A busy month stops the assistant until the next UTC month, while the rest of the app keeps working. Development and evaluation share the account's Workers AI usage but not the app's ledger, so the eval harness has its own authorized allowance (prompt entry 20). The dashboard is the authoritative bill. A mode change applies once the new version reaches the edge (usually seconds) and Durable Objects restart on it.

## ADR-022: AI-drafted report narratives and runbooks, checked by code (2026-12-10)

- **Status:** Accepted (Phase 4 plan, decisions D1 to D3, D5, D6 B and D8, approved in prompt entry 19; implemented after the Phase 3 evaluation passed).
- **Context:** The brief asks for incident reports with a summary and recommendations (12.10) and reusable runbooks clearly labelled as AI-assisted drafts (12.11). It forbids invented impact, duration, root cause or resolution, and the incident data includes untrusted network text.
- **Decision:**
  - **Code first (D1).** Code builds every document completely from the stored incident, at no model cost. One model call per document then drafts only the narrative: for a report, a summary, outstanding questions, preventive recommendations and follow-up work; for a runbook, purpose, prerequisites, access, steps, decision points, escalation, mitigation, verification and prevention. Facts, timeline, evidence, findings, symptoms, references and limitations stay code-written.
  - **Started by the user (D2).** Generate report and Generate runbook buttons call `@callable` methods. The chat model has no tool for them.
  - **Structured output (D3).** The draft comes back as one forced tool call (`toolChoice` names the draft tool) whose input schema is the draft, validated with Zod. The tool has no `execute`, so nothing runs; text is never parsed into a draft.
  - **Document guard.** Every drafted line is checked before it is stored: evidence ids must exist in the incident; a cause stated as fact is refused unless the team entered a confirmed root cause; code spans must be a safe command or a single token; six or more words copied from a diagnostic result are refused; length and count limits. A failing line is dropped, never repaired, and listed with its reason in the document's notes.
  - **Commands (D5).** Runbook commands are limited to `dig`, `nslookup`, `curl -I` (HEAD, with no data, headers, credentials or output files), `openssl s_client`, `traceroute` and `mtr`, with no shell operators. A drafted step whose command fails is dropped whole. The app never runs any command.
  - **Limits (D8).** 3 AI drafts per session per UTC day (counted in the session's directory before the call), output caps of 900 tokens for a report and 1,200 for a runbook, about 12,000 characters of incident data in. Every call passes the same budget gate as chat (turn, session, daily and monthly budgets). 5 versions per kind per incident, one generation per 10 seconds per kind.
  - **Fail to code only.** When AI is paused (ADR-021), the session's drafts are used up, a budget refuses, or the model returns no valid draft, the document is still stored, built by code only, with a note saying why.
  - **Labels.** Every runbook carries the label "AI-assisted draft, checked by code. Requires engineering review before use." AI-drafted report sections are marked "(AI-assisted draft)", and each document says how it was written.
  - **Regenerate only (D6 B).** Editing and a review mark come after submission.
- **Alternatives considered:** the model writing the whole document (could invent facts); a model tool for generation (the model could start a costly call nobody asked for); Workers AI JSON mode (forced tool calls already passed the evaluation for Llama 3.3); a command denylist (misses new forms); repairing failing lines (would put words in the model's mouth).
- **Consequences:** Documents are useful at zero cost and never contain an unconfirmed cause, an unknown evidence id or a command outside the list. The word-pattern checks can miss a cause written in other words, and a removed line can leave a section shorter or empty. The `knowledge` evaluation set measures how often the model follows the rules on its own.
- **Update (2026-12-10, live check):** A live runbook draft named `example.com` throughout, because the runbook prompt asked for placeholder hosts. The guard now also drops any drafted line or command that names a hostname outside the incident (its target and the hosts it checked, with their subdomains and parent zones), and the prompt asks the model to name only the incident's own target. The mock model drafts with the incident's target. The `knowledge` evaluation counts such a removal as a rule failure.

## ADR-023: Mock mode, a client-side simulated demo, and tighter public limits (2026-12-10)

- **Status:** Accepted (prompt entries 21 and 22).
- **Context:** Reviewers must be able to run the project from a clean checkout without a Cloudflare account, and with their own account if they want live AI, never the owner's (entry 21). The owner also wants a controlled public app at the Custom Domain for recruiters without an account, with tighter per-session limits, protection against repeated anonymous sessions, and a labelled simulated demo when live AI is unavailable (entry 22).
- **Decision:**
  - **Mock mode.** `npm run dev:mock` runs Vite in mode `mock`, which loads `wrangler.mock.jsonc`: the same configuration as `wrangler.jsonc` without the `ai` binding and with `OPSPILOT_MODEL` set to `mock`. The agent then uses `src/mock-model.ts`, a fixed-rule model that calls the real tools against the synthetic demo zone, records a finding for a failing check, and drafts canned reports and runbooks. Every reply and draft says it is simulated, the sidebar shows a mock-mode banner, and usage is zero. Everything else (sessions, budgets, guards, Durable Objects, diagnostics against the demo Worker) is the real code. A test keeps the two configurations identical apart from those two keys. `npm run setup` creates `.dev.vars` with a random session secret and never prints it. Mock mode is for local use only; the mock configuration is never deployed.
  - **Live mode for reviewers.** `npx wrangler login` with the reviewer's own account, then `npm run dev`. The repository names no account, zone or token.
  - **Client-side simulated demo.** `/demo` replays one recorded mock-mode run (`src/simulated-demo-data.ts`: the stored messages, report and runbook captured from the app, ids removed). It is served from static assets, which the Worker never handles, so it keeps working in `MAINTENANCE`, when AI is paused, or when budgets are spent. It makes no network requests and is labelled as a recording of mock mode. The app links to it from the maintenance and error screens and when AI is paused or a budget is spent.
  - **Tighter public limits.** 1,000 Neurons and 10 messages per session per day (from 2,000 and 20). Unchanged: 7,000 Neurons a day for the app, 1,000 per reply, 4 steps, 90,000 Neurons a month.
  - **Global daily incident cap.** At most 300 new incidents a day across all sessions, counted in the global `UsageLedger` before the incident is created. Sessions themselves cost no storage until they create an incident, so this bounds what repeated anonymous sessions can create.
  - **Unlisted production app (prompt entry 23).** The production hostname is not written anywhere in the repository; it is shared only with the recruiting team. Pages carry a `noindex` meta tag, static assets and API responses send `X-Robots-Tag: noindex, nofollow`, and there is no sitemap. Unlisted is not a security control: every limit above applies as if the URL were public.
  - **Edge protection (proposed at first; not adopted, see ADR-024).** A WAF rate-limiting rule and Bot Fight Mode were proposed for the zone. The owner declined both, because on the Free plan neither can be limited to the app hostname.
- **Alternatives considered:** Cloudflare Turnstile on session creation (adds friction for recruiters and a second secret; the global budgets already bound spend, so it is kept as a later option); a mock Workers AI binding inside the Worker (would need the `ai` binding and an account); a hand-written demo script (could drift from what the app does); a server-rendered fallback page (would need the Worker, which maintenance stops); per-IP limits in the app (IP addresses are shared and spoofable behind proxies, and add personal data).
- **Consequences:** Anyone can run the full app without an account at no cost. Mock replies show the tool flow, not the model's reasoning. The recorded demo must be recaptured if mock output changes. The public app's AI is shared by everyone under the global budgets, so a busy day ends live AI for all users until 00:00 UTC; the simulated demo is what they see then.

## ADR-024: No WAF rate-limiting rule; app-level limits only (2026-12-10)

- **Status:** Accepted (prompt entry 26).
- **Context:** The owner approved one free WAF rate-limiting rule scoped only to the app hostname (prompt entry 25). On the Free plan a rate-limiting rule can match only on the URI path and verified bots, count only by IP, over 10 seconds, with a 10-second block ([Cloudflare docs](https://developers.cloudflare.com/waf/rate-limiting-rules/)). A rule on `/api/` and `/agents/` would also apply to the owner's portfolio hostnames in the same zone. Bot Fight Mode is zone-wide too.
- **Decision:** No WAF rule and no Bot Fight Mode. Abuse is handled by the app's own limits, checked before expensive work: the kill switch first, then the signed cookie (HMAC, no storage), the origin check, method and body-size checks, the agent name check, and only then Durable Object calls. A session at its 20-incident limit is now refused before the app-wide daily incident counter is touched, so one session cannot use up that counter with refused requests.
- **Workers Rate Limiting binding:** evaluated and not added. Its limits are per Cloudflare location and approximate, Cloudflare advises against keying by IP, and the Workers pricing page does not say whether it is billed. The Durable Object counters already give exact limits where money is involved.
- **Consequences:** Spend stays bounded by the app's budgets (7,000 Neurons a day, 90,000 a month) and by the Workers and Durable Objects spending limits (owner-set values, not published). A request flood from many IPs could still use up the free request allowances and then the spending limits, which would block the app until the next cycle: an availability risk, not a cost risk. The kill switch and the simulated demo remain the response. Revisit if the zone moves to a plan with hostname fields in rate-limiting rules.
