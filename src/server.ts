import { getAgentByName, routeAgentRequest } from "agents";
import { MOCK_MODEL_KEY } from "./mock-model";
import {
  agentName,
  authorizeAgent,
  isSameOrigin,
  needsOriginCheck
} from "./guard";
import {
  deleteAllIncidents,
  deleteIncident,
  type DeletionPorts
} from "./deletion";
import { IncidentInputSchema, isIncidentId, newIncidentId } from "./incidents";
import { stripSessionHeaders, withSessionHeaders } from "./session-binding";
import {
  assertSecret,
  newSessionId,
  readCookie,
  SESSION_COOKIE_NAME,
  needsRefresh,
  type Session,
  sessionCookieHeader,
  sessionEndsAt,
  sessionExpiresAt,
  signSession,
  verifySession
} from "./session";
import { GLOBAL_LEDGER_NAME } from "./usage-ledger";
import {
  allowsAI,
  allowsDynamic,
  MAINTENANCE_RETRY_AFTER_SECONDS,
  opsMode
} from "./ops-mode";
import { nextUtcMidnight, type UsageSummary } from "./usage";
import {
  GLOBAL_DAILY_NEURONS,
  SESSION_DAILY_MESSAGES,
  SESSION_DAILY_NEURONS
} from "./limits";

export { IncidentAgent } from "./incident-agent";
export { SessionDirectory } from "./session-directory";
export { UsageLedger } from "./usage-ledger";

/** Largest accepted JSON body for incident creation, in bytes. */
const MAX_BODY_BYTES = 8_192;

const JSON_HEADERS = {
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
  // The app is unlisted (prompt entry 23); static assets get the same header
  // from public/_headers.
  "X-Robots-Tag": "noindex, nofollow"
};

function deny(status: number, error: string): Response {
  return Response.json({ error }, { status, headers: JSON_HEADERS });
}

export default {
  async fetch(request: Request, env: Env) {
    const secret = env.SESSION_SECRET;
    try {
      assertSecret(secret);
    } catch {
      // Fail closed without saying why.
      return deny(503, "unavailable");
    }

    const url = new URL(request.url);
    // Kill switch: in maintenance (or with an unreadable mode), no API or
    // agent work happens at all, before any cookie or storage is touched.
    if (!allowsDynamic(opsMode(env.OPSPILOT_MODE))) {
      return Response.json(
        { error: "maintenance" },
        {
          status: 503,
          headers: {
            ...JSON_HEADERS,
            "Retry-After": String(MAINTENANCE_RETRY_AFTER_SECONDS)
          }
        }
      );
    }
    const now = Math.floor(Date.now() / 1000);
    const cookie = readCookie(request, SESSION_COOKIE_NAME);
    const session = cookie ? await verifySession(cookie, secret, now) : null;

    if (needsOriginCheck(request) && !isSameOrigin(request)) {
      return deny(403, "forbidden");
    }

    if (url.pathname.startsWith("/agents/")) {
      if (!session) return deny(401, "no_session");
      const check = async (
        _req: Request,
        route: { className: string; name: string }
      ) => {
        const auth = authorizeAgent(session.id, route.className, route.name);
        if (!auth.ok) return deny(403, "forbidden");
        // The incident must exist in this session's own directory.
        const directory = await getAgentByName(
          env.SessionDirectory,
          session.id
        );
        return (await directory.has(auth.instanceId))
          ? undefined
          : deny(404, "not_found");
      };
      return (
        (await routeAgentRequest(stripSessionHeaders(request), env, {
          // WebSockets carry the session's expiry so the agent can close
          // them when it ends. Connecting never renews the session.
          onBeforeConnect: async (req, route) =>
            (await check(req, route)) ??
            withSessionHeaders(req, {
              expiresAt: sessionExpiresAt(session),
              endsAt: sessionEndsAt(session)
            }),
          onBeforeRequest: check
        })) ?? deny(404, "not_found")
      );
    }

    if (url.pathname === "/api/session") {
      if (request.method !== "GET") return deny(405, "method_not_allowed");
      const current: Session = session ?? {
        id: newSessionId(),
        createdAt: now,
        refreshedAt: now
      };
      const response = Response.json(
        {
          sessionId: current.id,
          expiresAt: new Date(sessionExpiresAt(current) * 1000).toISOString()
        },
        { headers: JSON_HEADERS }
      );
      return session
        ? withRefreshedCookie(response, session, secret, now)
        : withCookie(response, current, secret, now);
    }

    if (url.pathname === "/api/usage") {
      if (request.method !== "GET") return deny(405, "method_not_allowed");
      if (!session) return deny(401, "no_session");
      // Read-only, and not a renewal: the UI polls it after each reply.
      return Response.json(await usageSummary(env, session.id, now), {
        headers: JSON_HEADERS
      });
    }

    if (
      url.pathname === "/api/incidents" ||
      url.pathname.startsWith("/api/incidents/")
    ) {
      if (!session) return deny(401, "no_session");
      const response = await handleIncidents(
        request,
        env,
        session,
        url.pathname
      );
      return withRefreshedCookie(response, session, secret, now);
    }

    return deny(404, "not_found");
  }
} satisfies ExportedHandler<Env>;

