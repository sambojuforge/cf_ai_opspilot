# Public-readiness review

| Field           | Value                                                                                                                   |
| --------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Date            | 2026-12-10                                                                                                              |
| Commit reviewed | `ef71b33` on `dev` (26 commits, 152 tracked files)                                                                      |
| Required by     | Security policy: a written review before any change of repository visibility                                            |
| Result          | **Not ready yet.** Everything in the tree passes, but one finding in the history (F1) needs the owner's decision first. |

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

## Before changing visibility

1. Decide F1 and F5. If F1 is (a), rewrite, force-push with the owner's approval, then run a full-history Gitleaks scan and this search again.
2. Confirm CI is green on the final commit, including the full-history secret scan.
3. Change visibility (owner only).
4. Right away: turn on secret scanning, push protection and private vulnerability reporting, protect `main`, and add the `production` environment with the owner as required reviewer (F3).
