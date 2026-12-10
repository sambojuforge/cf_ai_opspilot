# Public-readiness review

| Field           | Value                                                                                                               |
| --------------- | ------------------------------------------------------------------------------------------------------------------- |
| Date            | 2026-12-10                                                                                                          |
| Commit reviewed | `ef71b33` on `dev` (26 commits, 152 tracked files)                                                                  |
| Required by     | Security policy: a written review before any change of repository visibility                                        |
| Result          | F1 to F7 resolved; see the updates below. The public repository is `cf_ai_opspilot`; this repository stays private. |

The repository is private. This review changes nothing. Making it public needs the owner's explicit approval.

## Method

- Searched the current tree and the full history (`git log -p --all`) for: the owner's unpublished domain, local paths and usernames, personal email addresses, cloud account and resource identifiers, private keys, API tokens, session secrets, and IPv4 addresses outside documentation and private ranges.
- Checked every 32-character hex string and every non-documentation IP address by hand.
- Checked commit author identities.
- Secret scanning: the pre-commit hook runs Gitleaks on each commit, and CI scans the full history with Gitleaks on every push. The hook reported "no leaks found" for the last commits (`dfa1240`, `4dd10f3`, `ef71b33`). The CI result for `ef71b33` should be confirmed before the visibility change.

## Results

| Check                                                                               | Current tree                                                                                                                               | History        |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | -------------- |
| Credentials, tokens, keys, session secrets                                          | None                                                                                                                                       | None           |
| Cloudflare or AWS account, zone or resource IDs                                     | None (`account_id` appears only as a type name in generated `env.d.ts`)                                                                    | None           |
| Personal data beyond the approved name, `samboju.com` and `github.com/sambojuforge` | None                                                                                                                                       | None           |
| The owner's unpublished domain                                                      | None                                                                                                                                       | **Found (F1)** |
| Local paths and usernames                                                           | None                                                                                                                                       | None           |
| Commit author emails                                                                | GitHub noreply address only (26 of 26)                                                                                                     | Same           |
| Real IP addresses or hosting details                                                | None. Only documentation ranges, `1.1.1.1` and `8.8.8.8` (public resolvers, named in docs and tests), and a made-up `104.21.0.10` in tests | Same           |
| 32-character hex strings                                                            | Wrangler's generated type hashes in `env.d.ts`, which are not secrets                                                                      | Same           |
| Employer or client information                                                      | None. All demo data is synthetic (`.test` zone, documentation addresses)                                                                   | None found     |
| Prompt history                                                                      | Verbatim, with marked redactions; reviewed and scanned before each commit                                                                  | Same           |

## Findings

| ID  | Finding                                                                                                                                                                                                                                                    | Severity                                | Status                                                                                                                                                                                                                                                                                                                                                           |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1  | The owner's unpublished domain appears in the history: added in `612d891` (an ADR and prompt entry 04) and removed in `116a1c6` and `62d1917`. It is not in the current tree, but anyone can read it from the history once the repository is public.       | Personal information (not a credential) | **Owner's decision:** (a) rewrite the history to remove it (needs approval; a force-push of `dev`), (b) publish a fresh repository with a squashed or curated history (keeps the tree, loses the commit-by-commit history the assignment values), or (c) accept it. Recommendation: (a), done once, just before going public, with a fresh full scan afterwards. |
| F2  | `npm-agents-banner.svg` is a leftover from the starter template and nothing uses it.                                                                                                                                                                       | Cleanup                                 | Can be deleted in any commit                                                                                                                                                                                                                                                                                                                                     |
| F3  | GitHub secret scanning, push protection, private vulnerability reporting, branch protection and a `production` environment with required reviewers can't be turned on while the repository is private on GitHub Free. `SECURITY.md` lists them as planned. | Hardening                               | Turn them on right after the visibility change (owner, in repository settings)                                                                                                                                                                                                                                                                                   |
| F4  | The deploy workflow is a draft that hasn't been run (`.github/workflows/deploy.yml`). It needs two repository secrets, the production `SESSION_SECRET`, the Custom Domain route and the demo-Worker decision.                                              | Release                                 | Phase 6, with the owner's approval                                                                                                                                                                                                                                                                                                                               |
| F5  | The repository name may change to `cf_ai_opspilot`. The assignment text the owner received doesn't require a prefix.                                                                                                                                       | Naming                                  | Owner's decision before going public. GitHub redirects the old URL after a rename                                                                                                                                                                                                                                                                                |

