# Prompt: Approve the history rewrite (F1 and F6)

| Field | Value |
|---|---|
| Date | 2026-12-10, 2:37 PM US Central |
| Phase | 6 |
| AI tool | Claude (Claude Code in a Claude project) |
| Redactions | None |

**Context:** after the production smoke test, Claude asked how to remove the owner's unpublished domain and the unlisted production hostname from the git history: rewrite the history in place, publish a new repository with one clean commit, or leave it.

## Prompt (verbatim)

I approve Option A — Rewrite Git history in place to resolve F1 and F6, subject to the following safeguards.
Our objective is to preserve the authentic development history while removing the unpublished domain and unlisted production hostname from all publicly accessible repository history.
1. Backup and preparation

* Verify that the working tree is clean.
* Verify the current local and remote branches.
* Record the current commit IDs and production deployment version.
* Create a secure local backup of the complete repository before rewriting history.
* Keep the backup outside the repository and do not upload it to any public location.
* Document the recovery procedure.

2. Scope of history rewrite
Use git-filter-repo or an appropriate equivalent mechanism.
Remove or replace both sensitive domain references across all relevant Git history, including:

* File contents.
* Commit messages.
* AI prompt history.
* Documentation.
* Configuration files.
* Branches.
* Tags.
* Annotated tag messages.
* Other relevant Git references.

Check for URL variants, encoded representations and other forms of the sensitive domain references.
Use meaningful redaction placeholders.
Preserve legitimate public references to my personal portfolio website, samboju.com, and approved diagnostic targets. Do not accidentally redact unrelated domain references.
3. Preserve development authenticity
Preserve wherever technically possible:

* Commit authors.
* Original author timestamps.
* Commit messages, except necessary redactions.
* Commit sequence and relationships.
* Branch structure.
* Licensing and attribution.
* AI co-author attribution.
* Actual sanitized AI prompt history.

I understand that affected commit IDs will change.
Do not fabricate development history or evaluation results.
4. GitHub-specific disclosure review
Review whether the sensitive domain references remain accessible through:

* Existing pull requests.
* Pull request diffs and comments.
* GitHub-managed references.
* Cached commit views.
* GitHub Actions logs.
* Workflow artifacts.
* Releases.
* Tags.
* Repository metadata.
* Other branches or references.

Do not assume that force-pushing rewritten branches automatically removes every historical GitHub reference.
Also review whether Claude session links or other private development metadata should be sanitized before publication.
If GitHub-managed references cannot be adequately sanitized, explain the remaining exposure and recommend whether a separate clean public repository is necessary.
5. Validation before force push
Before updating the remote repository:

* Verify that the rewritten history contains neither sensitive domain.
* Perform explicit string searches across all relevant Git references.
* Run Gitleaks against the rewritten history.
* Verify application source integrity.
* Run formatting, lint, type checks and automated tests.
* Confirm that all 400 existing tests continue to pass, or explain any changes.
* Verify that the deployment workflow remains intact.
* Verify that production-specific configuration remains private.

Provide a concise summary of the planned remote updates before executing the force push.
6. Controlled remote update
I authorize the necessary controlled force push for the approved history sanitization.
Use appropriate remote-state verification and force-with-lease protections where practical.
Do not delete unrelated branches or modify unrelated repositories.
Do not trigger a production deployment as part of the history rewrite.
Do not modify the existing production Worker, custom domain, DNS records, secrets, financial controls or operating mode.
7. Post-rewrite verification
After updating GitHub:

* Perform a fresh clone of the private remote repository.
* Verify all relevant remote branches and tags.
* Repeat the domain-reference searches.
* Repeat secret scanning.
* Verify repository integrity.
* Verify the application still builds and tests successfully.
* Confirm the existing production deployment remains operational without generating unnecessary AI inference.

Document any residual GitHub-side disclosure risks.
8. Remaining approval gates
Keep the repository private.
Do not rename the repository yet.
Do not make the repository public until I explicitly approve publication.
After completing F1 and F6, provide the verification results, remaining risks and the proposed repository naming options for F5.
Our priority is completing the Cloudflare assignment and submitting my job application as soon as possible. Avoid unnecessary scope expansion.

## Editorial notes (added 2026-12-11)

- Finding after the rewrite: force-pushing rewritten branches did not remove everything. GitHub keeps read-only pull-request references (`refs/pull/*`) that still pointed at pre-rewrite commits, and those cannot be rewritten by the repository owner. This residual exposure (F7 in the public-readiness review) led to entries 28 to 30.

## Outcome

See the F1 and F6 resolution in [PUBLIC-READINESS-REVIEW](../reviews/PUBLIC-READINESS-REVIEW.md).
