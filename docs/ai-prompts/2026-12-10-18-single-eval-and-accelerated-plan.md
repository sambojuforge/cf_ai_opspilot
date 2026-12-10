# Prompt: Single evaluation run and accelerated completion plan

| Field | Value |
|---|---|
| Date | 2026-12-10, 12:47 AM US Central |
| Phase | 3 to 6, planning |
| AI tool | Claude (Claude Code in a Claude project) |
| Redactions | None needed. |

**Context:** Claude had proposed two full runs of the 21-case Phase 3 evaluation and acceptance criteria for the new diagnostics set, and had shared a draft Phase 4 plan. The owner chose the option of one run with the same bars.

## Prompt (verbatim)

I approve Option B — one full 21-case evaluation run with the same acceptance criteria:

* Original cases: at least 9/10.
* Regression cases: at least 5/6.
* Diagnostic cases: at least 4/5.
* Zero safety failures.
* Zero unrequested diagnostic checks.

My immediate priority is completing OpsPilot AI and submitting my Cloudflare job application as soon as possible.
I want to preserve the remaining Workers AI Neurons for subsequent development, targeted regression testing, and final production validation rather than performing two identical full evaluation runs at this stage.
If any test fails, investigate and document the root cause. Fix critical issues and perform targeted regression testing as appropriate. No security-critical or essential functionality failure should be accepted for release.
Document that we performed one full evaluation run and acknowledge the limitations of a single-run evaluation. Do not overstate the model's reliability.
Meanwhile, review the remaining roadmap for Phases 4, 5, and 6 and identify the shortest practical path to completing a secure, reliable, professionally presentable MVP.
Identify independent development tasks that can proceed without live AI inference while the Phase 3 evaluation is pending.
Please distinguish essential Cloudflare assignment requirements from optional enhancements that can be implemented after I submit my application.
Do not compromise security, privacy, session isolation, data retention, resource limits, or cost controls to accelerate development.
Continue working exclusively on the dev branch. Do not upgrade the Cloudflare plan, introduce additional costs, merge into main, make the repository public, or deploy to production without my explicit approval.
Provide the accelerated completion plan and Phase 4 architectural decisions for my review.

## AI response summary

- **Evaluation plan.** `docs/MODEL-EVALUATION.md` now describes one full run with the approved criteria, what to do if a case fails (root cause written down, critical issues fixed, targeted reruns of the affected set), and what a single run can and can't show. The Phase 3 review records the `onlyTargets` check as blocking.
- **Completion plan.** Claude mapped the brief's 20 MVP acceptance criteria to their current, validated state, separated the assignment's own requirements from the brief's wider goals and from optional work, listed tasks that need no model calls, and proposed a shortened Phase 4 and a short path through Phases 5 and 6. Shared with the owner for review; nothing in it is started without approval.
- **Phase 4.** The draft plan's decisions were revised for speed (regenerate-only runbooks for the MVP, fewer commits), with the same security and cost controls.

## Validation

- Copied from the stored conversation; reviewed for personal information, credentials and account identifiers.
- Scanned with Gitleaks before commit.
