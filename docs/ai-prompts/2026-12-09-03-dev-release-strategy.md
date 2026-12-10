# Prompt: Revised development, Git branching and deployment strategy

| Field | Value |
|---|---|
| Date | 2026-12-09 |
| Phase | 1, Foundation |
| AI tool | Claude (Claude Code in a Claude project) |
| Redactions | The production URL, as [REDACTED — PRODUCTION URL], because the app is unlisted (prompt entry 23). |

## Prompt (verbatim)

Revised Development, Git Branching and Deployment Strategy — OpsPilot AI
I have decided to follow a conventional DevOps development and production release lifecycle for OpsPilot AI instead of deploying an unfinished application behind Cloudflare Access.
Please update our architecture, development roadmap, Git workflow, environment configuration, and CI/CD strategy accordingly.
1. Git branching strategy
Maintain two primary branches:

* dev: Active development, integration, experimentation, and testing.
* main: Stable, reviewed, production-ready code.

All application development must occur on the dev branch or temporary feature branches originating from dev.
Do not commit development changes directly to main.
Keep the GitHub repository private throughout initial development.
Use meaningful incremental commits.
Changes must be reviewed and validated before being merged from dev into main.
2. Local development environment
The dev branch must run exclusively on my local Apple Silicon MacBook during initial development.
Requirements:

* Run the frontend and backend using the appropriate Cloudflare-supported local development tooling.
* Use localhost or 127.0.0.1.
* Bind development servers to the loopback interface only.
* Do not bind development services to 0.0.0.0 unless explicitly approved.
* Do not expose development servers through public tunnels.
* Do not create public development URLs.
* Do not create public preview deployments.
* Do not deploy the dev branch to Cloudflare.
* Do not create a public development subdomain.
* Keep local development data separate from production data.
* Keep local credentials and configuration outside Git.
* Use synthetic incident data and authorized diagnostic endpoints.

Verify the correct local development ports based on the selected Cloudflare starter and Wrangler configuration.
Provide a simple command, preferably npm run dev, to start the complete local application.
3. Cloudflare service integration during local development
Evaluate how Cloudflare Workers AI, Agents SDK, Durable Objects, and other required services can be used during local development.
Prefer local emulation where supported.
If Workers AI requires a remote binding to Cloudflare, configure it so that the application itself remains accessible only through localhost.
Explain the distinction between:

* Local application execution.
* Local service emulation.
* Remote Cloudflare service bindings.
* Remote development execution.
* Public Worker deployment.

Do not assume that using a remote AI binding requires publicly deploying the application.
Verify current official Cloudflare documentation before selecting the development approach.
Explain any remote service usage, associated costs, data transmission, and authentication requirements.
Do not enable paid services without my approval.
4. Production environment
The production application will eventually be hosted at:
[REDACTED — PRODUCTION URL]
The main branch will be the source of truth for production deployments.
Production requirements:

* Cloudflare-native hosting.
* Production-specific configuration.
* Production-specific Durable Objects and persistent state.
* Secure Cloudflare secret management.
* Appropriate rate limits.
* AI usage and cost safeguards.
* Restricted diagnostic targets.
* Session isolation.
* Structured logging.
* Secure error handling.
* No unnecessary starter functionality.
* No unrestricted MCP server connectivity.
* No unintended alternative public endpoints.

Do not deploy the initial production application until I explicitly approve the release.
Do not configure or activate the custom domain until the application is ready for production deployment and I approve the DNS changes.
5. Existing domain protection
My existing professional portfolio is hosted at:
https://samboju.com
Do not modify, migrate, disrupt, or replace the existing website, hosting infrastructure, DNS configuration, nameservers, email configuration, or unrelated subdomains.
Only configure [REDACTED — PRODUCTION URL] when the production deployment is approved.
Review the existing DNS architecture and Cloudflare custom-domain requirements before making changes.
If configuring the custom domain requires broader DNS changes, stop and explain the implications before proceeding.
6. CI/CD pipeline
Use GitHub Actions as the preferred CI/CD mechanism.
Configure separate CI and production deployment workflows.
Continuous integration should run for:

* Pushes to dev.
* Pull requests targeting main.
* Pushes or approved merges to main.

CI checks should include:

* Reproducible dependency installation.
* Type checking.
* Linting.
* Formatting validation.
* Unit tests.
* Integration tests.
* Application build.
* Secret scanning.
* Dependency vulnerability checks where appropriate.
* Security validation.

