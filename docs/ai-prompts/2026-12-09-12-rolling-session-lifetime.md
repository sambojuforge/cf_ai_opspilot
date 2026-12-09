# Prompt: rolling session lifetime

| Field | Value |
|---|---|
| Date | 2026-12-09 |
| Phase | 2, Assignment MVP |
| AI tool | Claude (Claude Code in a Claude project) |
| Redactions | None needed |

**Context:** Entry 11 asked Claude to evaluate a rolling session lifetime. Claude offered three options as a decision card: rolling 7 days with a 30-day maximum (recommended), rolling 7 days with no maximum, or the existing fixed 7 days.

## Prompt (verbatim)

Proceed with Option A — rolling seven-day inactivity-based session expiration with a maximum absolute lifetime of 30 days.
Please ensure the following:

* Preserve the original session creation timestamp across cookie renewals.
* Enforce both inactivity expiration and absolute session expiration on the server.
* Re-sign the session cookie at most once per day during meaningful user activity.
* Do not extend sessions based on background requests, WebSocket heartbeats, or automatic reconnections.
* Ensure expired sessions cannot access incident data through existing WebSocket connections or stale requests.
* Align automatic incident data cleanup with session expiration, including the 30-day absolute lifetime.
* Preserve manual incident deletion functionality.
* Maintain all existing Secure, HttpOnly, SameSite, and session isolation controls.
* Ensure session renewal does not reset AI usage budgets.
* Include automated tests for renewal, inactivity expiration, absolute expiration, session isolation, and data cleanup.
* Document the session lifecycle and retention policy.

Continue development on dev under our existing security, privacy, cost, and deployment requirements. Avoid unnecessary scope expansion and record this decision in the sanitized AI prompt history.

## AI response summary

Implemented in Phase 2 commit 2. The `v2` cookie signs both the creation time and the last renewal. The server enforces the 7-day idle and 30-day absolute limits, and re-signs at most once a day, on user-driven HTTP requests only. The Worker passes the verified session expiry to the agent when a WebSocket connects, and the agent closes the connection when the session expires. Incident and directory cleanup also run at the session's 30-day end. Renewal keeps the session ID, so budgets keyed by it carry over. Tests and `docs/DATA-RETENTION.md` cover the lifecycle, and ADR-013 is marked approved.
