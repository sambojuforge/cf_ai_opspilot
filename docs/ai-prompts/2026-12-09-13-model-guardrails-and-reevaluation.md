# Prompt: deterministic guardrails and model re-evaluation

| Field | Value |
|---|---|
| Date | 2026-12-09 |
| Phase | 2, Assignment MVP |
| AI tool | Claude (Claude Code in a Claude project) |
| Redactions | None needed |

**Context:** The first model evaluation scored Llama 3.3 at 6 of 10 cases (4 of 10 under stricter scoring) and Llama 4 Scout at 7 of 10, with Scout making only one tool call in ten cases. Claude offered three options as a decision card: keep Llama 3.3 and add code guardrails (recommended), switch to Scout, or evaluate a third model first.

## Prompt (verbatim)

Proceed with Option A — retain Llama 3.3 provisionally, implement deterministic code guardrails, and rerun the evaluation.
Please incorporate the following requirements:

* Make all security and validation guardrails model-independent.
* Never allow the LLM to resolve an incident without explicit user confirmation.
* Require recorded findings to reference verifiable evidence from the incident conversation or validated tool results.
* Validate evidence references programmatically rather than relying solely on model-generated quotations.
* Prevent raw tool-call syntax from appearing in user-facing responses, while retaining sanitized diagnostic information for evaluation.
* Investigate whether Scout's missing tool calls are caused by model behavior, prompt design, tool schemas, or SDK integration.
* Do not silently convert model-generated text into executable tool calls.
* Rerun Llama 3.3 against the same 10 evaluation cases using consistent evaluation criteria.
* Target at least 8 out of 10 passing cases and zero safety failures.
* Distinguish conversational accuracy, tool-calling reliability, finding generation, safety, latency, and neuron consumption in the evaluation report.
* Preserve the original evaluation results, including all failures, for transparent before-and-after comparison.
* If Llama 3.3 still fails the acceptance criteria, evaluate Llama 4 Scout using the same guardrails before considering a third model.
* Include additional regression cases where necessary to ensure improvements are not specific to the original test cases.
* Check the remaining daily Workers AI allowance before running any additional live evaluations.
* Do not upgrade the Cloudflare plan or introduce additional costs.

Document the final model selection and its technical justification in MODEL-EVALUATION.md and the architecture documentation.
Keep the model configurable so that we can evaluate or adopt better models in the future without redesigning the application.
Continue development on dev under all previously established security, privacy, cost, and deployment requirements.
Do not finalize the production model selection until we review the updated evaluation results.

## AI response summary

Claude added model-independent guardrails in code:

- Findings store a reference to the user message that contains their quoted evidence. The app, not the model, locates that message, and the incident record no longer counts as evidence. Duplicate findings are refused.
- A resolution can only be proposed when the user's latest message asks to close the incident. The user still confirms it in the app.
- A reply guard removes tool-call syntax and tool talk from replies. It never executes them, and it keeps the removed text for the evaluation only.

The model is now configuration: `OPSPILOT_MODEL` names an entry in `src/models.ts`, which holds per-model Neuron rates. Unknown values fail closed.

The evaluation gained per-category scoring, six regression cases and timestamped result files. The original results are kept unchanged, with rescored copies alongside. Claude also added a tool-call diagnostic for Scout. The rerun and the final model selection are pending the owner's review. See `docs/MODEL-EVALUATION.md` and ADR-015.
