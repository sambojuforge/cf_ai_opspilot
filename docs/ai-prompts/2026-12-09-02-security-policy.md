# Prompt: Mandatory security policy

| Field | Value |
|---|---|
| Date | 2026-12-09 |
| Phase | 1, Foundation (before the first push) |
| AI tool | Claude (Claude Code in a Claude project) |
| Redactions | None needed |

**Context:** The owner first sent a truncated copy of this policy, then the complete version below. Only the complete version is recorded.

## Prompt (verbatim)

Mandatory Security Policy — OpsPilot AI
Before proceeding with repository creation, development, configuration, testing, or deployment, establish and enforce the following security and privacy requirements throughout the entire OpsPilot AI project lifecycle.
The GitHub repository will initially be private but is intended to become public upon completion for my Cloudflare job application and professional portfolio.
Therefore, treat this repository as a public open-source repository from the first commit, regardless of its current visibility.
These requirements are mandatory and take precedence over development convenience.
1. Zero-secret repository policy
Under no circumstances should you store, commit, stage, push, or expose sensitive information in the repository.
This includes, but is not limited to:

* Cloudflare API tokens.
* Cloudflare Global API keys.
* Cloudflare authentication credentials.
* Cloudflare account and zone identifiers where disclosure is unnecessary.
* GitHub personal access tokens.
* GitHub authentication credentials.
* SSH private keys.
* AWS access keys and secret access keys.
* AWS session tokens.
* AWS account identifiers where disclosure is unnecessary.
* Azure credentials and service principal secrets.
* Google Cloud credentials and service account keys.
* OpenAI API keys.
* Anthropic API keys.
* Third-party API credentials.
* Database usernames and passwords.
* Database connection strings containing credentials.
* OAuth client secrets.
* JWT signing keys.
* Encryption keys.
* Session secrets.
* Webhook secrets.
* Authentication cookies.
* Bearer tokens.
* TLS private keys.
* Passwords.
* Recovery codes.
* Personal access credentials.
* Any other authentication or authorization material.

Never hardcode credentials in source code, configuration files, scripts, tests, documentation, examples, or deployment manifests.
Never use real credentials as sample values.
Use clearly identifiable placeholders in example configuration files.
2. Personal information protection
Do not store unnecessary personal or sensitive information in the repository, including:

* Personal email addresses unless explicitly approved for public use.
* Personal telephone numbers.
* Residential addresses.
* Dates of birth.
* Passport information.
* Immigration documents or identifiers.
* Financial information.
* Payment information.
* Family information.
* Personal identification numbers.
* Private correspondence.
* Resume documents.
* Job application correspondence.
* Confidential interview information.
* Local machine usernames or identifying filesystem paths.
* Personal browser profiles.
* Private account information.

My professional name, approved public portfolio URL, public GitHub username, and explicitly approved professional branding may be included where appropriate.
Do not copy my entire Claude Project knowledge, personal profile, resume, or conversation history into the repository.
Only include information necessary for the project's technical implementation and documentation.
Ask for my approval before publishing any additional personal information.
3. Previous employer confidentiality
Do not include any confidential or proprietary information from my current or previous employers, clients, or professional engagements.
This includes:

* Internal infrastructure diagrams.
* Internal hostnames.
* Internal IP addresses.
* Production logs.
* Customer information.
* Internal application names.
* Proprietary source code.
* Internal incident reports.
* Internal monitoring dashboards.
* Confidential architecture documents.
* Internal runbooks.
* Internal API endpoints.
* Employer-specific credentials.
* Nonpublic operational procedures.
* Confidential business information.

All incident examples, diagnostic fixtures, logs, infrastructure scenarios, and demonstration data must be independently created, synthetic, or obtained from appropriately authorized public sources.
Do not use actual employer production incidents or internal data as demonstration material.
4. Secret management
Use appropriate platform-native secret management mechanisms.
For Cloudflare:

* Use Wrangler secrets or the currently recommended Cloudflare secret-management mechanism.
* Use Workers bindings for supported Cloudflare services.
* Use local development secret files only when necessary.
* Keep production secrets separate from development configuration.
* Use least-privilege Cloudflare API tokens.
* Avoid Global API keys.
* Prefer native authentication and bindings over manually managed credentials.

For GitHub:

* Use GitHub Actions secrets for confidential CI/CD credentials.
* Use GitHub Actions variables only for genuinely non-sensitive configuration.
* Apply least-privilege workflow permissions.
* Prefer short-lived credentials where supported.
* Never expose secrets in workflow output.
* Never store credentials directly in GitHub Actions YAML files.

