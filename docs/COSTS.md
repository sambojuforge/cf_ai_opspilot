# Costs and FinOps

**Target: $0 a month in additional infrastructure cost.** OpsPilot AI is built, tested, deployed and initially operated on Cloudflare's Workers Free plan. No paid plan or billable add-on is enabled without the owner's explicit approval. If one ever becomes necessary, the request must state the technical reason, the expected monthly cost, the alternatives and the overage risk first.

Prices and limits below were checked on **2026-12-09** against the linked official pages. Re-check before relying on them.

## Workers Paid plan (from 2026-12-10)

The owner moved the account to Workers Paid on 2026-12-10 (prompt entry 20), so development no longer waits for the daily free Neurons. This supersedes the $0 Free-plan target of ADR-011. The sections below about the Free plan are kept for history and still describe the app's own daily budgets, which have not changed.

| Item                                                                                   | Target per month | Control                                                                                                                                                                                            |
| -------------------------------------------------------------------------------------- | ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Workers Paid subscription                                                              | $5               | Fixed                                                                                                                                                                                              |
| Workers usage (10M requests and 30M CPU ms included; $0.30 per extra million requests) | $1               | Dashboard spending limit $1 with automatic blocking; emails at $0.50 and $0.80                                                                                                                     |
| Durable Objects usage (1M requests, 400,000 GB-s and 5 GB-month of SQLite included)    | $1               | Dashboard spending limit $1 with automatic blocking; emails at $0.50 and $0.80                                                                                                                     |
| Workers AI ($0.011 per 1,000 Neurons after 10,000 a day)                               | $1               | The app's monthly budget of 90,000 Neurons (about $0.99 even if none were free), plus the daily 7,000, per-session 2,000 and per-reply 1,000 budgets. Not covered by the dashboard spending limits |
| Contingency                                                                            | $2               | Account budget alerts at $1, $3 and $5 (notification only)                                                                                                                                         |

**Report and runbook drafts (Phase 4, ADR-022).** One model call per document, started only by the user: about 4,000 input tokens and at most 900 (report) or 1,200 (runbook) output tokens, so about 290 to 410 Neurons each, at most about 1,200 Neurons for a session's 3 daily drafts. They pass the same gate and budgets as chat. Documents built by code (after the 3 drafts, or with AI paused) cost no Neurons. Measured in the `knowledge` evaluation: 44 to 85 Neurons per draft.

These are targets, not guaranteed caps. Cloudflare's own documentation says spending limits are not instantaneous and don't guarantee a maximum invoice. AI Gateway's spend controls are estimates that allow requests when spend can't be read (ADR-021). Development and evaluation use the same Workers AI account but not the app's budget. Evaluations have their own allowance of at most 50,000 extra Neurons (about $0.55), tracked in [MODEL-EVALUATION.md](MODEL-EVALUATION.md#paid-allowance-used).

