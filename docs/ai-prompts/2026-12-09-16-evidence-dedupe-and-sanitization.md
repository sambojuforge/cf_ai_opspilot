# Prompt: Evidence deduplication, evidence links and sanitization policy

| Field | Value |
|---|---|
| Date | 2026-12-09 |
| Phase | 3, SRE diagnostics |
| AI tool | Claude (Claude Code in a Claude project) |
| Redactions | None needed. |

**Context:** The owner had tested Phase 3 commit 1 (DNS lookups) in the browser. The lookups worked, but Llama 3.3 ran the same lookup twice for one question, creating two evidence records, and its replies did not cite evidence IDs. Claude had proposed fixing both in commit 2 and asked whether the AWS service names in prompt entry 15 should be redacted.

## Prompt (verbatim)

The DNS diagnostic results look good. Please proceed with the proposed improvements for commit 2.

1. Implement deterministic deduplication of identical DNS lookups within the same turn. Reuse the existing diagnostic result and evidence ID rather than generating duplicate requests or evidence records.
2. Ensure that reused results retain their original measurement timestamps and correctly distinguish live, cached, and synthetic evidence.
3. Implement deterministic evidence associations in the application wherever practical. Do not rely exclusively on the LLM to include evidence IDs correctly. The evidence panel should display the actual evidence associated with the relevant investigation.
4. Add automated regression tests for duplicate lookups, evidence reuse, evidence associations, and missing or fabricated evidence references.

Regarding prompt entry 15, do not redact generic AWS service names such as AWS, S3, CloudFront, Route 53, and CloudWatch. These are publicly known technologies and are not sensitive information.
However, redact any actual AWS account IDs, resource identifiers, bucket names, distribution IDs, IAM identifiers, private endpoints, credentials, secrets, or sensitive infrastructure configurations.
Apply this same sanitization policy to all existing and future prompt history, documentation, source code, test fixtures, and Git commits.
Preserve the original intent of the prompts and clearly indicate where sensitive information has been redacted.
Before proceeding, verify the current Git status and ensure commit 1 is properly reviewed, tested, committed, and pushed to the dev branch.
Continue following all previously established security, privacy, cost, testing, and deployment requirements. Do not modify main or deploy publicly without my explicit approval.

## AI response summary

Claude checked the Git status first: commit 1 was not yet committed. The owner committed and pushed it (`5d6b29f`, clean Gitleaks scan) before Claude copied any commit 2 files. Commit 2 then added:

- **Same-turn deduplication.** A repeated DNS lookup (same normalized hostname and record type) in one turn returns the first result: same evidence ID, measurement time and live, cached or synthetic labels, marked `reusedInTurn`. No request, evidence record or timeline entry is added, and no limit is charged. Parallel calls are covered because diagnostics in a turn run one at a time. Refusals are reused the same way. The next turn measures again.
- **Evidence links made by code.** Each evidence record stores the ID of the user message the turn answers. Findings can cite `evidenceIds`; each must exist in the incident and be a check that ran, or nothing is recorded. The reply guard replaces any `EV-n` the incident does not hold with "[unknown evidence reference]". The UI shows evidence chips under each reply, read from that reply's own tool results, and an Evidence panel with every stored record and the findings that cite them.
- **Regression tests** for duplicate and parallel lookups, reuse keeping timestamps and labels, message links, findings with missing, unknown, malformed, other incidents' and refused evidence, and fabricated IDs in replies.
- **Sanitization policy** added to `CLAUDE.md`. Prompt entry 15 keeps the AWS service names as written. A search of the repository found no AWS account IDs, ARNs, access keys, bucket or distribution names.

## Validation

- Copied from the stored conversation; reviewed for personal information, credentials and account identifiers.
- Scanned with Gitleaks before commit.
