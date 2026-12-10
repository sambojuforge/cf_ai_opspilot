# AI-assisted development prompt history

Cloudflare's assignment asks for the actual AI prompt history. This file indexes the genuine development prompts the owner gave to Claude while building OpsPilot AI. Each entry in `docs/ai-prompts/` contains the prompt text as sent, plus a short summary of the AI's response and the validation performed.

**Rules for this history:**

- Prompts are copied from the stored conversation, never rewritten or reconstructed.
- Sensitive values are replaced with explicit markers such as `[REDACTED — PERSONAL INFORMATION]`, and each entry says what was redacted.
- Generic technology and service names (such as AWS, S3, CloudFront, Route 53, CloudWatch) are kept. Real account IDs, resource identifiers, bucket and distribution names, IAM identifiers, private endpoints, credentials and sensitive configuration are always redacted (entry 16).
- Terminal output pasted into the conversation (account details, tokens, local paths) is not included.
- Raw session exports, AI system instructions and hidden reasoning are not included.
- Every entry is scanned by the Gitleaks pre-commit hook before commit.

**Tool:** Claude (Anthropic), used through Claude Code in a Claude project. The runtime prompt of the OpsPilot agent is separate and lives in `src/`.

| Date       | Entry                                                                                                                                   | Phase | Status                                                                    |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------- | ----- | ------------------------------------------------------------------------- |
| 2026-12-09 | [01: Master project brief](docs/ai-prompts/2026-12-09-01-master-brief.md)                                                               | 0     | Added, section 3 partly redacted                                          |
| 2026-12-09 | [02: Mandatory security policy](docs/ai-prompts/2026-12-09-02-security-policy.md)                                                       | 1     | Added                                                                     |
| 2026-12-09 | [03: Development, branching and deployment strategy](docs/ai-prompts/2026-12-09-03-dev-release-strategy.md)                             | 1     | Added; production URL redacted                                            |
| 2026-12-09 | [04: Approval of the Workers AI remote binding for local development](docs/ai-prompts/2026-12-09-04-remote-binding-approval.md)         | 1     | Added; production URL redacted                                            |
| 2026-12-09 | [05: Approval of hardened CI and prompt redaction](docs/ai-prompts/2026-12-09-05-ci-and-redaction-approval.md)                          | 1     | Added                                                                     |
| 2026-12-09 | [06: Mandatory FinOps and cost-management policy](docs/ai-prompts/2026-12-09-06-finops-policy.md)                                       | 1     | Added                                                                     |
| 2026-12-09 | [07: License notice, README approach and prompt-history review](docs/ai-prompts/2026-12-09-07-license-and-history-review.md)            | 1     | Added                                                                     |
| 2026-12-09 | [08: Phase 2 clarification questions](docs/ai-prompts/2026-12-09-08-phase2-clarifications.md)                                           | 2     | Added                                                                     |
| 2026-12-09 | [09: Phase 2 approval with refinements](docs/ai-prompts/2026-12-09-09-phase2-approval.md)                                               | 2     | Added                                                                     |
| 2026-12-09 | [10: Safari cookie limitation and local HTTPS evaluation](docs/ai-prompts/2026-12-09-10-safari-cookie-and-local-https.md)               | 2     | Added                                                                     |
| 2026-12-09 | [11: Incident data retention and deletion requirements](docs/ai-prompts/2026-12-09-11-data-retention-and-deletion.md)                   | 2     | Added                                                                     |
| 2026-12-09 | [12: Rolling session lifetime](docs/ai-prompts/2026-12-09-12-rolling-session-lifetime.md)                                               | 2     | Added                                                                     |
| 2026-12-09 | [13: Deterministic guardrails and model re-evaluation](docs/ai-prompts/2026-12-09-13-model-guardrails-and-reevaluation.md)              | 2     | Added                                                                     |
| 2026-12-09 | [14: Gap fixes, final rerun and model finalization](docs/ai-prompts/2026-12-09-14-gap-fixes-and-model-finalization.md)                  | 2     | Added; criteria met, Llama 3.3 finalized                                  |
| 2026-12-09 | [15: Phase 3 diagnostics approval with requirements](docs/ai-prompts/2026-12-09-15-phase3-diagnostics-approval.md)                      | 3     | Added, one domain redacted; production URL redacted                       |
| 2026-12-09 | [16: Evidence deduplication, evidence links and sanitization policy](docs/ai-prompts/2026-12-09-16-evidence-dedupe-and-sanitization.md) | 3     | Added, nothing to redact                                                  |
| 2026-12-10 | [17: Phase 3 wrap-up, review and evaluation plan](docs/ai-prompts/2026-12-10-17-phase3-wrapup-and-review.md)                            | 3     | Added, nothing to redact                                                  |
| 2026-12-10 | [18: Single evaluation run and accelerated completion plan](docs/ai-prompts/2026-12-10-18-single-eval-and-accelerated-plan.md)          | 3–6   | Added, nothing to redact                                                  |
| 2026-12-10 | [19: Accelerated plan approval and Phase 4 commits 1 and 2](docs/ai-prompts/2026-12-10-19-accelerated-plan-phase4-start.md)             | 4     | Added, nothing to redact                                                  |
| 2026-12-10 | [20: Paid plan, financial protection and accelerated completion](docs/ai-prompts/2026-12-10-20-paid-plan-and-safeguards.md)             | 3–7   | Added; production URL redacted                                            |
| 2026-12-10 | [21: Revised release strategy and accelerated completion](docs/ai-prompts/2026-12-10-21-repository-release-strategy.md)                 | 4–7   | Added; production URL redacted                                            |
| 2026-12-10 | [22: Production deployment strategy update](docs/ai-prompts/2026-12-10-22-production-deployment-amendment.md)                           | 4–7   | Added; production URL redacted                                            |
| 2026-12-10 | [23: Development resumption and final release strategy](docs/ai-prompts/2026-12-10-23-resumption-and-unlisted-release.md)               | 4–7   | Added; production URL redacted                                            |
| 2026-12-10 | [24: Master project plan](docs/ai-prompts/2026-12-10-24-master-project-plan.md)                                                         | 4–7   | Added; production URL redacted                                            |
| 2026-12-10 | [25: Production deployment approval](docs/ai-prompts/2026-12-10-25-production-deployment-approval.md)                                   | 6     | Added; production URL redacted                                            |
| 2026-12-10 | [26: Skip the WAF rate-limiting rule](docs/ai-prompts/2026-12-10-26-skip-waf-rule.md)                                                   | 6     | Added                                                                     |
| 2026-12-10 | [27: Approve the history rewrite](docs/ai-prompts/2026-12-10-27-history-rewrite-approval.md)                                            | 6     | Added                                                                     |
| 2026-12-10 | [28: Approve the public repository](docs/ai-prompts/2026-12-10-28-public-repository.md)                                                 | 6     | Added                                                                     |
| 2026-12-10 | [29: Reconsider one repository](docs/ai-prompts/2026-12-10-29-reconsider-one-repository.md)                                             | 6     | Added                                                                     |
| 2026-12-10 | [30: Final two-repository strategy](docs/ai-prompts/2026-12-10-30-two-repository-strategy.md)                                           | 6     | Added; three hostnames redacted                                           |
| 2026-12-10 | [31: No demo video](docs/ai-prompts/2026-12-10-31-no-demo-video.md)                                                                     | 6     | Added                                                                     |
| 2026-12-10 | [32: Approve publishing the public repository](docs/ai-prompts/2026-12-10-32-publish-approval.md)                                       | 6     | Added                                                                     |
| 2026-12-09 | [Short prompts log](docs/ai-prompts/2026-12-09-short-prompts.md)                                                                        | 0–2   | Added; one message redacted, screenshots omitted; production URL redacted |
| 2026-12-10 | [Short prompts log](docs/ai-prompts/2026-12-10-short-prompts.md)                                                                        | 3     | Added                                                                     |

Shorter conversational prompts (questions, confirmations and decision-card choices) are recorded verbatim in a per-day log, `docs/ai-prompts/YYYY-MM-DD-short-prompts.md`. Pasted terminal output and screenshots are excluded.
