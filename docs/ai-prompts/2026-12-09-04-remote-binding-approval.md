# Prompt: Approval of the Workers AI remote binding for local development

| Field | Value |
|---|---|
| Date | 2026-12-09 |
| Phase | 1, Foundation |
| AI tool | Claude (Claude Code in a Claude project) |
| Redactions | One domain name not approved for publication, replaced with `[REDACTED — PERSONAL DOMAIN]`. The production URL, as [REDACTED — PRODUCTION URL], because the app is unlisted (prompt entry 23). |

**Context:** Claude asked whether local development should reach Workers AI through Cloudflare's remote binding (which requires an account-level workers.dev subdomain) or through the REST API with a manually managed token. The owner chose the remote binding, then sent this prompt.

## Prompt (verbatim)

Proceed with Option A — use Cloudflare's native Workers AI remote binding for local development.
I approve registering the account-level workers.dev subdomain required for this integration, subject to the following conditions:

* Keep the OpsPilot AI application running exclusively on my local machine.
* Bind all local development servers to 127.0.0.1.
* Use the authenticated remote binding only for Workers AI inference.
* Do not publicly deploy the application or the dev branch.
* Do not create publicly accessible application preview URLs.
* Do not modify samboju.com, [REDACTED — PERSONAL DOMAIN], or their existing DNS configurations.
* Keep Durable Objects, SQLite storage, and development incident state local wherever supported.
* Avoid introducing separate REST API integration code or manually managed API tokens unless technically necessary.
* Keep development and production data isolated.
* Do not transmit sensitive information to Workers AI.
* Monitor Workers AI usage during local development.
* Do not enable paid services without my approval.
* Verify that the remote binding proxy requires authentication and cannot provide unauthorized access to the application.
* Document the architecture, configuration, security implications, and development-to-production consistency.
* Preserve this decision in our architecture decision records and sanitized AI prompt history.

Our production deployment strategy remains unchanged: only reviewed and approved code merged into main will eventually be deployed to [REDACTED — PRODUCTION URL].

## AI response summary

- Recorded ADR-010 with the owner's conditions.
- Added the remote binding safeguards to `docs/DEVELOPMENT-WORKFLOW.md`.
- Proxy authentication was verified by reviewing the Wrangler source. A live unauthenticated probe was not performed, because it would require debug output that also prints the token; this limitation is documented.
