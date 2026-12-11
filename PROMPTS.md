# AI-assisted development prompt history

Cloudflare's assignment asks for the actual AI prompt history. This file indexes the development prompts the owner gave to Claude while building OpsPilot AI. Each entry in `docs/ai-prompts/` holds the prompt text as sent, plus context, a short summary of the outcome and the validation performed.

## Editorial transparency

This is a curated, sanitized record of the AI-assisted engineering process, not a complete transcript of every conversation.

- **Verbatim text.** Prompts are copied from the stored conversation. They are never rewritten, improved or reconstructed after the fact, and no prompt was invented.
- **Redactions.** Values that must not be public are replaced with explicit markers, and each entry's metadata lists what was redacted. Markers used: `[REDACTED — PRODUCTION URL]`, `[REDACTED — WORKERS.DEV SUBDOMAIN]`, `[REDACTED — PERSONAL DOMAIN]`, `[REDACTED — PRIVATE REPOSITORY]`, `[REDACTED — ACCOUNT BILLING SETTING]`, `[REDACTED — PERSONAL FINANCIAL TARGET]`, `[REDACTED — PERSONAL INFORMATION]` and `[REDACTED — LOCAL MACHINE DETAILS]`.
- **Editorial omissions.** A few sentences with no engineering content (the owner's AI subscription usage limits and job-application form details) are replaced with `[EDITORIAL OMISSION — ...]` markers. Entries with omissions are headed "Prompt (verbatim excerpt, with documented omissions)"; entries with redactions only are headed "Prompt (verbatim, with documented redactions)".
- **What stays public.** Application limits that the repository itself publishes (Neuron, message, step and per-turn limits, the local evaluation allowance) and historical evaluation criteria and results are kept as written. Generic technology and service names (such as AWS, S3, CloudFront, Route 53, CloudWatch) are kept; real account IDs, resource identifiers, private endpoints, credentials and sensitive configuration are always redacted (entry 16).
- **Editorial additions are labelled.** Context lines, outcome summaries, "Editorial notes" sections and "validation observations" are written by the editor, not the owner. Editorial notes added on 2026-12-11 cross-reference later decisions; they never change what an earlier prompt asked for.
- **Not included:** pasted terminal output and screenshots (summarized as validation observations where they carry a finding), raw session exports, AI system instructions and hidden reasoning, and private session links.
- **Earlier versions.** Redactions and omissions apply to the current files. Earlier commits of this repository still contain some of the values now replaced by markers (account billing settings, personal cost targets, AI subscription details and the private repository's name; no credentials or hostnames). Editing the current files does not remove them from the history, existing clones or cached copies ([PUBLIC-READINESS-REVIEW, F8](docs/reviews/PUBLIC-READINESS-REVIEW.md#update-2026-12-11-prompt-entry-33-residual-historical-disclosure-f8)).
- **Scanning.** Every entry is scanned by the Gitleaks pre-commit hook before commit.

**Tool:** Claude (Anthropic), used through Claude Code in a Claude project. The runtime prompt of the OpsPilot agent is separate and lives in `src/`.

## How the release decisions evolved

Later entries changed earlier ones. Each entry is kept as it was written; read them in order:

1. **Entry 20** moved development to the Workers Paid plan and set the financial safeguards: atomic budget reservation, a monthly AI budget, fail-closed enforcement and a kill switch.
2. **Entry 21** proposed a repository-first release with no public live AI (intermediate).
3. **Entry 22** amended it to add a controlled public production deployment with tighter limits.
4. **Entries 23 and 24** made that deployment unlisted (shared directly, not advertised, and not access-controlled) and consolidated all requirements in the master plan.
5. **Entry 25** authorized the production deployment, subject to verification.
6. **Entry 26** replaced the proposed WAF rate-limiting rule with application-level controls only.
7. **Entry 27** authorized a controlled Git history rewrite; GitHub's pull-request references were found to keep old commits.
8. **Entry 28** approved an independent public repository; **entry 29** reconsidered one repository versus two.
9. **Entry 30** set the final architecture: a private development repository and the sanitized public `cf_ai_opspilot`.
10. **Entry 31** removed the demonstration video from scope; **entry 32** approved publishing.
11. **Entry 33** asked for a review of the whole prompt history for authenticity and confidentiality. The owner then chose not to rewrite the public Git history and to document what earlier commits still contain instead ([PUBLIC-READINESS-REVIEW, F8](docs/reviews/PUBLIC-READINESS-REVIEW.md#update-2026-12-11-prompt-entry-33-residual-historical-disclosure-f8)).

## Index

| Date       | Entry                                                                                                                                   | Phase | Status                                                                                                     |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------- | ----- | ---------------------------------------------------------------------------------------------------------- |
| 2026-12-09 | [01: Master project brief](docs/ai-prompts/2026-12-09-01-master-brief.md)                                                               | 0     | Added; section 3 partly redacted; repository name redacted                                                 |
| 2026-12-09 | [02: Mandatory security policy](docs/ai-prompts/2026-12-09-02-security-policy.md)                                                       | 1     | Added                                                                                                      |
| 2026-12-09 | [03: Development, branching and deployment strategy](docs/ai-prompts/2026-12-09-03-dev-release-strategy.md)                             | 1     | Added; production URL redacted                                                                             |
| 2026-12-09 | [04: Approval of the Workers AI remote binding for local development](docs/ai-prompts/2026-12-09-04-remote-binding-approval.md)         | 1     | Added; production URL redacted                                                                             |
| 2026-12-09 | [05: Approval of hardened CI and prompt redaction](docs/ai-prompts/2026-12-09-05-ci-and-redaction-approval.md)                          | 1     | Added                                                                                                      |
| 2026-12-09 | [06: Mandatory FinOps and cost-management policy](docs/ai-prompts/2026-12-09-06-finops-policy.md)                                       | 1     | Added                                                                                                      |
| 2026-12-09 | [07: License notice, README approach and prompt-history review](docs/ai-prompts/2026-12-09-07-license-and-history-review.md)            | 1     | Added                                                                                                      |
| 2026-12-09 | [08: Phase 2 clarification questions](docs/ai-prompts/2026-12-09-08-phase2-clarifications.md)                                           | 2     | Added                                                                                                      |
| 2026-12-09 | [09: Phase 2 approval with refinements](docs/ai-prompts/2026-12-09-09-phase2-approval.md)                                               | 2     | Added                                                                                                      |
| 2026-12-09 | [10: Safari cookie limitation and local HTTPS evaluation](docs/ai-prompts/2026-12-09-10-safari-cookie-and-local-https.md)               | 2     | Added                                                                                                      |
| 2026-12-09 | [11: Incident data retention and deletion requirements](docs/ai-prompts/2026-12-09-11-data-retention-and-deletion.md)                   | 2     | Added                                                                                                      |
| 2026-12-09 | [12: Rolling session lifetime](docs/ai-prompts/2026-12-09-12-rolling-session-lifetime.md)                                               | 2     | Added                                                                                                      |
| 2026-12-09 | [13: Deterministic guardrails and model re-evaluation](docs/ai-prompts/2026-12-09-13-model-guardrails-and-reevaluation.md)              | 2     | Added                                                                                                      |
| 2026-12-09 | [14: Gap fixes, final rerun and model finalization](docs/ai-prompts/2026-12-09-14-gap-fixes-and-model-finalization.md)                  | 2     | Added; criteria met, Llama 3.3 finalized                                                                   |
| 2026-12-09 | [15: Phase 3 diagnostics approval with requirements](docs/ai-prompts/2026-12-09-15-phase3-diagnostics-approval.md)                      | 3     | Added, one domain redacted; production URL redacted                                                        |
| 2026-12-09 | [16: Evidence deduplication, evidence links and sanitization policy](docs/ai-prompts/2026-12-09-16-evidence-dedupe-and-sanitization.md) | 3     | Added, nothing to redact                                                                                   |
| 2026-12-10 | [17: Phase 3 wrap-up, review and evaluation plan](docs/ai-prompts/2026-12-10-17-phase3-wrapup-and-review.md)                            | 3     | Added, nothing to redact                                                                                   |
| 2026-12-10 | [18: Single evaluation run and accelerated completion plan](docs/ai-prompts/2026-12-10-18-single-eval-and-accelerated-plan.md)          | 3–6   | Added, nothing to redact                                                                                   |
| 2026-12-10 | [19: Accelerated plan approval and Phase 4 commits 1 and 2](docs/ai-prompts/2026-12-10-19-accelerated-plan-phase4-start.md)             | 4     | Added, nothing to redact                                                                                   |
| 2026-12-10 | [20: Paid plan, financial protection and accelerated completion](docs/ai-prompts/2026-12-10-20-paid-plan-and-safeguards.md)             | 3–7   | Added; production URL, billing settings and cost targets redacted                                          |
| 2026-12-10 | [21: Revised release strategy and accelerated completion](docs/ai-prompts/2026-12-10-21-repository-release-strategy.md)                 | 4–7   | Added; production URL, billing settings and cost target redacted; intermediate decision                    |
| 2026-12-10 | [22: Production deployment strategy update](docs/ai-prompts/2026-12-10-22-production-deployment-amendment.md)                           | 4–7   | Added; production URL and cost targets redacted                                                            |
| 2026-12-10 | [23: Development resumption and final release strategy](docs/ai-prompts/2026-12-10-23-resumption-and-unlisted-release.md)               | 4–7   | Verbatim excerpt; production URL, billing settings and cost targets redacted                               |
| 2026-12-10 | [24: Master project plan](docs/ai-prompts/2026-12-10-24-master-project-plan.md)                                                         | 4–7   | Verbatim excerpt; production URL, repository name, billing settings and cost targets redacted              |
| 2026-12-10 | [25: Production deployment approval](docs/ai-prompts/2026-12-10-25-production-deployment-approval.md)                                   | 6     | Added; production URL and cost target redacted                                                             |
| 2026-12-10 | [26: Skip the WAF rate-limiting rule](docs/ai-prompts/2026-12-10-26-skip-waf-rule.md)                                                   | 6     | Added; cost target redacted                                                                                |
| 2026-12-10 | [27: Approve the history rewrite](docs/ai-prompts/2026-12-10-27-history-rewrite-approval.md)                                            | 6     | Added                                                                                                      |
| 2026-12-10 | [28: Approve the public repository](docs/ai-prompts/2026-12-10-28-public-repository.md)                                                 | 6     | Added; repository identifier redacted                                                                      |
| 2026-12-10 | [29: Reconsider one repository](docs/ai-prompts/2026-12-10-29-reconsider-one-repository.md)                                             | 6     | Added; context note corrected                                                                              |
| 2026-12-10 | [30: Final two-repository strategy](docs/ai-prompts/2026-12-10-30-two-repository-strategy.md)                                           | 6     | Added; three hostnames, repository identifier and cost target redacted                                     |
| 2026-12-10 | [31: No demo video](docs/ai-prompts/2026-12-10-31-no-demo-video.md)                                                                     | 6     | Added; no demo video                                                                                       |
| 2026-12-10 | [32: Approve publishing the public repository](docs/ai-prompts/2026-12-10-32-publish-approval.md)                                       | 6     | Added; repository identifier redacted                                                                      |
| 2026-12-10 | [33: Prompt-history review and confidentiality refinement](docs/ai-prompts/2026-12-10-33-prompt-history-refinement.md)                  | 6     | Added, nothing to redact; follow-up decisions in its editorial notes                                       |
| 2026-12-09 | [Short prompts log](docs/ai-prompts/2026-12-09-short-prompts.md)                                                                        | 0–3   | Verbatim short prompts; one message and a repository URL redacted; screenshots and terminal output omitted |
| 2026-12-10 | [Supplementary engineering decisions and validation observations](docs/ai-prompts/2026-12-10-short-prompts.md)                          | 3–6   | Curated; routine messages omitted; validation observations marked                                          |

The per-day logs hold shorter prompts and, for December 10, marked validation observations. The December 9 log keeps every short prompt verbatim; the December 10 log keeps only prompts with an engineering decision, finding or security question.
