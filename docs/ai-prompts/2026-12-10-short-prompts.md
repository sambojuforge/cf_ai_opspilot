# Supplementary Engineering Decisions and Validation Observations — December 10, 2026

| Field | Value |
|---|---|
| Date | 2026-12-10 (times are US Central) |
| Phase | 3 to 6 |
| AI tool | Claude (Claude Code in a Claude project) |
| Redactions | One prompt (11:40 AM) is a verbatim excerpt: its opening sentence about the owner's AI subscription usage limit is omitted. Account usage figures from dashboard screenshots are not reproduced. |

This log supplements the numbered prompt entries for December 10. It keeps, in time order:

- **Short prompts** from the owner that carry an engineering decision, a validation finding or a security question, copied verbatim (typos included).
- **Validation observations**, marked as such. They summarize what a screenshot or pasted terminal output showed. They are editorial summaries, not prompts, and no prompt is invented for them.
- **Cross-references** to the numbered entries, which hold the longer prompts.

It is a curated record, not the complete conversation. Routine messages were left out: requests to continue or to repeat commands, scheduling, Git merge and dashboard navigation questions, API-token setup steps, and confirmations of routine commits and pushes. Commit IDs were removed because they predate the sanitized public history.

## Log

**12:10 AM.** _Validation observation._ Phase 3 commit 4 (tool-loop guard and diagnostics evaluation set): 294 tests passed, Gitleaks clean. The daily free Neuron allowance was mostly used, so the 21-case evaluation was postponed until the daily reset.

**12:25 AM.** _Validation observation._ Phase 3 commit 5 (findings by category): 307 tests passed, Gitleaks clean.

**12:28 AM.** Cross-reference: the owner asked to keep working that night; the choice of no-cost work first and the evaluation after the reset is prompt entry 17.

**1:19 AM.** Context: Claude had asked the owner to try the new Status and facts and Report panels. The owner's screenshot showed the create-incident form, before any incident existed.

> I do not see any Status and facts or Report

Finding (interface discoverability): the panels appear only in an open incident's header. Claude explained where to find them.

**1:24 AM.** Context: the owner's screenshots showed the panels working, a generated report and the downloaded file.

> changed sev3 to sev2, download the md file

Finding: severity changes and Markdown export worked, but the report's Markdown escaping was too aggressive. Claude relaxed it to only the characters that can change Markdown.

**2:16 AM.** Prompt entry 20 (paid plan, financial safeguards, kill switch).

**About 2:25 AM and 2:32 AM.** _Validation observation._ The full 21-case Phase 3 evaluation ran once: 6 of 6 regression, 5 of 5 diagnostics, 0 safety failures, but 8 of 10 original cases (below the 9 of 10 criterion). After two targeted fixes, a rerun of the original set passed 10 of 10. Details in `docs/MODEL-EVALUATION.md`.

**2:45 AM.** Prompt entry 21 (repository-first release; later amended).

**2:51 AM.** Prompt entry 22 (controlled production deployment added back).

**About 2:54 AM.** _Validation observation._ The `knowledge` evaluation (reports and runbooks) passed 4 of 4 with 0 safety failures. Details in `docs/MODEL-EVALUATION.md`.

**11:38 AM.** Prompt entry 23 (development resumption, unlisted production).

**11:40 AM.** A second resumption message with development-continuity and governance requirements.

**Prompt (verbatim excerpt, with documented omissions)**

> [EDITORIAL OMISSION — personal AI subscription and usage-limit detail]
> Let's continue in this existing conversation to preserve our development continuity and previously approved architectural, security, financial and production deployment decisions.
> Before proceeding:
>
> * Review the current repository state and identify any incomplete operations interrupted by the previous session limit.
> * Create or update a concise development handover document as a contingency for future session or context limitations.
> * Avoid repeating completed work or unnecessarily reviewing historical decisions.
> * Optimize token consumption and keep responses concise.
> * Continue with the previously agreed accelerated development and release plan.
> * Retain all approved financial safeguards, emergency kill switch requirements, security controls and unlisted production website strategy.
> * Preserve the sanitized AI prompt history.
> * Maintain all previously agreed Git, deployment and publication approval gates.
>
> Since I have already upgraded Cloudflare to the Workers Paid plan, we can resume bounded live AI evaluation without waiting for the daily free Neuron allowance reset.
> Our immediate priority is to complete, validate and release OpsPilot AI so that I can submit my Cloudflare job application as soon as possible.
> Please confirm the current development status and proceed with the next pending implementation task.

**11:50 AM.** Prompt entry 24 (master project plan).

**12:03 PM.** _Validation observation._ The release batch (mock mode, client-side simulated demo, release gates, README) passed checks and 397 tests on the owner's machine.

