# Roadmap

All development happens on `dev` (or `feature/*` from `dev`) on the developer's Mac. Nothing is deployed until Phase 6, and only from `main` after approval.

| Phase | Outcome | Exit check | Status |
|---|---|---|---|
| 0. Discovery | Requirements, architecture, threat model, costs | Decisions approved | Done |
| 1. Foundation | Scaffold, security baseline, private repo, `dev` branch, loopback-only dev server, workflow docs, prompt history | App answers on 127.0.0.1; CI skeleton green | In progress |
| 2. Assignment MVP | Chat UI, `IncidentAgent` on Workers AI, incidents list, persistence, model evaluation | Four assignment requirements shown locally | Not started |
| 3. SRE diagnostics | DNS and HTTP tools, target validation, evidence, findings vs hypotheses, timeline, demo-target Worker | Scenarios A to E pass locally against real endpoints | Not started |
| 4. Knowledge | Reports, runbooks, status, exports | Scenario G end to end | Not started |
| 5. Quality | Rate and cost limits, tests, structured logging, hardened CI | All checks pass in CI | Not started |
| 6. Release | First approved pull request `dev` to `main`; manual deploy to `[REDACTED — PRODUCTION URL]`; `workers_dev` and preview URLs off; smoke tests; rollback rehearsal | Live URL verified | Not started |
| 7. Optional | Workflows, AI Gateway, ownership checks, similarity search, Go utility | After submission-ready | Not started |
