# Prompt: Approval of hardened CI and prompt-history redaction

| Field | Value |
|---|---|
| Date | 2026-12-09 |
| Phase | 1, Foundation |
| AI tool | Claude (Claude Code in a Claude project) |
| Redactions | None needed |

## Prompt (verbatim)

Yes, I approve both of the following decisions:

1. Replace the starter's two GitHub Actions workflows with the hardened ci.yml on the dev branch.

Ensure that:

* CI runs on pushes to dev and pull requests targeting main.
* CI performs type checking, linting, testing, build validation, secret scanning, and appropriate security checks.
* Workflow permissions follow the principle of least privilege.
* No Cloudflare deployments or public preview deployments are triggered.
* No production deployment credentials are required at this stage.
* The main branch remains unchanged.
* All changes are reviewed and scanned before committing and pushing.

We will introduce a separate production deployment workflow when the application is ready for public release.

2. Selectively redact Section 3 of the master prompt in PROMPTS.md.

My professional name, public GitHub username, and professional portfolio URL are approved for publication:

* Vamsi Krishna Samboju
* https://github.com/sambojuforge
* https://samboju.com

However, redact unnecessary personal information, detailed employment history, previous employer-specific information, and any other information that is not necessary for understanding the project's technical development.
Preserve the original prompt structure and use explicit redaction markers. Do not fabricate or retrospectively rewrite the original development prompts.
Apply the same security and privacy review to all future AI prompt-history entries.
Continue treating the private repository as if it were public.
I will register the workers.dev account-level subdomain and validate the local application separately. Do not deploy the application publicly or modify any existing DNS configuration.

## AI response summary

- Replaced the starter workflows with `.github/workflows/ci.yml`. It has read-only permissions and no secrets, uses SHA-pinned actions, and runs `npm ci`, format, lint, typecheck, tests, build, `npm audit`, and a checksum-verified Gitleaks scan of the full history.
- Added `.github/dependabot.yml`, which targets `dev` only.
- Added prompt entries 01 (master brief, with section 3 redacted using explicit markers) and 02 (security policy).
