# Development handover

A short entry point for a new working session (human or AI). The authoritative plan is prompt entry 24 (`docs/ai-prompts/2026-12-10-24-master-project-plan.md`); this page tracks where the work stands against it. It links to the detailed documents instead of repeating them. Updated 2026-12-10, 12:00 PM US Central.

## Goal

OpsPilot AI is the owner's submission for Cloudflare's optional AI-application assignment (Senior Systems Engineer, Chaos Prevention and Resilience). The assignment needs an LLM, workflow or coordination, user input and memory or state, a GitHub repository and the actual AI prompt history. Mapping: [CLOUDFLARE-ASSIGNMENT](../CLOUDFLARE-ASSIGNMENT.md). Priority: submit as soon as possible without weakening security or cost controls.

## Where things are

| Topic                                             | Document                                                                                                              |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Architecture and stack                            | [README](../README.md), [ARCHITECTURE](ARCHITECTURE.md), [DESIGN-DECISIONS](DESIGN-DECISIONS.md) (ADR-001 to ADR-023) |
| Workflow, branches, release process               | [DEVELOPMENT-WORKFLOW](DEVELOPMENT-WORKFLOW.md), [CLAUDE.md](../CLAUDE.md) (rules for AI sessions)                    |
| Evaluation results                                | [MODEL-EVALUATION](MODEL-EVALUATION.md), `eval/results/`                                                              |
| Security and privacy                              | [SECURITY](../SECURITY.md), [THREAT-MODEL](THREAT-MODEL.md), [DATA-RETENTION](DATA-RETENTION.md)                      |
| Cost controls and limits                          | [COSTS](COSTS.md), [COST-AND-ABUSE-REVIEW](reviews/COST-AND-ABUSE-REVIEW.md), `src/limits.ts`                         |
| Operations, kill switch, shutdown, residual risks | [OPERATIONS](OPERATIONS.md)                                                                                           |
| Release gates                                     | [RELEASE-GATES](reviews/RELEASE-GATES.md)                                                                             |
| Publication checks                                | [PUBLIC-READINESS-REVIEW](reviews/PUBLIC-READINESS-REVIEW.md)                                                         |
| Prompt history                                    | [PROMPTS.md](../PROMPTS.md), `docs/ai-prompts/` (verbatim, redactions marked)                                         |
| Phase status                                      | [ROADMAP](ROADMAP.md)                                                                                                 |

## Status

| Phase  | State                                                                                                                                                                                              |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0 to 3 | Done. Phase 3 evaluation passed on 2026-12-10 (21 cases; original set 10 of 10 in a targeted rerun; 6 of 6 regression; 5 of 5 diagnostics; 0 safety failures). No rerun is needed                  |
| 4      | Done: facts and status, code-built reports, AI-drafted narratives and runbooks with a document guard. `knowledge` evaluation 4 of 4, 251 Neurons; rerun after the hostname fix 4 of 4, 246 Neurons |
| 5      | In progress: mock mode, client-side simulated demo, tighter public limits, global incident cap, kill switch verified locally, unlisted-app controls, release gates. 399 unit tests pass            |
| 6      | Not started: deployment needs the owner's approval                                                                                                                                                 |
| 7      | After submission                                                                                                                                                                                   |

Evaluation spending: about 1,900 of the 50,000-Neuron local evaluation allowance used. Workers AI is billed at $0.011 per 1,000 Neurons past the daily free 10,000.

## Rules that are easy to miss

- Work on `dev` only. No merge to `main`, deploy, DNS or zone change, public endpoint, visibility change, history rewrite or force-push without the owner's explicit approval.
- Never write the production hostname, account or zone IDs, tokens, local paths or unapproved personal details into the repository. `test/release-config.test.ts` fails if the hostname appears.
- Prompt files are verbatim. Redact only with a marked placeholder such as `[REDACTED — PRODUCTION URL]`. Format only with `npm run format`, which skips `docs/ai-prompts/` and `eval/results/`.
- `env.d.ts` is generated on the owner's machine (`npm run types`); never overwrite it.
- Files under `.github/` are written by the owner. Proposed workflow changes go to `_incoming/`.
- Stage files explicitly, never `git add .`, never `--no-verify`. The pre-commit hook runs Gitleaks.
- Use mocked inference in tests. Live model calls only within the evaluation allowance, and avoid repeated full evaluations.

## Next steps

| #   | Step                                                                                                                                   | Commands or files                                                                                                                                  | Done when                                                       |
| --- | -------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| 1   | Commit the release batch (mock mode, simulated demo, release gates, unlisted-app controls, README, handover, prompt entries 22 and 23) | `npm run types`, `npm run check`, `npm test`, explicit `git add`, commit, push                                                                     | CI green on `dev`                                               |
| 2   | Live check of the changed model path, in Chrome                                                                                        | `npm run dev`, then Scenario G in [DEMO-SCENARIOS](DEMO-SCENARIOS.md): one chat turn, a report and a runbook (under 1,000 Neurons, about $0.01)    | Reply uses evidence IDs, both drafts generated, no guard errors |
| 3   | Fresh-clone check                                                                                                                      | `git clone` into an empty folder, `npm ci`, `npm run setup`, `npm run dev:mock`; then `npm run build` and `npm run check:dist` without `.dev.vars` | Mock flow works; dist check passes                              |
| 4   | Owner decisions                                                                                                                        | F1 and F6 history rewrite, F5 rename, deploy approval, WAF rate-limit rule and Bot Fight Mode, Custom Domain record                                | Recorded in the readiness review                                |
| 5   | Prepare the deploy                                                                                                                     | Hostname from private configuration (not the repository); production `SESSION_SECRET` with `wrangler secret put`; finish `_incoming/deploy.yml`    | Dry run (`wrangler deploy --dry-run`) clean                     |
| 6   | Deploy and smoke test, after approval                                                                                                  | The "At deploy" list in [RELEASE-GATES](reviews/RELEASE-GATES.md)                                                                                  | Every item passes; otherwise maintenance mode and report        |
| 7   | Demo video, publish the repository, submission details                                                                                 | [DEMO-VIDEO-PLAN](DEMO-VIDEO-PLAN.md); readiness review "Before changing visibility"                                                               | Owner approves each                                             |

If deployment stalls, submit with the repository first and list the deployment blockers separately.

## Open risks

- The production hostname and an unpublished domain remain in git history until the approved rewrite (F1, F6).
- Workers AI has no Cloudflare-side spending cap; the app's ledger is the enforced cap ([OPERATIONS](OPERATIONS.md#residual-financial-risks)).
- Evaluation results are from single runs.
- Closing already-open WebSockets on a mode change relies on Durable Objects restarting with the new version; check it at deploy.

## Continuation prompt

Paste this into a new conversation in the same Claude project:

> Continue OpsPilot AI from `docs/HANDOVER.md` in the repository on the `dev` branch. Read the handover, `CLAUDE.md` and the project memory first; don't re-review settled decisions or repeat completed evaluations. Check the repository state, then do the first unfinished step in the handover's "Next steps" table. Keep all approval gates: no merge to `main`, deployment, DNS or zone change, public endpoint, visibility change or history rewrite without my explicit approval. Keep replies concise.