The dev branch must never trigger a public Cloudflare deployment.
Pull requests must never trigger publicly accessible preview deployments.
Production deployment must occur only from main, after all required checks pass and the initial production release has been explicitly approved.
Use GitHub environment protection and branch protection where supported by my repository plan.
Prevent deployment credentials from being accessed by untrusted workflows or pull requests.
Use least-privilege Cloudflare deployment credentials.
Do not configure multiple competing automatic deployment mechanisms. If GitHub Actions manages deployments, ensure Cloudflare's native Git integration does not independently deploy dev or pull requests.
7. Production release workflow
Follow this release process:

1. Develop features locally on dev.
2. Test the application on localhost.
3. Commit and push reviewed changes to the private GitHub repository.
4. Execute CI validation.
5. Create a pull request from dev to main.
6. Review source code, tests, documentation, and security findings.
7. Confirm that all required checks pass.
8. Obtain my approval before merging.
9. Merge approved changes into main.
10. Deploy the approved main revision to Cloudflare through the production deployment workflow.
11. Perform production smoke tests.
12. Verify the application at [REDACTED — PRODUCTION URL].
13. Monitor application errors and AI usage.
14. Maintain a documented rollback procedure.

The first production deployment must remain manually controlled until I explicitly approve public launch.
Subsequent approved merges into main may trigger automated production deployments once we have validated the release process.
8. Security and privacy
All previously established security policies remain mandatory.
Treat the private repository as if it will eventually become public.
Do not commit sensitive information, credentials, private configuration, personal information, or confidential employer information.
Preserve actual AI-assisted development prompt history with appropriate sensitive information redaction.
Run secret detection before every commit and push.
Keep development and production credentials and state isolated.
Disable or independently protect workers.dev endpoints and preview URLs when production is deployed.
Verify that no alternative endpoint bypasses application security controls.
Do not expose local development services to my local network or the public internet.
9. Cloudflare Access
Cloudflare Access is not required for the initial local-only development environment.
Do not configure Cloudflare Access at this stage.
We may reconsider Cloudflare Access later if we decide to introduce a private cloud-hosted staging environment.
Avoid unnecessary services and configuration that do not contribute to the current MVP.
10. Documentation
Update the project documentation to reflect this revised strategy.
Document:

* Git branching strategy.
* Local development workflow.
* Cloudflare local and remote binding configuration.
* Environment isolation.
* CI/CD architecture.
* Production deployment workflow.
* Secret management.
* DNS and custom-domain configuration.
* Security controls.
* Release approval process.
* Production rollback process.
* Known limitations.

Include a Mermaid diagram illustrating the complete development-to-production lifecycle.
11. Immediate actions
Before continuing:

1. Review and confirm this revised development strategy.
2. Verify the current Git branch and repository status.
3. Ensure the repository remains private.
4. Create or configure the dev branch if necessary.
5. Preserve main as the stable production branch.
6. Verify the supported Cloudflare local development architecture.
7. Explain which services can be emulated locally and which require remote bindings.
8. Confirm that local development servers bind exclusively to the loopback interface.
9. Update the architecture decision records.
10. Update the development roadmap.
11. Propose the CI/CD workflow configuration.
12. Record this instruction in the sanitized AI development prompt history.
13. Identify any remaining decisions requiring my approval.

Do not deploy the application publicly, configure Cloudflare Access, modify DNS, enable paid services, or change repository visibility without my explicit approval.
The goal is to develop and test OpsPilot AI privately on my MacBook and release only stable, secure, reviewed code to [REDACTED — PRODUCTION URL] through a professional CI/CD pipeline.

## AI response summary

- Verified in Cloudflare docs that Durable Objects, SQLite storage and the Rate Limiting binding run locally, and that Workers AI has no local simulator and needs a remote binding.
- Confirmed from the Wrangler source that remote bindings use a token-gated proxy session, not a deployment of the app.
- Checked GitHub plan limits for environments on private repositories.
- Bound the Vite dev server to 127.0.0.1.
- Wrote `docs/DEVELOPMENT-WORKFLOW.md`, `docs/DESIGN-DECISIONS.md` and `docs/ROADMAP.md`.

## Validation
Recorded in the commit that adds these files. The loopback binding is verified with `lsof` after `npm run dev`.
