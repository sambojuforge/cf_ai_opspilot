# Prompt: Final two-repository security and publication strategy

| Field | Value |
|---|---|
| Date | 2026-12-10, 3:07 PM US Central |
| Phase | 6 |
| AI tool | Claude (Claude Code in a Claude project) |
| Redactions | Three hostnames in section 4, replaced with `[REDACTED — PRODUCTION URL]`, `[REDACTED — PERSONAL DOMAIN]` and `[REDACTED — WORKERS.DEV SUBDOMAIN]`. Added 2026-12-11: the development repository identifier (sections 1 and 5, including the deployment-guard requirement), as [REDACTED — PRIVATE REPOSITORY], and the personal monthly cost target, as [REDACTED — PERSONAL FINANCIAL TARGET]. |

**Context:** the owner's final decision after prompt entry 29.

## Prompt (verbatim, with documented redactions)

OpsPilot AI — Final Two-Repository Security and Publication Strategy
After evaluating both the single-repository and two-repository approaches, I have decided to proceed with two repositories.
Although maintaining a single repository would be simpler, I prefer stronger separation between public application source code and private production operations, even if it introduces some additional maintenance effort.
My priorities are security, infrastructure confidentiality, controlled production deployment, protection of hosted AI resources and minimizing unnecessary public exposure.
This is my final repository architecture decision and supersedes the previously proposed single-repository strategy.
1. Private development and production repository
Retain the existing repository:
[REDACTED — PRIVATE REPOSITORY]
This repository will remain private and serve as the primary source of truth for OpsPilot AI.
It will contain and manage:

* Primary application development.
* Existing dev and main branches.
* Production CI/CD workflows.
* Production deployment management.
* Protected GitHub Actions secrets.
* Private operational documentation.
* Internal development records.
* Historical pull requests.
* Original private Claude session references.
* Future application maintenance and development.

Do not rename, delete or make this repository public.
Keep actual credentials in appropriate secret management systems, never in committed source code or documentation.
2. Independent public repository
Create a new independent repository:
sambojuforge/cf_ai_opspilot
Initially create this repository as private for final validation.
Do not create it as a fork of the existing repository.
Do not transfer historical pull requests, GitHub-managed PR references, historical workflow logs, artifacts, repository secrets or production environment settings.
Transfer only explicitly verified and sanitized Git branches and relevant history.
Do not perform an unrestricted mirror push.
Preserve authentic development history, commit authors, timestamps, AI co-author attribution, licensing and the actual sanitized AI prompt history.
3. Public repository content
The public repository must provide a complete and independently reproducible version of OpsPilot AI.
Include:

* Complete application source code.
* Professional README.
* Project objectives and problem statement.
* Cloudflare assignment requirement mapping.
* Architecture diagrams and documentation.
* Technology stack.
* Engineering decisions and tradeoffs.
* Security architecture and standards.
* Threat model.
* Financial governance design.
* Automated tests.
* Actual evaluation results.
* Local installation instructions.
* Independent mock execution.
* Independent live execution using the reviewer's own Cloudflare account.
* Generic deployment instructions.
* Sanitized AI prompt history.
* Application screenshots.
* Recorded demonstration.
* Known limitations.
* Licensing and attribution.

The public repository must be sufficient for Cloudflare reviewers to independently understand, evaluate, build and run the application.
4. Strict public information disclosure restrictions
Unlike the proposed single-repository strategy, I do not accept historical domain disclosure in the new public repository.
Ensure the following domain names are absent from the public repository and its reachable history:

* [REDACTED — PRODUCTION URL]
* [REDACTED — PERSONAL DOMAIN]
* [REDACTED — WORKERS.DEV SUBDOMAIN]

Preserve legitimate references to my public portfolio website, samboju.com, and previously approved public diagnostic targets.
Do not expose:

* Production application URL.
* Unpublished business domains.
* Cloudflare account identifiers.
* Cloudflare API tokens.
* Production session secrets.
* Actual secret environment variable values.
* Local .dev.vars contents.
* GitHub Actions secret values.
* Administrative credentials.
* Private operational configuration.
* Private Claude session URLs.
* Sensitive production logs.
* User session data.
* Personal information.
* Other information that could compromise my infrastructure or hosted AI resources.

