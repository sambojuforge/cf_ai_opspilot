# Prompt: Safari cookie limitation and local HTTPS evaluation

| Field | Value |
|---|---|
| Date | 2026-12-09 |
| Phase | 2, Assignment MVP |
| AI tool | Claude (Claude Code in a Claude project) |
| Redactions | None needed |

**Context:** Local verification of the session cookie (Phase 2, commit 1). Chrome stored the `__Host-` Secure cookie on `http://127.0.0.1:5173`; Safari did not and showed "Disconnected". Claude explained the likely cause and offered two options as a decision card: "Chrome only for local dev" (Option A, recommended) or a development-only non-Secure cookie fallback.

## Prompt (verbatim)

Proceed with Option A for now.
I do not want to introduce a non-Secure session cookie fallback or weaken our existing security architecture simply to accommodate Safari during local development.
Preserve all existing cookie security attributes and session authorization controls.
Use Chrome for immediate local development and document Safari's observed HTTP localhost limitation.
However, please evaluate a third option for future development: enabling locally trusted HTTPS using mkcert and Vite.
Determine whether this would allow us to:

* Test both Safari and Chrome locally.
* Preserve Secure and __Host- cookie requirements.
* Use secure WebSocket connections.
* Improve development and production environment parity.
* Keep the application bound exclusively to 127.0.0.1.
* Avoid public deployments, DNS changes, and additional costs.

Do not implement local HTTPS or install a local certificate authority without my approval.
If we introduce local TLS certificates later, ensure that certificate private keys and local CA material are never committed to Git or included in prompt history.
Continue with Phase 2 without delaying development for this browser-specific issue.

## AI response summary

No cookie or authorization change was made. The Safari limitation is documented in `docs/DEVELOPMENT-WORKFLOW.md`, and the mkcert option is evaluated in `docs/LOCAL-HTTPS-EVALUATION.md`, with nothing installed. The evaluation found that mkcert would likely let Safari and Chrome both work while keeping the Secure and `__Host-` attributes, loopback binding and $0 cost. A review of the Cloudflare Vite plugin source showed that it labels WebSocket upgrades as `http:`, which the same-origin check would refuse over HTTPS. That has to be fixed without loosening the check before local HTTPS is useful, so the recommendation is a short spike after the Phase 2 MVP.