For local development:

* Use environment variables, securely stored local configuration, or approved credential managers.
* Use existing authenticated CLI sessions where appropriate.
* Do not request that I paste real credentials into Claude conversations.
* Do not read or print existing credential files unless absolutely necessary and explicitly authorized.
* Never copy credentials from my local environment into project files.

Where possible, provide commands that allow me to enter credentials directly into a secure terminal prompt without exposing their values to Claude or command history.
5. Protect my existing development environment
Do not inspect, copy, modify, or expose unrelated sensitive files from my Mac.
Treat the following locations as restricted:

* ~/.ssh/
* ~/.aws/
* ~/.azure/
* ~/.config/gcloud/
* ~/.config/gh/
* ~/.kube/
* ~/.docker/
* ~/.npmrc
* ~/.git-credentials
* Shell history files.
* Browser profile directories.
* Password manager data.
* macOS Keychain.
* Other project directories.
* Personal documents and downloads.

Do not dump all environment variables using commands such as env or printenv.
Do not print complete credential files, authentication configuration files, or shell configuration files that may contain secrets.
When verifying authentication, use safe status commands that report authentication state without revealing credentials.
Do not modify my existing global Git, SSH, AWS, Azure, GCP, Kubernetes, or GitHub configuration without explicit approval.
Keep all project-specific development changes within the approved OpsPilot AI project directory.
6. Git ignore configuration
Before creating the first Git commit, create and validate a comprehensive project-specific .gitignore file.
Evaluate appropriate exclusions for:

* .env
* .env.*
* .dev.vars
* .dev.vars.*
* Local secret configuration files.
* Local authentication files.
* Private key files.
* Certificate private keys.
* Credential JSON files.
* Local database files.
* SQLite databases containing incident or user data.
* Database exports and backups.
* Debug logs.
* Application logs.
* Crash dumps.
* Temporary files.
* Local development caches.
* Wrangler local state.
* Local AI conversation exports.
* Private Claude configuration.
* Editor-specific local settings containing sensitive information.
* Operating system metadata.
* Dependency directories.
* Build artifacts where appropriate.

Preserve explicitly sanitized example files such as .env.example or .dev.vars.example when required.
Do not indiscriminately ignore legitimate source code, dependency lockfiles, public certificates, or required project configuration.
Verify that ignored secret files cannot accidentally be staged through the normal Git workflow.
Remember that adding a file to .gitignore does not remove it from Git history if it has already been committed.
7. Automated secret detection
Implement multiple layers of secret detection.
Evaluate and configure appropriate tools such as:

* Gitleaks.
* GitHub secret scanning.
* GitHub push protection, where available.
* Pre-commit hooks.
* CI/CD secret scanning.

Use current official documentation to verify tool versions, configuration formats, licensing, and availability.
The secret detection strategy should cover:

* Working directory files.
* Untracked project files, where appropriate.
* Staged changes.
* Tracked files.
* Git commit history.
* Documentation.
* AI prompt history.
* Configuration files.
* CI/CD workflows.
* Test fixtures.
* Generated artifacts intended for publication.

Configure scanners to redact detected secret values from output.
Do not print the actual secret when reporting a finding.
If a scanner detects a potential secret, report the affected file, location, category, and remediation recommendation without exposing the sensitive value.
Do not automatically suppress scanner findings or add broad allowlists merely to make security checks pass.
8. Git commit and push safety
Before every Git commit and push:

1. Review the files being staged.
2. Review the staged changes for sensitive information.
3. Execute the configured secret detection checks.
4. Verify that no local environment or credential files are included.
5. Verify that documentation and prompt history contain no confidential information.
6. Verify that generated artifacts do not contain sensitive data.
7. Stop the operation if a potential secret is detected.
8. Report the issue without displaying the sensitive value.
9. Resolve the issue before proceeding.

Avoid indiscriminate staging using git add . unless the entire change set has been reviewed and scanned.
Prefer explicitly staging intended files.
Do not bypass pre-commit hooks or secret scanning checks.
Do not use --no-verify to circumvent security controls.
Do not force-push, rewrite Git history, change repository visibility, or modify repository security settings without my approval.
9. AI prompt history security
Cloudflare requires actual AI-assisted development prompt history as part of the assignment.
Preserve relevant, genuine project development prompts while protecting confidential and personal information.
The prompt history must not contain:

* API tokens.
* Passwords.
* Authentication credentials.
* Private keys.
* Sensitive environment variables.
* Personal documents.
* Private account information.
* Confidential employer information.
* Sensitive terminal output.
* Unrelated personal conversations.
* Hidden AI system instructions.
* Unnecessary local machine information.

