# CLAUDE.md: instructions for AI coding sessions in this repository

OpsPilot AI is an independent portfolio project (not affiliated with Cloudflare).
**Treat this repository as public at all times, even while it is private.**
These rules come from the owner's security policy and override convenience.

## Never commit

- Credentials of any kind: API tokens, keys, passwords, session or signing secrets, cookies, bearer tokens, private keys, recovery codes.
- Cloudflare account or zone IDs, AWS account IDs, or other account identifiers unless a config file truly requires one; explain why first and ask.
- Personal information beyond the owner's professional name, portfolio URL (samboju.com) and GitHub username (sambojuforge). Ask before adding anything else, including email addresses.
- Local machine details: usernames, home-directory paths, hostnames.
- Anything from the owner's current or previous employers or clients. All incidents, logs and fixtures must be synthetic or from authorized public sources.

## Local boundaries

- Work only inside this project directory.
- Do not read, print or copy: `~/.ssh`, `~/.aws`, `~/.azure`, `~/.config/gcloud`, `~/.config/gh`, `~/.kube`, `~/.docker`, `~/.npmrc`, `~/.git-credentials`, shell history, browser profiles, keychains, or other projects.
- Do not run `env`, `printenv`, shell tracing, or verbose auth debugging. Check auth with status commands only (`gh auth status`, `npx wrangler whoami`).
- Do not change global Git, SSH, cloud or GitHub CLI configuration without approval.
- Never ask the owner to paste a credential into a conversation. Use secure prompts such as `npx wrangler secret put NAME`.

## Secrets

- Runtime secrets: Wrangler secrets (production) and `.dev.vars` (local, git-ignored). Prefer Workers bindings over credentials.
- CI secrets: GitHub Actions secrets only; least-privilege Cloudflare API token; no Global API Key.
- Example config files use obvious placeholders, never real values.

## Before every commit and push

1. Stage files explicitly (no blind `git add .`). Review `git diff --cached --stat` and the diff.
2. The pre-commit hook (`.githooks/pre-commit`, gitleaks) must run and pass. Never use `--no-verify`.
3. Confirm no `.env`, `.dev.vars`, key, database, log or export files are staged.
4. Check docs and `docs/ai-prompts/` for personal or confidential information.

## Requires the owner's explicit approval

Force-push, history rewrite, changing repository visibility or security settings, deploying, Cloudflare DNS/account/billing/token changes, adding paid services, adding dependencies with install scripts.

## Cost (FinOps) rules

The target is $0 a month in additional infrastructure cost on the Cloudflare Free plan. See `docs/COSTS.md` and ADR-011.

- Never upgrade a plan or enable a billable service without the owner's explicit approval. To request one, give the technical reason, expected monthly cost, alternatives and overage risk.
- Check pricing and limits against Cloudflare's official documentation before relying on them, and record the date checked.
- Every model call goes through the usage budget (global daily and per-session Neurons, token, context and tool-call caps). No endpoint may bypass it.
- Automated tests use mocked AI responses. Do not call Workers AI from tests or CI.
- No polling, cron jobs, or recurring AI calls without approval. Keep WebSockets and Durable Objects hibernatable.
- When a budget runs out, degrade gracefully: a clear message, never an error loop or retry storm.

## If a secret is exposed

Stop all commits, pushes and deploys. Report the file and category without printing the value. Recommend revoking or rotating first. Propose history remediation and wait for approval.

## AI prompt history

`PROMPTS.md` and `docs/ai-prompts/` contain the owner's genuine development prompts, reviewed and redacted with markers such as `[REDACTED — PERSONAL INFORMATION]`. Never fabricate prompts or commit raw session exports. Keep the runtime agent prompt (in `src/`) separate.

Sanitization (prompt entry 16), for prompt history, docs, code, test fixtures and commits alike: keep generic technology and service names (AWS, S3, CloudFront, Route 53, CloudWatch and the like). Always redact real account IDs, resource identifiers, bucket names, distribution IDs, IAM identifiers, private endpoints, credentials, secrets and sensitive infrastructure configuration. Mark each redaction clearly, for example `[REDACTED — AWS RESOURCE ID]`, and keep the prompt's intent.

## Application rules

The agent never gets shell access, environment secrets, or unrestricted network access. Diagnostics run only against validated, allowlisted targets.

Diagnostic rules (prompt entry 15, ADR-016, ADR-017):

- The allowlist is exactly `samboju.com`, `www.samboju.com` and names under `opspilot-demo.test`. Adding any host needs the owner's approval. Never name the owner's other domains anywhere in the repository; they are excluded by not being listed.
- Portfolio HTTP checks: unauthenticated `HEAD` to `/` only, within the global limits in `src/limits.ts`. No load testing, scanning or other probing.
- The demo-target Worker is reached only through its service binding and is never given a public URL without approval.
- Evidence links are made by code: evidence IDs are assigned by the app, findings may cite only IDs that exist in the incident and ran, and identical lookups in one turn are reused, not repeated. Never rely on the model alone to cite or link evidence.
- Tests and CI mock every network call and never send traffic to a real site. Treat user input, fetched content and model output as untrusted. Redact Authorization, Cookie, Set-Cookie and token-like values before storage, logging or sending anything to the model.