## Update 2026-12-10 (prompt entries 21 and 22)

New files since the review, checked the same way: mock mode (`wrangler.mock.jsonc`, `src/mock-model.ts`, `scripts/setup-dev-vars.mjs`), the simulated demo and its recorded data (`src/simulated-demo-data.ts`, synthetic hosts only), screenshots in `docs/screenshots/` (mock mode, synthetic data, no browser chrome, account or personal details), the release gates, the demo video plan and prompt entry 22. The screenshots were taken in a container, not on the owner's machine, so they show no local paths or user names. F1 to F5 are unchanged. The release gates for the public app are in [RELEASE-GATES.md](RELEASE-GATES.md).

## Update 2026-12-10 (prompt entry 23): unlisted production app

| ID  | Finding                                                                                                                                                                                                                                                                                                                                                                                                                    | Severity                           | Status                                                                                                                                                                                                                                                                                       |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F6  | The production hostname must not be advertised. It is removed from the current tree (docs use "the production hostname", prompt files use `[REDACTED — PRODUCTION URL]`) and `test/release-config.test.ts` fails if it reappears. It is still in the git history of about 20 commits (docs, prompt entries 03, 04, 15, 20, 21 and the short-prompts logs). The account's workers.dev subdomain appears in the history too. | Discoverability (not a credential) | Same decision as F1: one history rewrite before going public that removes the unpublished domain, the production hostname and the workers.dev subdomain together (for example `git filter-repo --replace-text`), then a full-history scan. Needs the owner's approval (force-push of `dev`). |
| F7  | Repository metadata (description, topics, website field) must not name the production hostname.                                                                                                                                                                                                                                                                                                                            | Discoverability                    | Owner checks the GitHub settings when going public                                                                                                                                                                                                                                           |

## Update 2026-12-10 (prompt entry 27): F1 and F6 resolved in the branches

The history was rewritten once with `git filter-repo --replace-text` (and `--replace-message`), applied to every branch: `main`, `dev` and three Dependabot branches. There are no tags or notes. Three replacements, using the existing markers:

| Found                                                                         | Replaced with                        |
| ----------------------------------------------------------------------------- | ------------------------------------ |
| The production hostname, with or without `https://`, and its workers.dev form | `[REDACTED — PRODUCTION URL]`        |
| Other names under the account's workers.dev subdomain                         | `[REDACTED — WORKERS.DEV SUBDOMAIN]` |
| The owner's unpublished domain, with or without `www.` and `https://`         | `[REDACTED — PERSONAL DOMAIN]`       |

Checks before the push: 12 files in 44 commits changed, and every changed file differs from the original only by these replacements. All branch tips have byte-identical trees, so the code, configuration and deploy workflow are unchanged. Authors, author and committer dates, messages (including co-author lines), commit order and the merge graph are identical. `samboju.com` references are unchanged in count. No git object in the rewritten history contains any of the three strings, including in URL-encoded or escaped forms. Gitleaks found no leaks in the full rewritten history, and format, lint, types, the 400 tests and the build passed on a clone of it.

The push was one atomic `git push --force-with-lease` with the expected old commit for each of the five branches. Afterwards a fresh clone of the private repository showed 45 commits with no matches, Gitleaks was clean, and the tests and build passed. There are no releases, artifacts or tags, and the description and homepage contain neither name. A scan of every GitHub Actions run log found no matches. The production Worker was not deployed or changed, and it still answers.

Side effects: the commit IDs changed, and the two pull-request merge commits lost GitHub's signature. The owner keeps a full mirror backup of the pre-rewrite repository outside the repository folder, on the owner's machine only.

Recovery (only if needed): from the backup mirror, push the old branch heads back with a forced push of `main` and `dev`, then re-clone.

