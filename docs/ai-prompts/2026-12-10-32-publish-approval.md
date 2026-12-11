# Prompt: Approve publishing the public repository

| Field | Value |
|---|---|
| Date | 2026-12-10, 4:06 PM US Central |
| Phase | 6 |
| AI tool | Claude (Claude Code in a Claude project) |
| Redactions | Added 2026-12-11: the development repository identifier, as [REDACTED — PRIVATE REPOSITORY]. |

**Context:** answer to a decision card after the private copy of `cf_ai_opspilot` was created and verified. Option A was "Record results, then publish".

## Prompt (verbatim, with documented redactions)

I approve Option A — Record results, then publish.
Proceed with committing the verification results to the private repository and preparing the final sanitized export.
Before changing cf_ai_opspilot to public visibility, repeat the final security checks against the actual exported repository, including all newly added documentation, commit messages, reachable history and Dependabot pull request references.
Confirm that:

* All restricted domain searches return zero matches.
* All private Claude session URL searches return zero matches.
* Gitleaks reports no findings.
* No production credentials, account identifiers or sensitive infrastructure information are exposed.
* The actual production URL is not advertised anywhere in the public repository.
* Production deployment remains blocked from the public repository.
* All automated tests and build checks pass.
* Mock mode works without Cloudflare credentials.
* The existing production application remains unaffected.

Ensure the verification record itself does not introduce restricted domain names or confidential information into the public export.
After successful verification, proceed with making only sambojuforge/cf_ai_opspilot public.
Configure or verify the appropriate free GitHub security settings, including secret scanning, push protection, Dependabot alerts, least-privilege Actions permissions and main branch protection.
Keep [REDACTED — PRIVATE REPOSITORY] private.
Do not merge the pending Dependabot pull requests at this stage unless they identify a critical security vulnerability that must be addressed before publication.
Do not redeploy or modify the production application.
As previously decided, no demonstration video is required.
After publication, perform a final anonymous-access verification of the public repository and provide the completed Cloudflare application submission pack.
Our priority is submitting the Cloudflare job application immediately after successful publication.