/**
 * Incident API. Every operation acts only on the caller's own session,
 * taken from the verified cookie, never from the request.
 */
async function handleIncidents(
  request: Request,
  env: Env,
  session: Session,
  pathname: string
): Promise<Response> {
  const sessionId = session.id;
  const directory = await getAgentByName(env.SessionDirectory, sessionId);
  const incidentAgent = (id: string) =>
    getAgentByName(env.IncidentAgent, agentName(sessionId, id));
  const ports: DeletionPorts = {
    ids: () => directory.ids(),
    has: (id) => directory.has(id),
    purge: async (id) => (await incidentAgent(id)).purge(),
    remove: (id) => directory.remove(id)
  };

  if (pathname === "/api/incidents") {
    if (request.method === "GET") {
      return Response.json(
        { incidents: await directory.list() },
        { headers: JSON_HEADERS }
      );
    }

    if (request.method === "POST") {
      const body = await readJson(request);
      const parsed = IncidentInputSchema.safeParse(body);
      if (!parsed.success) return deny(400, "invalid_input");
      // A full session is refused before the app-wide counter is touched, so
      // one session can't use up the global daily cap with refused requests.
      if (!(await directory.hasRoom())) return deny(409, "incident_limit");
      const id = newIncidentId();
      const now = Math.floor(Date.now() / 1000);
      // The app-wide daily cap on new incidents, before anything is created.
      const admitted = await (
        await getAgentByName(env.UsageLedger, GLOBAL_LEDGER_NAME)
      ).admitIncident(now);
      if (!admitted.ok) return deny(429, "daily_incident_limit");
      const endsAt = sessionEndsAt(session);
      const added = await directory.add(
        {
          id,
          title: parsed.data.title,
          severity: parsed.data.severity,
          status: "investigating",
          updatedAt: now
        },
        endsAt
      );
      if (!added.ok) return deny(409, "incident_limit");
      try {
        const summary = await (
          await incidentAgent(id)
        ).initialize(parsed.data, endsAt);
        return Response.json(summary, { status: 201, headers: JSON_HEADERS });
      } catch {
        await directory.remove(id);
        return deny(500, "create_failed");
      }
    }

    if (request.method === "DELETE") {
      // Delete all of this session's incident history.
      const result = await deleteAllIncidents(ports);
      return result.failed.length === 0
        ? new Response(null, { status: 204, headers: JSON_HEADERS })
        : Response.json(
            { error: "partial_failure", remaining: result.failed.length },
            { status: 500, headers: JSON_HEADERS }
          );
    }

    return deny(405, "method_not_allowed");
  }

  const id = pathname.slice("/api/incidents/".length);
  if (!isIncidentId(id)) return deny(404, "not_found");
  if (request.method !== "DELETE") return deny(405, "method_not_allowed");
  // Idempotent: deleting an incident that is already gone also returns 204.
  await deleteIncident(ports, id);
  return new Response(null, { status: 204, headers: JSON_HEADERS });
}

/** Today's remaining budgets for the caller's session and the whole demo. */
async function usageSummary(
  env: Env,
  sessionId: string,
  now: number
): Promise<UsageSummary> {
  const [session, demoNeuronsLeft] = await Promise.all([
    (await getAgentByName(env.SessionDirectory, sessionId)).usageLeft(),
    (await getAgentByName(env.UsageLedger, GLOBAL_LEDGER_NAME)).remaining()
  ]);
  return {
    messagesLeft: session.messagesLeft,
    messagesPerDay: SESSION_DAILY_MESSAGES,
    sessionNeuronsLeft: session.neuronsLeft,
    sessionNeuronsPerDay: SESSION_DAILY_NEURONS,
    demoNeuronsLeft,
    demoNeuronsPerDay: GLOBAL_DAILY_NEURONS,
    resetsAt: nextUtcMidnight(now),
    mock: String(env.OPSPILOT_MODEL) === MOCK_MODEL_KEY,
    aiPaused: !allowsAI(opsMode(env.OPSPILOT_MODE))
  };
}

/** Reads a small JSON body; anything too large or malformed becomes null. */
async function readJson(request: Request): Promise<unknown> {
  if (!request.headers.get("Content-Type")?.startsWith("application/json"))
    return null;
  const declared = Number(request.headers.get("Content-Length") ?? "0");
  if (declared > MAX_BODY_BYTES) return null;
  const text = await request.text();
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

async function withCookie(
  response: Response,
  session: Session,
  secret: string,
  now: number
): Promise<Response> {
  const headers = new Headers(response.headers);
  headers.append(
    "Set-Cookie",
    sessionCookieHeader(await signSession(session, secret), session, now)
  );
  return new Response(response.body, { status: response.status, headers });
}

/** Rolling renewal: re-signs the cookie at most once a day, never past the absolute limit. */
function withRefreshedCookie(
  response: Response,
  session: Session,
  secret: string,
  now: number
): Promise<Response> | Response {
  return needsRefresh(session, now)
    ? withCookie(response, { ...session, refreshedAt: now }, secret, now)
    : response;
}