Do not automatically export or commit complete Claude conversations, Claude Code session logs, or raw AI interaction files.
Review each prompt-history entry before adding it to the repository.
Where a genuine development prompt contains sensitive information, replace only the sensitive portion with an explicit marker such as:
[REDACTED — API TOKEN]
[REDACTED — PERSONAL INFORMATION]
[REDACTED — CONFIDENTIAL CONFIGURATION]
Do not fabricate prompts or misrepresent the development history.
Maintain transparency by documenting that sensitive information has been redacted where necessary.
Keep the runtime application system prompt separate from the AI-assisted development prompt history.
Scan all prompt-history files before committing them.
10. Logging and terminal output
Never expose sensitive information through:

* Console output.
* Application logs.
* Debug logs.
* Error messages.
* Stack traces.
* CI/CD logs.
* Terminal transcripts.
* Screenshots.
* Diagnostic reports.
* AI-generated summaries.
* Documentation.

Implement appropriate redaction for:

* Authorization headers.
* Cookies.
* Set-Cookie headers.
* API keys.
* Session identifiers.
* Sensitive URL query parameters.
* Authentication tokens.
* Sensitive request and response bodies.

Do not enable shell tracing or verbose authentication debugging when it could expose credentials.
Do not log complete environment configurations.
Prefer structured logging containing operational metadata rather than sensitive payloads.
11. Application runtime security
The OpsPilot AI application itself must also protect user information.
Ensure that:

* Credentials remain on the server side.
* Secrets are never included in frontend JavaScript bundles.
* Secrets are never returned in API responses.
* Secrets are never sent to the LLM as part of its context.
* User sessions are isolated.
* Incident histories are not publicly accessible.
* User-provided logs are treated as potentially sensitive.
* Sensitive diagnostic data is redacted before storage or AI processing.
* Persistent storage contains only necessary information.
* Users can delete their incident data.
* Data retention behavior is documented.
* Public demonstration endpoints contain synthetic or explicitly authorized data.

Do not allow the AI agent to access environment secrets, credential files, arbitrary shell commands, or unrestricted network destinations.
Treat user input, diagnostic results, and externally retrieved content as untrusted data.
12. Cloudflare configuration security
Before creating or committing Wrangler configuration files:

* Review all configuration values.
* Separate public configuration from confidential configuration.
* Use supported bindings for Cloudflare-native services.
* Store sensitive values using supported secret mechanisms.
* Avoid unnecessarily publishing account-specific identifiers.
* Document configuration requirements using placeholders.
* Keep development and production environments appropriately separated.
* Verify that local secret files are excluded from Git.

Do not make assumptions about which Cloudflare configuration values are confidential.
Consult official Cloudflare documentation and explain any identifiers that must be included in public configuration.
Do not change DNS records, account settings, API permissions, billing settings, or production resources without my approval.
13. GitHub Actions security
Configure CI/CD workflows securely.
Requirements include:

* Explicit least-privilege workflow permissions.
* Secure handling of repository secrets.
* No secrets in workflow source code.
* No printing or debugging of secret values.
* Appropriate restrictions on workflows triggered by untrusted pull requests.
* Avoidance of unsafe pull_request_target patterns.
* Dependency integrity verification.
* Dependency vulnerability scanning where practical.
* Secret scanning before deployment.
* Secure deployment credentials.
* Trusted third-party GitHub Actions.
* Pinning third-party actions to immutable commit SHAs where practical.
* Appropriate retention settings for workflow logs and artifacts.

Do not allow untrusted contributions to access production deployment credentials.
14. Dependency and software supply chain security
Use reputable, maintained dependencies.
Before introducing a dependency:

* Verify that the package is legitimate.
* Check whether it is actively maintained.
* Review its purpose and necessity.
* Evaluate known vulnerabilities.
* Avoid unnecessary dependencies.
* Avoid suspicious or unverified packages.
* Review installation scripts where appropriate.
* Preserve dependency lockfiles.
* Use reproducible dependency installation commands.

Do not automatically execute unknown scripts downloaded from the internet.
Do not install packages or global tools unrelated to the project.
Configure Dependabot or another appropriate dependency monitoring mechanism where practical.
15. Sensitive information incident response
If sensitive information is accidentally exposed, staged, committed, or pushed:

