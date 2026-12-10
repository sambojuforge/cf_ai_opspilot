/**
 * Emergency kill switch (prompt entry 20). The operating mode comes from the
 * Worker variable OPSPILOT_MODE, which only someone with access to the
 * Cloudflare account can change (dashboard, Settings > Variables and
 * Secrets, or Wrangler). There is no admin endpoint and no dashboard in the
 * app. Changing the variable deploys a new version of the Worker's settings
 * without a code build, and running Durable Objects restart on the new
 * version, so open WebSockets are closed and reconnect under the new mode.
 *
 *   NORMAL       everything works within the usual limits
 *   AI_PAUSED    no model calls, so no diagnostics either; incidents,
 *                facts, status and reports (built by code) still work
 *   MAINTENANCE  every API and agent request gets a short 503; only the
 *                static page loads
 *
 * Fail closed: a missing or unknown value is treated as MAINTENANCE.
 */
export const OPS_MODES = ["NORMAL", "AI_PAUSED", "MAINTENANCE"] as const;
export type OpsMode = (typeof OPS_MODES)[number];

export function opsMode(value: unknown): OpsMode {
  return (OPS_MODES as readonly unknown[]).includes(value)
    ? (value as OpsMode)
    : "MAINTENANCE";
}

/** Model calls (and the diagnostics they start) are allowed. */
export const allowsAI = (mode: OpsMode): boolean => mode === "NORMAL";

/** API and agent requests are served at all. */
export const allowsDynamic = (mode: OpsMode): boolean => mode !== "MAINTENANCE";

export const AI_PAUSED_REPLY =
  "The AI assistant is paused by the operator, so it can't reply right now. You can still read this incident, update its status and facts, and generate a report.";

export const MAINTENANCE_REPLY =
  "OpsPilot AI is down for maintenance. Please try again later.";

/** Seconds a client is asked to wait before retrying in maintenance. */
export const MAINTENANCE_RETRY_AFTER_SECONDS = 300;