Review source code, documentation, prompt history, commit messages, branches, tags, screenshots, recorded demonstrations, workflow files, build outputs and repository metadata.
Use meaningful placeholders for production-specific information.
Do not fabricate or replace the authentic AI prompt history. Redact only information that should not be publicly disclosed.
5. Production deployment isolation
The existing private repository must remain the only repository authorized to deploy to my existing Cloudflare production environment.
Retain the existing manual deployment workflow in the private repository.
Verify that the deployment guard restricts production deployment to:
[REDACTED — PRIVATE REPOSITORY]
The public repository must not have access to my production deployment credentials, Cloudflare account or production environment.
Do not configure production GitHub Actions secrets in the public repository.
The public repository may contain generic deployment instructions or an independently usable deployment example that requires reviewers to supply their own Cloudflare credentials.
Ensure that no public workflow can deploy to my existing production environment.
Use least-privilege GitHub Actions permissions.
Do not allow untrusted public contributions to automatically flow into the private repository or production deployment pipeline.
6. Production website visibility
The existing production application remains live at the approved custom domain.
Continue treating it as an unlisted public demonstration.
The actual production URL will be provided directly to the Cloudflare recruiting team through my job application and subsequent recruiter communication if necessary.
Do not advertise the actual production URL in:

* Public README.
* Public source code.
* Public configuration files.
* Public deployment instructions.
* Public Git history.
* Public prompt history.
* Public screenshots.
* Public recorded demonstrations.
* Repository metadata.
* Personal portfolio.

The public README should explain that a working production demonstration is available and that the URL is provided separately to the Cloudflare recruiting team.
Do not imply that an unlisted website is private or access-controlled.
7. Financial and operational protection
Retain all existing production safeguards:

* Global daily AI allowance of 7,000 Neurons.
* Monthly AI allowance of 90,000 Neurons.
* Per-session quotas.
* Per-turn resource limits.
* Atomic budget reservation and reconciliation.
* Fail-closed enforcement.
* Workers and Durable Objects spending controls.
* Account-wide budget alerts.
* Emergency kill switch.
* Graceful degradation.
* Simulated demonstration.
* Secure session management.
* Disabled workers.dev application endpoint.
* Disabled preview URLs.
* Existing noindex and HTTPS controls.

Our overall monthly financial target remains [REDACTED — PERSONAL FINANCIAL TARGET].
Do not introduce additional paid services or subscriptions.
Publishing the public repository must not grant access to my Cloudflare account or allow reviewers to consume my hosted AI resources through local execution.
Local mock mode must consume no live AI resources.
Local live mode must use the reviewer's own Cloudflare account.
8. Private and public repository maintenance workflow
We will maintain one primary application codebase.
The private repository remains the authoritative development repository.
The public repository acts as a sanitized release distribution of the project.
Do not establish two independent development codebases.
Do not automatically synchronize all private commits into the public repository.
For future public releases:

1. Identify the approved private release.
2. Prepare the sanitized public version.
3. Remove production-specific and confidential information.
4. Verify source integrity.
5. Run automated tests.
6. Run secret scanning.
7. Search for restricted domain references.
8. Review Git history and metadata.
9. Publish only after approval.

Document this workflow concisely.
A controlled release-export automation may be considered after the Cloudflare application is submitted. Do not delay the current submission by building unnecessary automation.
9. Final security and publication verification
Before requesting approval to make the new repository public, verify:

* The new repository is independent and not a fork.
* No historical pull request references were transferred.
* No old unsanitized Git references were transferred.
* All reachable Git history is sanitized.
* All restricted domain searches return zero matches.
* Private Claude session URL searches return zero matches.
* Gitleaks passes.
* All relevant automated tests pass.
* Formatting, lint and type checks pass.
* Production build checks pass.
* No production secrets are configured.
* Public workflow permissions are appropriately restricted.
* Local mock execution works without credentials.
* Local live execution is independently reproducible.
* README and architecture documentation are accurate.
* Actual AI prompt history is preserved and sanitized.
* Licensing and attribution are preserved.
* Screenshots and recorded demonstrations contain no restricted information.
* The existing production application remains operational and unaffected.

Update the public-readiness review to document the resolution of F1, F5, F6 and F7.
If any confidential information is discovered, stop publication and report the findings.
10. Approval and execution
I approve the two-repository preparation strategy.
Proceed with the previously proposed preparation changes where they remain consistent with this final decision.
Review the pending commands before execution and adjust them if necessary.
Guide me through the required Git and GitHub operations step by step.
Do not:

* Rename the private repository.
* Make the private repository public.
* Trigger another production deployment.
* Modify Cloudflare DNS.
* Modify production secrets.
* Modify production operating modes.
* Increase financial limits.
* Introduce additional paid services.
* Make the new repository public without my explicit approval.

After preparing the new repository, provide a concise final verification report.
Then proceed with the demonstration video and Cloudflare application submission preparation.
Our primary objective remains submitting a high-quality Cloudflare job application as soon as possible.
We have finalized the repository architecture. Do not revisit this decision unless a genuine technical blocker is identified.

## Editorial notes (added 2026-12-11)

- This is the authoritative repository architecture decision.
- Section 3 asks for a recorded demonstration and section 10 for the demonstration video; entry 31 removed both from scope one minute later.
- Numeric Neuron, message, step and per-turn limits are application configuration defaults that the repository publishes (README, `src/limits.ts`, `docs/COSTS.md`), so they are kept as written. They are not account billing settings.