Prices checked 2026-12-10: [Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/), [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [spending limits](https://developers.cloudflare.com/billing/manage/spend-management/), [AI Gateway policies](https://developers.cloudflare.com/ai-gateway/features/policies/).

## Free-plan allowances that matter

| Service                               | Free allowance                                                                                | What happens at the limit                                   | Source                                                                                                                      |
| ------------------------------------- | --------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Workers requests                      | 100,000 a day                                                                                 | Requests fail until 00:00 UTC                               | [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)                                                |
| Workers CPU                           | 10 ms per HTTP request                                                                        | Request is terminated                                       | [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)                                                |
| Static asset requests                 | Free and unlimited                                                                            | n/a                                                         | [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)                                              |
| Workers AI                            | 10,000 Neurons a day, all plans                                                               | Inference fails until 00:00 UTC; overage needs Workers Paid | [Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/)                                        |
| Workers AI rate                       | 300 text-generation requests a minute                                                         | Requests are rejected                                       | [Workers AI limits](https://developers.cloudflare.com/workers-ai/platform/limits/)                                          |
| Durable Objects (SQLite only on Free) | 100,000 requests, 13,000 GB-s duration, 5M rows read, 100,000 rows written a day; 5 GB stored | Operations of that type fail                                | [DO pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)                                           |
| Durable Object CPU                    | 30 s per request or WebSocket message (both plans)                                            | Object may be evicted                                       | [DO limits](https://developers.cloudflare.com/durable-objects/platform/limits/)                                             |
| Subrequests                           | 50 external and 1,000 to Cloudflare services per invocation; each redirect hop counts         | Further requests fail                                       | [Changelog 2026-02-11](https://developers.cloudflare.com/changelog/post/2026-02-11-subrequests-limit/) (checked 2026-12-09) |
| Durable Object classes                | 100 on Free                                                                                   | Deploy rejected                                             | [DO limits](https://developers.cloudflare.com/durable-objects/platform/limits/)                                             |

**Design consequence:**

- The entry Worker does only cheap work: routing, cookie checks and budget lookups. Each of its requests must stay within 10 ms of CPU.
- Model calls, streaming and validation run inside Durable Objects, which allow 30 seconds of CPU per message on the Free plan.
- Waiting on the model or on a fetch is I/O and does not count as CPU time.

## Workers AI cost per chat turn (estimates)

Neuron rates from the pricing page (Neurons per million tokens, input / output):

| Model                                      | Input  | Output  |
| ------------------------------------------ | ------ | ------- |
| `@cf/meta/llama-3.3-70b-instruct-fp8-fast` | 26,668 | 204,805 |
| `@cf/meta/llama-4-scout-17b-16e-instruct`  | 24,545 | 77,273  |
| `@cf/qwen/qwen3-30b-a3b-fp8`               | 4,625  | 30,475  |

Assumption: one turn = 2 model calls × (6,000 input + 500 output tokens). These are estimates until measured in Phase 2.

| Model         | Neurons per turn | Turns per day within 10,000 Neurons |
| ------------- | ---------------- | ----------------------------------- |
| Llama 3.3 70B | ~525             | ~19                                 |
| Llama 4 Scout | ~372             | ~26                                 |
| Qwen3 30B A3B | ~86              | ~115                                |

**Measured 2026-12-10:** the first evaluation run (10 single-turn cases, Llama 3.3) used 824 Neurons by the gate's estimate and 830.47 by the dashboard. That is about 83 Neurons per turn, far below the ~525 assumed above, because evaluation turns are short. The app prices each model with its own rates, kept in `src/models.ts` (see `docs/MODEL-EVALUATION.md`).

Halving the context to 3,000 input tokens per call roughly halves the input share. The Phase 2 model evaluation (ADR-003) weighs quality, tool-calling reliability and these costs together. The assignment prefers Llama 3.3, so any switch is documented.

## Scenarios

| Scenario                               | Expected cost | Notes                                                                                                                                    |
| -------------------------------------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Development                            | $0            | Automated tests mock the model (no inference). Manual testing uses the same 10,000 Neurons a day as everything else on the account.      |
| Demonstration (reviewers, low traffic) | $0            | Bounded by the daily global budget below. When the budget is reached, users see a clear "daily demo limit reached" message.              |
| Public usage beyond free allowances    | Not enabled   | Would need Workers Paid ($5 a month minimum, with Workers AI overage at $0.011 per 1,000 Neurons). Requires a separate approval request. |

On the Free plan, exceeding an allowance makes requests fail rather than generate charges. The risks are availability (the demo stops for the day) and the 10 ms Worker CPU limit, not a surprise bill.

## Controls _(planned; each is implemented and tested in the phase shown)_

| Control                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Where enforced                                                                   | Phase                     |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ------------------------- |
| **Implemented 2026-12-09:** global daily Neuron budget of 7,000 (of the 10,000 free), leaving headroom for development. Every model call reserves its worst case first and settles to the reported usage after (see "How the budgets work")                                                                                                                                                                                                                                                                                                                             | `UsageLedger` Durable Object, through the model-call gate (`src/budget-gate.ts`) | 2 (done)                  |
| **Implemented 2026-12-09:** per-session daily budget of 2,000 Neurons and 20 chat messages (lowered on 2026-12-10 to 1,000 Neurons and 10 messages for the public demo, prompt entry 22), at most one message every 3 seconds, and 1,000 Neurons per chat turn. Keyed by the session ID, so cookie renewal never resets them                                                                                                                                                                                                                                            | `SessionDirectory` Durable Object and the model-call gate                        | 2 (done)                  |
| **Implemented 2026-12-09:** output cap of 512 tokens on every call, a 4,000-character cap per message, the last 12 messages as context, and text only (files are never sent). **Input-token cap** of 6,000 estimated tokens per model call, covering the system prompt, tool definitions, history, the user's message and tool results; oldest history is dropped first, and the call is refused if it still does not fit. The incident record sent with each turn is capped at 4,000 characters, so the model needs no tool call to read it. Values in `src/limits.ts` | Agent (`src/model-request.ts`, `src/budget-gate.ts`, `src/incidents.ts`)         | 1 and 2 (done)            |
| Maximum model steps per turn (4, **implemented 2026-12-09**, down from the starter's 20) and tool calls per incident (30, **implemented 2026-12-09**)                                                                                                                                                                                                                                                                                                                                                                                                                   | Agent                                                                            | 1 and 2 (done)            |
| Rate limiting: per session **implemented 2026-12-09** (Durable Object counters, see above). Per IP follows in Phase 5; the Workers Rate Limiting binding is an optional edge layer, used only if its availability on the Free plan is confirmed                                                                                                                                                                                                                                                                                                                         | Worker and Durable Objects                                                       | 2 (session, done), 5 (IP) |
| **Implemented 2026-12-09:** graceful degradation. When a limit is reached the model is not called; the agent replies with a plain explanation and when the limit resets (00:00 UTC), and incidents stay readable                                                                                                                                                                                                                                                                                                                                                        | Agent (`src/budget-gate.ts`, `src/replies.ts`)                                   | 2 (done)                  |
| WebSocket hibernation: the Agents SDK default transport hibernates idle connections, and idle hibernation-eligible objects are not billed for duration ([Agents WebSockets](https://developers.cloudflare.com/agents/runtime/capabilities/websockets/), [DO pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)). The non-hibernating transport is not used.                                                                                                                                                                                  | Client and Agent                                                                 | 2                         |
| No polling, cron triggers, scheduled AI calls or background loops. The starter's scheduling feature was **removed 2026-12-09**.                                                                                                                                                                                                                                                                                                                                                                                                                                         | Code review and CI                                                               | 1 (done)                  |
| No bypass endpoints: budgets are enforced server-side in Durable Objects; `workers_dev: false` and `preview_urls: false` before deploy                                                                                                                                                                                                                                                                                                                                                                                                                                  | Config                                                                           | 6                         |
| Mocked model in tests: **in place 2026-12-09** (`test/`, Vitest with the AI SDK mock model; the test config never loads the Cloudflare plugin, so tests make no inference calls). Extended in every phase.                                                                                                                                                                                                                                                                                                                                                              | Tests (CI)                                                                       | 1 (done)                  |
| **Implemented 2026-12-09 (DNS):** diagnostic limits of 24 external requests and 3 lookups per turn, 40 per session and 1,000 for the app per UTC day, one at a time, no retries; portfolio results cached for 5 minutes. Details in `docs/DIAGNOSTICS.md` (replaces the earlier plan of a 60 s cache per target)                                                                                                                                                                                                                                                        | Agent                                                                            | 3                         |

## How the budgets work

Implemented 2026-12-09 (ADR-014). Every model call, including each tool-call step of a turn, passes one gate in `src/budget-gate.ts`. The model is wrapped with it, so no code path can call the model without the checks.

1. **Admission.** Before any model work, the session's `SessionDirectory` counts the message: at most one every 3 seconds and 20 a UTC day.
2. **Input cap.** The gate estimates the call's input size from its serialized prompt and tool definitions at 3 characters per token, which over-estimates English text on purpose. If the estimate is above 6,000 tokens, it drops the oldest conversation turns, always keeping the system prompt and the latest user message with any tool calls after it. If it still does not fit, the model is not called.
3. **Reservation.** The worst case is the estimated input plus the 512-token output cap, converted with the published rates above (about 265 Neurons for a full-size call). It is reserved from the turn allowance (1,000), then from the session's daily budget (1,000), then from the global daily budget (7,000). If the global budget refuses, the session reservation is released. If any budget refuses, the model is not called and the user gets a plain explanation.
4. **Reconciliation.** When the call's stream ends, both reservations are settled to the Neurons computed from the token counts the model reported, which releases the unused part. Settling is idempotent.

**Concurrency.** Each budget lives in one Durable Object, which handles one request at a time, and the check and the write happen in one synchronous step with no `await` between them. Two concurrent calls therefore cannot both take the last of a budget. A unit test runs 20 concurrent reservations against a budget that allows 3.

**Failure modes are conservative.** A reservation that is never settled (the user stops a reply mid-stream, the object is evicted, or the model reports no usage) stays charged at its worst case until the day resets. Errors can make a budget stricter, never looser.

**Limitations.**

- The ledger counts estimated Neurons from published per-token rates. Cloudflare's own count, shown in the dashboard, is authoritative and can differ slightly.
- The ledger only sees calls made through the app. Other use of the same account's allowance (for example the one-off model evaluation) is not counted, which is why the global budget stops at 7,000 rather than 10,000. The evaluation checks the dashboard before it runs.
- Clearing cookies starts a new session with a fresh session budget. The global budget still bounds the total, and per-IP limits follow in Phase 5.
- Budgets reset at 00:00 UTC, the same time as the Workers AI daily allowance.

## Monitoring usage

- **Workers AI Neurons:** Cloudflare dashboard → AI → Workers AI, usage view. Check after each development session and daily during demos. Local development counts against the same allowance.
- **Workers and Durable Objects:** Workers & Pages → the Worker → Metrics; Durable Objects usage under the same Worker.
- **Application view (implemented 2026-12-09):** the agent logs one structured `model_call` event per model call with the model, estimated and reported tokens, and reserved and measured Neurons. It never logs prompt or reply text. The sidebar shows the session's remaining messages and AI budget and the demo's remaining AI budget, read from `GET /api/usage` (counts only, the caller's own session).
