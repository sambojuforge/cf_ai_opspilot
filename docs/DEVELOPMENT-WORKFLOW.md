# Development, branching and release workflow

Status: **adopted 2026-12-09**. Items marked _(proposed)_ are not implemented yet.

## Lifecycle

```mermaid
flowchart LR
  subgraph MAC[Developer Mac, loopback only]
    FB[feature/* branch] --> DEV[dev branch]
    DEV --> RUN[npm run dev<br/>http://127.0.0.1:5173]
    RUN -. Workers AI calls only,<br/>token-gated remote binding .-> WAI[(Workers AI)]
    RUN --> LDO[(Local Durable Objects<br/>SQLite in .wrangler/state)]
  end
  DEV -- git push --> GH[GitHub private repo]
  GH --> CI[CI: install, typecheck, lint,<br/>format, tests, build,<br/>Gitleaks, npm audit]
  GH -- pull request dev to main --> REV[Review + all checks green<br/>+ owner approval]
  REV -- merge --> MAIN[main branch]
  MAIN --> DEPLOY[Deploy workflow<br/>manual, main only]
  DEPLOY --> PROD[Cloudflare Worker<br/>unlisted Custom Domain]
  PROD --> SMOKE[Smoke tests,<br/>logs + AI usage review]
  SMOKE -. failure .-> RB[Rollback to previous<br/>Worker version]
```

## Branches

| Branch      | Purpose                                                                            | Rules                                                                               |
| ----------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `main`      | Stable, reviewed, production-ready code; the only source of production deployments | No direct commits. Changes arrive only by an owner-approved pull request from `dev` |
| `dev`       | Integration and testing; runs only on the developer's Mac                          | Never deployed to Cloudflare                                                        |
| `feature/*` | Optional short-lived branches from `dev`                                           | Merged back into `dev`                                                              |

Commits are small and meaningful. Every commit passes the Gitleaks pre-commit hook (`.githooks/pre-commit`); `--no-verify` is never used.

## Local development

- Start everything with `npm run dev` (Vite with the Cloudflare Vite plugin, which runs the Worker in a local `workerd` process). Live mode uses Workers AI through the account you are logged in to with `npx wrangler login`.
- `npm run dev:mock` runs the same app in mock mode (`wrangler.mock.jsonc`, ADR-023): no `ai` binding, no Cloudflare account or login, no Neurons. Replies and drafts come from fixed rules in `src/mock-model.ts` and are labelled as simulated. Use it for UI work and for trying the app without an account.
- The dev server binds to **127.0.0.1:5173** only (`vite.config.ts`). It is not reachable from the local network. No tunnels, no public development URLs, no preview deployments, and the `dev` branch is never deployed.
- **Never use the dev server's tunnel shortcut.** The Cloudflare Vite plugin prints "press t + enter to start tunnel". That would expose the local app on a public URL, which this project does not allow. Only `b` (list bindings) and `h` (help) are used.
- There is no `deploy` npm script. Deployment happens only through the production workflow from `main` (see below).
- Local state lives in `.wrangler/state` (git-ignored) and never mixes with production state.
- Local secrets go in `.dev.vars` (git-ignored, blocked by the pre-commit hook); `.dev.vars.example` holds placeholders only.
- Create the session-signing secret once, without ever displaying it:

  ```bash
  npm run setup
  ```

  `scripts/setup-dev-vars.mjs` writes a random 32-byte secret to `.dev.vars` with owner-only permissions, never prints it, and leaves an existing file alone.

  Production uses a different value, set with `wrangler secret put` at release. Without the secret, the Worker refuses to serve (fails closed).