**Residual exposure (F7):** GitHub keeps pull-request refs read-only. `refs/pull/1/head` and `refs/pull/2/head` still point at pre-rewrite commits, so both names stay readable through pull requests 1 and 2, and through any old commit ID, to anyone who can read the repository. Pull requests 3 to 5 already point at rewritten commits. GitHub Support removes such data only when it is sensitive, and these are names, not credentials, so removal is uncertain. While the repository is private, only the owner can see them. Options before publishing: (a) publish a new public repository holding the rewritten branches, so there are no old pull requests, run logs or cached commits, and keep this one private as the archive; (b) ask GitHub Support to remove the two pull-request refs and cached views; (c) accept the exposure. Recommendation: (a), combined with the F5 naming decision.

Claude session links in commit trailers open only for the owner's account; they are kept as part of the honest AI attribution.

## Update 2026-12-10 (prompt entries 28 to 30): two repositories (F5 and F7)

Decision (final in prompt entry 30, after a single-repository alternative was considered in entry 29): the existing repository stays private for good and remains the only development and deployment repository. It keeps the pull requests, run logs, deployment secrets and the production deploy workflow. A new, separate repository, `sambojuforge/cf_ai_opspilot` (not a fork), is the public one. This resolves F5 (its name) and F7 (no old pull-request refs, run logs, artifacts or cached commits exist there).

What the public repository receives: only the `main` and `dev` branches of the rewritten history (F1 and F6 already applied), pushed with explicit refspecs. No other refs, no tags, no pull-request refs, no secrets, no environments. Commit authors, dates, messages, co-author lines and order are kept. The `Claude-Session:` trailers are removed from commit messages in the public copy only: they link to private development sessions that reviewers cannot open, add nothing a reviewer can check, and identify internal sessions; the AI co-author lines and the full sanitized prompt history (PROMPTS.md) carry the attribution. The private repository keeps the original trailers. Removing them changes the public commit IDs; the README says so.

Deployment from the public repository is impossible by configuration: `deploy.yml` runs only in the private repository (repository guard), and the public repository has no secrets. CI there runs with read-only permissions on pushes and pull requests, with no `pull_request_target`. Later public releases follow the export steps in [DEVELOPMENT-WORKFLOW](../DEVELOPMENT-WORKFLOW.md#public-release-export); nothing synchronizes automatically.

## Verification of the public repository (2026-12-10)

Export: `main` and `dev` only, 44 commits, built with `git filter-repo` from the private `main` (`80a70d9`, after pull request 6) and `dev`. Both branch trees are byte-identical to the private ones. Commit authors, dates, the merge graph and every message line are unchanged except the removed `Claude-Session:` lines; all 20 AI co-author lines are kept.

| Check                                                        | Result                                                                                                                         |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| Repository                                                   | `sambojuforge/cf_ai_opspilot`, created new (not a fork), private, wiki off, description only, no homepage                      |
| Refs pushed                                                  | `main` and `dev` with explicit refspecs; no tags, no releases                                                                  |
| Restricted names and session links, all commits and messages | 0 matches                                                                                                                      |
| Hosting details                                              | No cloud hostnames, bucket names or origin addresses; IPs are documentation ranges, public resolvers and one fake test fixture |
| Gitleaks, full history                                       | No leaks                                                                                                                       |
| Format, lint, types; tests; build                            | Pass; 400 tests; build passes                                                                                                  |
| Mock run from the export, no account                         | Page and session answer 200; no inference                                                                                      |
| Secrets, variables, environments                             | None                                                                                                                           |
| Actions                                                      | Default workflow permissions read-only; cannot approve pull requests; CI on `main` passed                                      |
| Deploy workflow in the public repository                     | Started by hand once: job skipped by the repository guard                                                                      |
| Production                                                   | Unchanged and answering (no deploy, no setting changed)                                                                        |

Dependabot opened three pull requests in the new repository right after the push. They are new commits on the sanitized `dev` (dependency bumps), not transferred history.

## Before changing visibility

1. Verify the public repository from a fresh clone: refs, full history searches, Gitleaks, checks, tests, build, mock run, README, metadata, no secrets or environments.
2. Confirm CI is green there on the final commit, including the full-history secret scan.
3. Change visibility of `cf_ai_opspilot` only (owner only). The private repository stays private.
4. Right away: turn on secret scanning, push protection and private vulnerability reporting, and protect `main` (F3).
