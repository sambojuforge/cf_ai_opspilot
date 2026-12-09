# Security

OpsPilot AI is an independent portfolio project. It is not a production service and is not affiliated with or endorsed by Cloudflare.

## Reporting a vulnerability

Please do not open a public issue. Use GitHub's **Report a vulnerability** (private vulnerability reporting) on this repository. If that option is not shown, open an issue asking for a private contact without including any details.

## Controls currently in place

This section lists only controls that exist in the repository today. It is updated as controls are added and verified.

| Control                                                                                                                                              | Where                                    | Status                                                                                                                                                                       |
| ---------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ignore rules for local secrets, keys, databases, logs and AI exports                                                                                 | `.gitignore`                             | In place                                                                                                                                                                     |
| Pre-commit hook that blocks sensitive file types and scans staged changes with Gitleaks (redacted output)                                            | `.githooks/pre-commit`, `.gitleaks.toml` | In place; verified locally on 2026-12-09 (Gitleaks 8.30.1): a force-added `.env` was refused. Each contributor enables it with `git config --local core.hooksPath .githooks` |
| Persistent security rules for AI coding sessions                                                                                                     | `CLAUDE.md`                              | In place                                                                                                                                                                     |
| CI: read-only workflow permissions, SHA-pinned actions, checksum-verified Gitleaks scan of full history, `npm audit` (high and critical), no secrets | `.github/workflows/ci.yml`               | Added; verified after its first green run                                                                                                                                    |
| Dependabot version updates targeting `dev`                                                                                                           | `.github/dependabot.yml`                 | Added                                                                                                                                                                        |

## Planned (not yet implemented)

- GitHub secret scanning and push protection.
- Application controls: target allowlist and SSRF protection, header redaction, per-session isolation, rate and cost limits. See `docs/THREAT-MODEL.md` once written.

## Secret handling

No credentials are stored in this repository. Runtime secrets use Wrangler secrets; local development uses a git-ignored `.dev.vars`; CI currently uses no secrets; the future production deployment workflow will use a GitHub Actions secret holding a least-privilege Cloudflare API token.
