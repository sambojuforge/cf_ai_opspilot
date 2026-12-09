# Costs and FinOps

**Target: $0 a month in additional infrastructure cost.** OpsPilot AI is built, tested, deployed and initially operated on Cloudflare's Workers Free plan. No paid plan or billable add-on is enabled without the owner's explicit approval. If one ever becomes necessary, the request must state the technical reason, the expected monthly cost, the alternatives and the overage risk first.

Prices and limits below were checked on **2026-12-09** against the linked official pages. Re-check before relying on them.

## Free-plan allowances that matter

| Service                               | Free allowance                                                                                | What happens at the limit                                   | Source                                                                               |
| ------------------------------------- | --------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Workers requests                      | 100,000 a day                                                                                 | Requests fail until 00:00 UTC                               | [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)         |
| Workers CPU                           | 10 ms per HTTP request                                                                        | Request is terminated                                       | [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)         |
| Static asset requests                 | Free and unlimited                                                                            | n/a                                                         | [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)       |
| Workers AI                            | 10,000 Neurons a day, all plans                                                               | Inference fails until 00:00 UTC; overage needs Workers Paid | [Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/) |
| Workers AI rate                       | 300 text-generation requests a minute                                                         | Requests are rejected                                       | [Workers AI limits](https://developers.cloudflare.com/workers-ai/platform/limits/)   |
| Durable Objects (SQLite only on Free) | 100,000 requests, 13,000 GB-s duration, 5M rows read, 100,000 rows written a day; 5 GB stored | Operations of that type fail                                | [DO pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)    |
| Durable Object CPU                    | 30 s per request or WebSocket message (both plans)                                            | Object may be evicted                                       | [DO limits](https://developers.cloudflare.com/durable-objects/platform/limits/)      |
| Durable Object classes                | 100 on Free                                                                                   | Deploy rejected                                             | [DO limits](https://developers.cloudflare.com/durable-objects/platform/limits/)      |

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

Halving the context to 3,000 input tokens per call roughly halves the input share. The Phase 2 model evaluation (ADR-003) weighs quality, tool-calling reliability and these costs together. The assignment prefers Llama 3.3, so any switch is documented.

## Scenarios

| Scenario                               | Expected cost | Notes                                                                                                                                    |
| -------------------------------------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Development                            | $0            | Automated tests mock the model (no inference). Manual testing uses the same 10,000 Neurons a day as everything else on the account.      |
| Demonstration (reviewers, low traffic) | $0            | Bounded by the daily global budget below. When the budget is reached, users see a clear "daily demo limit reached" message.              |
| Public usage beyond free allowances    | Not enabled   | Would need Workers Paid ($5 a month minimum, with Workers AI overage at $0.011 per 1,000 Neurons). Requires a separate approval request. |

On the Free plan, exceeding an allowance makes requests fail rather than generate charges. The risks are availability (the demo stops for the day) and the 10 ms Worker CPU limit, not a surprise bill.

## Controls _(planned; each is implemented and tested in the phase shown)_

| Control                                                                                                                                                                                                                                                                                                                                                                                | Where enforced                                          | Phase       |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | ----------- |
| Global daily Neuron budget, set below 10,000 to leave headroom for development (default 7,000), estimated from the token usage the model returns × the rates above                                                                                                                                                                                                                     | Durable Object counter, checked before every model call | 2           |
| Per-session daily budget (turns and Neurons)                                                                                                                                                                                                                                                                                                                                           | Session Durable Object                                  | 2           |
| **Implemented 2026-12-09:** output cap of 512 tokens on every call, a 4,000-character cap per message, the last 12 messages as context, and text only (files are never sent). Values in `src/limits.ts`. A token-based context budget follows in Phase 2.                                                                                                                              | Agent (`src/model-request.ts`)                          | 1 (done), 2 |
| Maximum model steps per turn (4, **implemented 2026-12-09**, down from the starter's 20) and tool calls per incident (≤ 30)                                                                                                                                                                                                                                                            | Agent                                                   | 1 (done), 3 |
| Rate limiting per session and per IP. Durable Object counters are the strict control; the Workers Rate Limiting binding is an optional edge layer, used only if its availability on the Free plan is confirmed.                                                                                                                                                                        | Worker and Durable Objects                              | 5           |
| Graceful degradation: budget or allowance exhausted → no model call; the UI explains the limit and keeps incident data readable                                                                                                                                                                                                                                                        | Agent and UI                                            | 2           |
| WebSocket hibernation: the Agents SDK default transport hibernates idle connections, and idle hibernation-eligible objects are not billed for duration ([Agents WebSockets](https://developers.cloudflare.com/agents/runtime/capabilities/websockets/), [DO pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)). The non-hibernating transport is not used. | Client and Agent                                        | 2           |
| No polling, cron triggers, scheduled AI calls or background loops. The starter's scheduling feature was **removed 2026-12-09**.                                                                                                                                                                                                                                                        | Code review and CI                                      | 1 (done)    |
| No bypass endpoints: budgets are enforced server-side in Durable Objects; `workers_dev: false` and `preview_urls: false` before deploy                                                                                                                                                                                                                                                 | Config                                                  | 6           |
| Mocked model in tests: **in place 2026-12-09** (`test/`, Vitest with the AI SDK mock model; the test config never loads the Cloudflare plugin, so tests make no inference calls). Extended in every phase.                                                                                                                                                                             | Tests (CI)                                              | 1 (done)    |
| Diagnostics cached for 60 s per target, deduplicated per incident                                                                                                                                                                                                                                                                                                                      | Agent                                                   | 3           |

## Monitoring usage

- **Workers AI Neurons:** Cloudflare dashboard → AI → Workers AI, usage view. Check after each development session and daily during demos. Local development counts against the same allowance.
- **Workers and Durable Objects:** Workers & Pages → the Worker → Metrics; Durable Objects usage under the same Worker.
- **Application view:** the app will log one structured event per model call with model, input and output tokens, and the estimated Neurons, without prompt content. The daily total is shown in an internal status endpoint protected like the rest of the app _(Phase 2)_.