- The build copies `.dev.vars` into `dist/<worker>/.dev.vars` (Cloudflare Vite plugin behaviour, used by `vite preview`). `dist/` is git-ignored. The release workflow builds without a `.dev.vars` file and must confirm that `dist/` contains none before deploying.
- **Use Chrome for local development.** The session cookie is `__Host-` prefixed and `Secure`. Chrome stores Secure cookies on `http://127.0.0.1`; Safari does not ([WebKit bug 231035](https://bugs.webkit.org/show_bug.cgi?id=231035), a duplicate of [218980](https://bugs.webkit.org/show_bug.cgi?id=218980)). In Safari the session cookie is dropped, the chat WebSocket is refused with 401, and the UI shows "Disconnected". This is the guard working as designed. There is deliberately no non-Secure development fallback. Safari is verified over HTTPS. Locally trusted HTTPS for development is evaluated in [LOCAL-HTTPS-EVALUATION.md](LOCAL-HTTPS-EVALUATION.md) and is not enabled.

### Local execution vs remote services

| Term                         | Meaning in this project                                                                                                                                  |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Local application execution  | The Worker, the React UI and the Durable Objects run on the Mac in `workerd`.                                                                            |
| Local service emulation      | Durable Objects (with SQLite storage) and static assets are simulated locally. Durable Objects always run locally in development.                        |
| Remote service binding       | Workers AI has no local simulator, so its binding is marked `"remote": true`. The Worker still runs locally; only `env.AI` calls are sent to Cloudflare. |
| Remote development execution | Legacy `wrangler dev --remote`, which runs the whole Worker on Cloudflare. **Not used.**                                                                 |
| Public Worker deployment     | `wrangler deploy` to the account. **Only from `main`, only after approval.**                                                                             |

**How the Workers AI remote binding works.** Wrangler opens a short-lived _remote proxy session_: it uploads a small proxy Worker to Cloudflare's edge-preview service and forwards binding calls to it with a `cf-workers-preview-token` header, refreshed hourly (verified in the Wrangler source, `RemoteRuntimeController`). The proxy exposes only the bindings, not the application, and requires the token. Creating the session requires the account to have a workers.dev subdomain registered; registering the subdomain creates no endpoint by itself.

- **Data sent to Cloudflare:** the prompts and context that the app sends to the model.
- **Authentication:** the developer's existing `wrangler login` session on the Mac.
- **Cost:** Workers AI usage counts against the account's free 10,000 Neurons a day, then Workers Paid rates if enabled. Automated tests mock the model and cost nothing.

### Remote binding safeguards (ADR-010)

- **Scope:** only the `AI` binding is remote. Durable Objects always run locally, and no other binding sets `remote: true`.
- **What leaves the Mac:** inference requests only. Development uses synthetic incident data. The application redacts secrets and sensitive headers before building model context, so nothing sensitive is sent to Workers AI.
- **Authentication:** the existing `wrangler login` session. No API token is created or stored for development.
- **Proxy access:** the proxy is reached only with a short-lived preview token and forwards binding calls only; it does not serve the application. This was verified by source review. A live unauthenticated probe is not done, because obtaining the proxy hostname requires debug output that also prints the token.
- **Usage monitoring:** check Workers AI usage in the Cloudflare dashboard (AI, Workers AI) after each development session. The free allocation is 10,000 Neurons a day, and usage beyond it fails rather than bills while the account is on the Free plan.
- **workers.dev subdomain:** registered once at account level because the proxy requires it. It does not publish this project.

## Environments and isolation

|                      | Local (`dev`)                   | Production (`main`)                           |
| -------------------- | ------------------------------- | --------------------------------------------- |
| Where                | Developer Mac, 127.0.0.1        | Cloudflare, the production hostname (private) |
| Durable Object state | Local `.wrangler/state`         | Production namespace on Cloudflare            |
| Secrets              | `.dev.vars` (git-ignored)       | Wrangler secrets                              |
| Workers AI           | Remote binding, developer login | Binding                                       |
| Deploys              | Never                           | Manual workflow from `main`                   |

## CI/CD

Two workflows replace the starter's workflows.

**`ci.yml`** runs on pushes to `dev` and `main` and on pull requests targeting `main`:

- `permissions: contents: read` only, and no secrets.
- `npm ci` (lockfile enforced), typecheck, lint, format check, tests (`npm test`, mocked model, no inference), build.
- `npm run check:dist`: fails if the build output holds a `.dev.vars` or `.env` file. The Cloudflare Vite plugin copies a local `.dev.vars` into `dist/`, so release builds are made without one and checked.
- Gitleaks scan of the full history (CLI, redacted output).
- `npm audit --audit-level=high`.
- Third-party actions pinned to full commit SHAs.
- Never deploys anything.

**`deploy.yml`** is triggered only by `workflow_dispatch`, with guards that the ref is `refs/heads/main` and that the workflow runs in the owner's private deployment repository. In the public repository and in forks the job is skipped:

- Re-runs the CI checks, then `wrangler deploy` using a least-privilege API token stored as a repository secret.
- No `pull_request` or `pull_request_target` triggers, so pull requests can never reach deployment credentials.
- The first production deployment is run manually after explicit approval. Automatic deploys on merge to `main` are considered only after the release process is validated.

Cloudflare's own Git integration (Workers Builds) stays disconnected so only one mechanism deploys.

**Plan limits.** On a private repository with GitHub Free, environment required reviewers, wait timers, environment secrets and deployment-branch restrictions are not available ([GitHub docs](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments)). The controls are the manual trigger, the `main` and repository guards, and a single-owner private repository. Production deploys stay in that private repository; the public repository, `cf_ai_opspilot`, holds the same sanitized history and has no deployment credentials.

## Production release

1. Develop and test on `dev` locally.
2. Push to GitHub; CI must pass.
3. Open a pull request `dev` → `main`; review code, tests, docs and security findings.
4. Owner approves; merge.
5. Run the deploy workflow on `main` (it builds without `.dev.vars` and runs `npm run check:dist` first). The Worker has `workers_dev` and `preview_urls` set to `false`, so its only public address is the Custom Domain.
6. Smoke test the production hostname.
7. Watch Workers Logs and Workers AI usage.

### Rollback _(proposed)_

`wrangler rollback` returns production to the previous Worker version. Durable Object schema migrations must be backward compatible so a code rollback never strands data. Each release records the deployed version ID in the pull request.

## DNS and custom domain

The production hostname, a subdomain of the owner's portfolio zone, is attached as a Workers Custom Domain in the dashboard (first release, 2026-12-10), not in this repository. Cloudflare created one DNS record for that hostname and its certificate; no other record, nameserver, email setting or the existing website changed. `wrangler.jsonc` sets `workers_dev: false` and `preview_urls: false`, so the Worker has no other public endpoint.

## Public release export

The private repository is the only development repository and the only one that deploys. The public repository, `cf_ai_opspilot`, is a sanitized release copy of it, updated by hand, never synchronized automatically. Contributions to the public repository are reviewed and re-applied in the private repository; nothing flows back on its own.

For each public release:

1. Pick the approved private release (a commit on `main` or `dev`).
2. Export only the branches to publish, with `git filter-repo`: the restricted names are replaced by redaction markers and `Claude-Session:` lines are removed from commit messages.
3. Check that every branch tip's files are unchanged apart from those replacements.
4. Run `npm run check`, `npm test` and `npm run build` on a clone of the export.
5. Run Gitleaks over the full exported history.
6. Search the full exported history, contents and messages, for the restricted names and session links: zero matches.
7. Review branches, tags and repository metadata.
8. Push the branches with explicit refspecs (never a mirror push), only after the owner approves.

To deploy your own copy, use your own Cloudflare account: `npx wrangler login`, `npx wrangler secret put SESSION_SECRET`, `npm run build`, then `npx wrangler deploy` with your own Custom Domain or workers.dev settings.

## Known limitations

- Local development needs network access and a Cloudflare login for Workers AI.
- Safari cannot hold the Secure session cookie on `http://127.0.0.1`, so local testing uses Chrome (observed 2026-12-09).
- Local Durable Object and rate-limit behaviour is a simulation; production limits are verified after deployment.
- Until the repository is public, GitHub cannot enforce environment approvals or branch protection on the free plan.
