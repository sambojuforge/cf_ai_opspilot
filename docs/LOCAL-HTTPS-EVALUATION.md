# Local HTTPS for development: evaluation

| Field        | Value                                                                                    |
| ------------ | ---------------------------------------------------------------------------------------- |
| Status       | Evaluated, **not implemented**. Needs the owner's approval before anything is installed. |
| Date         | 2026-12-09                                                                               |
| Requested in | Prompt entry 10                                                                          |

## Problem

The session cookie is `__Host-opspilot_session` with `Secure`, `HttpOnly` and `SameSite=Strict`. On `http://127.0.0.1:5173`, Chrome stores it and Safari does not ([WebKit bug 231035](https://bugs.webkit.org/show_bug.cgi?id=231035), closed as a duplicate of [218980](https://bugs.webkit.org/show_bug.cgi?id=218980), loopback not treated as a secure context). In Safari the chat WebSocket is refused with 401 and the UI shows "Disconnected". Current decision: develop in Chrome, keep every cookie attribute, no non-Secure fallback.

## Option evaluated: mkcert with Vite `server.https`

[mkcert](https://github.com/FiloSottile/mkcert) creates a local certificate authority (CA), adds it to the macOS system trust store, and issues certificates signed by it. Vite's `server.https` takes the certificate and key and serves the dev server over TLS and HTTP/2 ([Vite server options](https://vite.dev/config/server-options)).

Outline only (not applied):

1. `brew install mkcert`, then `mkcert -install` (one-time, adds the local CA to the system trust store).
2. `mkcert -cert-file .certs/dev-cert.pem -key-file .certs/dev-key.pem 127.0.0.1` inside the repository. `.certs/` would be added to `.gitignore`; `*.pem` and `*.key` are already ignored.
3. `vite.config.ts`: `server.https` reads those two files only when they exist, so CI and other machines are unaffected. `host` stays `127.0.0.1`.

## Findings against the requested goals

| Goal                                     | Result                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Test both Safari and Chrome locally      | **Likely yes.** Both use the macOS system trust store, so both should trust the mkcert certificate, and a Secure cookie over a trusted HTTPS origin is stored normally. Firefox would also need `nss`. To be confirmed in a spike.                                                                                                                                                                                                                                                                                                                                                            |
| Keep `Secure` and `__Host-`              | **Yes.** No cookie change. `__Host-` needs Secure, `Path=/` and no `Domain`, all of which already hold.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Secure WebSockets (`wss://`)             | **Partly. Blocker found.** The Cloudflare Vite plugin (v1.72.1, source reviewed 2026-12-09) builds the URL for WebSocket upgrades with `x-forwarded-proto` or a default of `http:`, while normal requests use the socket's TLS state. Over HTTPS the Worker would see `http://127.0.0.1:5173` for the upgrade while the browser sends `Origin: https://127.0.0.1:5173`, so our same-origin check would refuse the chat WebSocket with 403. This must be solved without loosening the origin check (for example, an upstream fix in the plugin) before local HTTPS is useful. Not tested live. |
| Better dev/production parity             | **Yes.** HTTPS, Secure cookies and `wss://` would match production behaviour, including Safari.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Bind only to 127.0.0.1                   | **Yes.** `server.host` is unchanged; the certificate names only `127.0.0.1`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| No public deployment, DNS change or cost | **Yes.** mkcert is free and open source and works entirely on the Mac. No Cloudflare change.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

## Risks and controls

- **The local CA private key (`rootCA-key.pem`) is the main risk.** mkcert's own documentation warns that it "gives complete power to intercept secure requests from your machine". It lives in the user's application data folder (`mkcert -CAROOT`), outside the repository. It must never be copied into the repository, shared, or pasted into prompts or logs.
- The leaf certificate key (`.certs/dev-key.pem`) is local-only. It is git-ignored (`*.pem`, `*.key`, and `.certs/`), blocked by the Gitleaks pre-commit hook, and never referenced in prompt history.
- `mkcert -install` changes the system trust store. That is a global machine change and needs the owner's approval. `mkcert -uninstall` removes the CA.
- Certificates are never used in CI or production. Production TLS is Cloudflare's edge certificate.

## Recommendation

Revisit after the Phase 2 MVP. Before adopting local HTTPS, run a short spike: check whether the plugin's WebSocket scheme issue still exists in the version installed then, report it upstream if it does, and confirm Safari and Chrome both connect. Until then, Chrome stays the local development browser and Safari is verified over HTTPS.
