# Prompt: incident data retention and deletion requirements

| Field | Value |
|---|---|
| Date | 2026-12-09 |
| Phase | 2, Assignment MVP |
| AI tool | Claude (Claude Code in a Claude project) |
| Redactions | None needed |

**Context:** The Phase 2 approval (entry 09) asked for a retention policy and user deletion. Claude offered three retention options as a decision card: delete 7 days after last activity (recommended, matching the 7-day session), 30 days, or manual deletion only.

## Prompt (verbatim)

Proceed with Option A — automatically delete incident data after seven days of inactivity.
Please incorporate the following requirements:

* Provide a "Delete all my incidents" option with user confirmation.
* Support individual incident deletion where practical.
* Align session cookie expiration and incident data retention so that inaccessible incident data is not unnecessarily retained.
* Evaluate a rolling seven-day inactivity-based session lifetime with an appropriate absolute session lifetime limit.
* Prefer native Durable Object alarms for automatic cleanup rather than global cron jobs or continuous polling.
* Ensure deletion covers conversation history, incident records, diagnostic results, agent state, SQLite storage, and associated directory references.
* Ensure deletion is idempotent and safe against concurrent requests.
* Prevent deleted incident data from being unintentionally recreated by active connections or stale requests.
* Do not trigger AI inference during cleanup operations.
* Clearly disclose the retention policy in the application interface and documentation.
* Document any limitations involving platform logs, backups, or provider-side data retention.
* Include automated tests for expiration, manual deletion, session isolation, and cleanup failures.
* Keep the implementation within Cloudflare's Free plan.

Continue development on dev without public deployment, DNS changes, or additional paid services.
Record this decision in the architecture documentation and sanitized AI prompt history.

## AI response summary

Implemented in Phase 2 commit 2: per-object Durable Object alarms that delete an incident 7 days after its last activity; "Delete incident" and "Delete all my incidents" with confirmation; idempotent purge with a tombstone, refused connections and a full `destroy()`; a retention notice in the UI; `docs/DATA-RETENTION.md` (including point-in-time recovery, Workers Logs and Workers AI limitations); ADR-012; and unit tests for expiry, deletion, isolation and cleanup failures. For the session lifetime, Claude recommended a rolling 7-day idle lifetime capped at 30 days from creation (ADR-013) and asked for confirmation.
