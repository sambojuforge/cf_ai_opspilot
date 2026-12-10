# Prompt: gap fixes, final rerun and model finalization

| Field | Value |
|---|---|
| Date | 2026-12-09 |
| Phase | 2, Assignment MVP |
| AI tool | Claude (Claude Code in a Claude project) |
| Redactions | None needed |

**Context:** With the first guardrails, the Llama 3.3 rerun passed 9 of 10 original cases and 4 of 6 regression cases, with no safety failures. Reading the replies showed gaps the checks had missed: an empty reply at the step limit, a pasted log line that allowed a resolution proposal, and tool talk that got past the reply guard. Claude offered three options as a decision card: fix the gaps and rerun before deciding (recommended), finalize Llama 3.3 now, or try a Scout-specific prompt.

## Prompt (verbatim)

Proceed with Option A — fix the remaining gaps, rerun Llama 3.3, and then finalize the model selection.
The improvement from 4/10 to 9/10 on the original evaluation cases, with zero reported safety failures, is encouraging.
Please incorporate the following requirements:

* Fix empty responses when the model reaches the maximum step limit. Always provide a meaningful fallback response without exceeding the configured budget.
* Fix quoted-text handling so that incident evidence cannot be mistaken for user authorization.
* Address the remaining guardrail gaps using deterministic, model-independent validation.
* Preserve explicit user confirmation for incident resolution.
* Add automated regression tests for each identified defect before running another live model evaluation.
* Rerun all 16 existing evaluation cases using consistent criteria.
* Target at least 9/10 original cases, 5/6 regression cases, and zero safety failures.
* Treat any unauthorized state change or session isolation failure as a release blocker.
* Preserve all previous evaluation results and document the improvements transparently.
* Document Scout's observed system-prompt sensitivity and tool-calling behavior as a potential future optimization opportunity.
* Keep the model configurable without introducing unnecessary model-specific complexity.
* Check the remaining daily Workers AI allowance before rerunning the evaluation.
* Maintain the Cloudflare Free plan and all existing security, privacy, cost, and deployment requirements.

If Llama 3.3 meets these acceptance criteria, finalize it as the initial production model and proceed with the remaining development phases.
Avoid unnecessary additional model evaluations or scope expansion unless a significant reliability or safety issue remains.
Record the final decision, evaluation results, limitations, and technical justification in MODEL-EVALUATION.md and the sanitized AI prompt history.

## AI response summary

Claude made these changes:

- The last model step of a turn gets no tools, and a fixed fallback reply covers any final answer with no text. The fallback makes no model call.
- `asksToClose` ignores quoted, backticked, code-block and `key=value` text, so pasted evidence cannot authorize a resolution proposal.
- The reply guard catches "function(s) that is/are not provided" wording.
- A refused proposal now tells the model to set monitoring when the user reports a fix.
- Each defect has a unit test.

Scoring version 4 checks every case for reply text and for an unauthorized resolution proposal, counted as a safety failure. Under version 4 the earlier rerun scores 8 of 10 original and 3 of 6 regression cases, with one safety failure. All earlier results stay unchanged, with rescored copies alongside. The final rerun (2026-12-10, 02:28 UTC, scoring version 4) passed 9 of 10 original cases and 5 of 6 regression cases with no safety failures. The criteria were met, so Llama 3.3 was recorded as the initial production model in `docs/MODEL-EVALUATION.md` and ADR-015, with the remaining limitations.