1. Immediately stop further commits, pushes, and deployments.
2. Notify me without repeating or displaying the sensitive value.
3. Identify the affected file and exposure scope.
4. Determine whether the information exists in the working directory, staging area, local Git history, remote Git history, CI/CD logs, artifacts, or other locations.
5. Recommend immediate credential revocation or rotation where applicable.
6. Remove the sensitive information from active project files.
7. Determine whether Git history remediation is necessary.
8. Explain the proposed remediation before performing destructive operations.
9. Rescan the repository and relevant history.
10. Document the incident without including sensitive values.

Treat exposed credentials as potentially compromised, even if the repository is private.
Do not assume that deleting a file, adding it to .gitignore, or making the repository private is sufficient remediation.
Credential rotation or revocation must take priority over history cleanup when an actual credential has been exposed.
Do not rewrite history or force-push without my explicit approval.
16. Public repository readiness
Before changing the repository from private to public, conduct a comprehensive security and privacy review.
The review must include:

* All tracked source files.
* All branches intended for publication.
* All reachable Git commit history.
* Tags and releases.
* Documentation.
* AI prompt history.
* GitHub Actions workflows.
* CI/CD logs and artifacts.
* Repository issues and discussions.
* Screenshots.
* Test fixtures.
* Example configuration files.
* Generated files.
* Dependency configuration.
* Cloudflare deployment configuration.
* Public application configuration.
* Repository metadata.
* Personal information.
* Previous employer confidentiality.
* License selection.

Verify that no sensitive information is exposed.
Produce a security readiness report summarizing:

* Checks performed.
* Tools used.
* Actual scan results.
* Findings.
* Remediation completed.
* Remaining limitations.
* Manual review requirements.
* Recommendation on public release readiness.

Do not claim that the repository is completely secure merely because automated scans pass.
Automated secret scanning is an additional safeguard, not a replacement for manual review.
Do not change repository visibility until I explicitly approve the final security review.
17. Persistent project security instructions
Create or update a repository-level CLAUDE.md file containing the essential security requirements from this policy.
The CLAUDE.md file must instruct future Claude Code sessions to:

* Treat the repository as public.
* Never commit sensitive information.
* Respect local credential boundaries.
* Use approved secret-management mechanisms.
* Review and scan changes before commits and pushes.
* Sanitize AI prompt history.
* Avoid exposing previous employer information.
* Request approval for destructive or security-sensitive operations.
* Stop and report potential secret exposure.
* Never change repository visibility without approval.

Ensure the CLAUDE.md file itself contains no sensitive information.
Also create appropriate project security documentation, such as SECURITY.md, describing the repository's security practices and responsible vulnerability reporting.
Security documentation must accurately reflect implemented controls rather than merely proposed controls.
18. Immediate actions
Before continuing with application development:

1. Confirm that you understand and will follow this security policy.
2. Confirm the approved OpsPilot AI project directory.
3. Verify that the GitHub repository is private.
4. Review existing repository files without displaying sensitive values.
5. Create or validate the .gitignore file.
6. Create or update CLAUDE.md with persistent security instructions.
7. Recommend an appropriate secret scanning tool.
8. Configure pre-commit secret scanning.
9. Configure CI/CD secret scanning when the CI pipeline is established.
10. Verify safe local and production secret-management approaches.
11. Review the initial AI prompt history for sensitive information.
12. Perform a baseline secret scan of existing project files and Git history.
13. Report the actual findings without exposing any sensitive values.
14. Identify any additional security measures requiring my approval.

If you do not have the ability to execute or verify a particular step, state that limitation and provide the appropriate instructions for me to perform it.
Do not claim that a security control has been implemented or validated unless it has actually been implemented or validated.
Final governing principle
Security, privacy, confidentiality, and responsible engineering are non-negotiable requirements for OpsPilot AI.
The repository must be safe for eventual public release and professional review by Cloudflare hiring managers.
When uncertain whether information is sensitive, do not publish it. Ask for clarification or use a sanitized placeholder.
Apply this policy throughout every future development phase, not just during repository initialization.

## AI response summary

- Ran a baseline scan of all tracked files with detect-secrets: false positives only, in generated type documentation. The owner then ran Gitleaks 8.30.1 over the full history on their Mac: no leaks found.
- Hardened `.gitignore` and verified the ignore rules against 23 sample paths.
- Added `.gitleaks.toml` (default rules, no allowlists) and a pre-commit hook. The hook was verified: it refused a force-added `.env`.
- Added `CLAUDE.md` and `SECURITY.md`.
- At the owner's choice, switched commits to the GitHub noreply email, set in repository-local git config, and re-authored the unpushed scaffold commit.
- Created the private repository and pushed only after these checks.
