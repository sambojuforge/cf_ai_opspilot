/**
 * Request checks that run in the Worker before anything reaches a Durable Object.
 */

/** Agent classes that browsers may reach. Internal Durable Objects are never listed. */
export const ROUTABLE_AGENTS = new Set(["IncidentAgent"]);

/** Incident ids are "inc-" plus 16 hex characters (see incidents.ts). */
const INSTANCE_PATTERN = /^inc-[0-9a-f]{16}$/;

/** Agent instance names are "<sessionId>:<instanceId>", built from the verified cookie. */
export function agentName(sessionId: string, instanceId: string): string {
  return `${sessionId}:${instanceId}`;
}

/**
 * Allows a request to an agent only if the class is routable and the instance
 * belongs to the caller's session. Returns a reason when it refuses.
 */
export function authorizeAgent(
  sessionId: string,
  className: string,
  name: string
): { ok: true; instanceId: string } | { ok: false; reason: string } {
  if (!ROUTABLE_AGENTS.has(className)) return { ok: false, reason: "class" };
  const prefix = `${sessionId}:`;
  if (!name.startsWith(prefix)) return { ok: false, reason: "owner" };
  const instanceId = name.slice(prefix.length);
  if (!INSTANCE_PATTERN.test(instanceId)) return { ok: false, reason: "name" };
  return { ok: true, instanceId };
}

/**
 * Same-origin check for state-changing requests and WebSocket upgrades.
 * Browsers always send Origin on these; a missing or foreign Origin is refused.
 */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("Origin");
  return origin !== null && origin === new URL(request.url).origin;
}

export function needsOriginCheck(request: Request): boolean {
  const upgrade = request.headers.get("Upgrade")?.toLowerCase() === "websocket";
  return upgrade || !["GET", "HEAD", "OPTIONS"].includes(request.method);
}