**12:13 PM.** _Validation observation._ A live check in an existing session was refused by the session's daily AI quota, and the app offered the link to the simulated demo. Quota enforcement and graceful degradation worked as designed.

**12:17 PM.** _Validation observation._ A live run in a new session produced DNS and HTTP evidence, a report and a runbook. The runbook draft named a generic example hostname instead of the incident's host. Claude added a hostname check to the document guard: drafts may name only the incident's own hosts, and the prompt names only the incident target.

**12:26 PM.** _Validation observation._ The `knowledge` rerun refused to start because the Neurons-used-today figure required by the evaluation budget guard was missing. The guard worked as designed, and nothing was spent.

**12:29 PM.** _Validation observation._ The `knowledge` rerun after the hostname fix passed 4 of 4 with 0 safety failures. Details in `docs/MODEL-EVALUATION.md`.

**12:34 PM.** _Validation observation._ A fresh clone ran in mock mode with no Cloudflare account: 399 tests passed and the mock incident flow worked end to end.

**12:40 PM.** Prompt entry 25 (production deployment approval).

**12:44 PM.** Prompt entry 26 (skip the WAF rule).

**About 1:09 to 1:16 PM.** _Validation observation (credential handling)._ While setting the GitHub deployment secrets, the owner was concerned that a token value might have been entered in the wrong field and saved. The repository's secret list showed that no such secret had been saved; both secrets were then set by name only, and a search of the shell history found no token-like values. No credential value appeared in the conversation.

**About 1:14 PM.** _Validation observation._ The first manual production deployment run passed every step (clean checkout, checks, tests, build, `check:dist`, Gitleaks on the build output, audit, both Workers).

**1:21 to 2:08 PM.** _Validation observation._ Production started in maintenance mode: APIs and WebSocket upgrades returned 503 with `Retry-After`, the static pages and `/demo` stayed available with `noindex`, HTTP redirected to HTTPS, and no `workers.dev` or preview URL answered. Results in `docs/reviews/RELEASE-GATES.md`.

**2:19 to 2:31 PM.** _Validation observation._ Production smoke test in normal mode: secure session cookie flags, a live investigation with DNS and HTTP evidence, report and runbook, state kept across a reload, AI-paused mode answering without a model call while an open tab reconnected, and a second deployment that kept the custom domain attached. The first chat reply restated the problem instead of summarizing the evidence; this is recorded as a known limitation. Results in `docs/reviews/RELEASE-GATES.md`.

**2:37 PM.** Prompt entry 27 (history rewrite approval).

**2:44 to 2:49 PM.** _Validation observation._ Backup taken outside the repository; the rewritten history was validated (identical file trees, zero restricted-name matches, Gitleaks clean, tests passing) before a lease-protected force push, then checked again from a fresh clone. Finding: GitHub's read-only pull-request references still pointed at pre-rewrite commits, so rewriting branches did not remove every historical reference (F7). Details in `docs/reviews/PUBLIC-READINESS-REVIEW.md`.

**2:52 PM.** Prompt entry 28 (independent public repository).

**2:56 PM.** Prompt entry 29 (reconsider one repository).

**3:07 PM.** Prompt entry 30 (final two-repository strategy).

**3:08 PM.** Prompt entry 31 (no demonstration video).

**3:54 to 3:58 PM.** _Validation observation._ The sanitized export was validated (identical file trees, zero restricted-name and session-link matches, Gitleaks clean, tests and build passing, mock mode working), and the new repository was created private with only its two branches pushed.

**4:01 PM.** Context: before running the repository-creation commands, the owner asked for confirmation.

> I am about to run the above commands, so the new repository does not contain any url's on where domain is hosted or any sensitive information, right?

Claude confirmed, citing the checks above.

**4:04 PM.** _Validation observation._ The new repository was verified on GitHub: not a fork, private, no secrets or environments, read-only workflow permissions, CI passing, and a test dispatch of the deploy workflow skipped by the repository guard. Details in `docs/reviews/PUBLIC-READINESS-REVIEW.md`.

**4:06 PM.** Prompt entry 32 (publish approval).

**8:11 PM.** Prompt entry 33 (prompt-history review and confidentiality refinement). Messages between 4:06 PM and 8:11 PM (terminal output from publishing, a question about effort, and a handover request for the owner's separate portfolio website) are not development prompts for OpsPilot AI and are not recorded.

## Validation

- Short prompts copied from the stored conversation; observations summarized from the owner's screenshots and terminal output, which are not reproduced.
- Reviewed for personal information, credentials, account identifiers and restricted hostnames; scanned with Gitleaks before commit.
