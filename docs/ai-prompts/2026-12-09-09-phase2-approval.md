# Prompt: Phase 2 approval with refinements

| Field | Value |
|---|---|
| Date | 2026-12-09 |
| Phase | 2, Assignment MVP |
| AI tool | Claude (Claude Code in a Claude project) |
| Redactions | None needed |

**Context:** Follows entry 08 and Claude's answers to it.

## Prompt (verbatim)

I approve the Phase 2 design as proposed, including the usage budgets, session security, session isolation, model evaluation, secret management, and application security controls.
Proceed with Option A and begin implementation on the dev branch.
Please incorporate the following minor refinements:

* Ensure AI budget reservations and consumption accounting are atomic and safe under concurrent requests.
* Enforce a total input-token limit covering system instructions, conversation history, user input, and tool results.
* Reconcile reserved neuron consumption against actual usage and safely release unused reservations.
* Ensure model evaluation accounts for existing daily Workers AI consumption. Run evaluation on a separate day if necessary.
* Require explicit user confirmation before an AI agent marks an incident as resolved. Incident text alone must never authorize a status change.
* Verify Secure cookie behavior on localhost without weakening production security requirements.
* Define an incident data retention policy and provide a mechanism for users to delete their incident history.
* Ensure the application fails gracefully when usage limits are reached.
* Preserve the model evaluation methodology, measured results, limitations, and architectural decisions in the project documentation.

All previously established requirements remain unchanged:

* Cloudflare Free plan.
* Zero additional infrastructure cost target.
* Local development exclusively on 127.0.0.1.
* Private GitHub repository.
* Development exclusively on dev.
* Main branch remains unchanged.
* No public deployments or preview URLs.
* No DNS modifications.
* No sensitive information in source code, Git history, logs, or prompt history.
* Incremental commits with testing, validation, and secret scanning.
* No paid services without my explicit approval.

Record this approval in the sanitized AI-assisted development prompt history.
Proceed with Phase 2 implementation without expanding the project scope unnecessarily. If any significant architectural, security, or cost-related decision arises, consult me before proceeding.

## AI response summary

Phase 2 is delivered in small commits on `dev`. The first adds the signed anonymous session cookie, the request guard (session ownership of agent names, routable classes, same-origin checks) and their tests. The refinements are scheduled into the later commits: atomic budget accounting and the input-token cap with the usage budgets, resolve confirmation with the incident tools, and retention and deletion with the incident data model.
