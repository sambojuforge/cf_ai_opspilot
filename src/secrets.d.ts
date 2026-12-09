// Secrets are not in wrangler.jsonc, so `wrangler types` does not see them.
// Local: .dev.vars (git-ignored). Production: `wrangler secret put`.
interface Env {
  SESSION_SECRET?: string;
}
