/**
 * Passes the verified session's expiry from the Worker to an IncidentAgent
 * when a WebSocket connects, so the agent can close the connection when the
 * session ends. The Worker removes any client-supplied copies of these
 * headers first, so only the Worker can set them.
 */
export const SESSION_EXPIRES_HEADER = "x-opspilot-session-expires";
export const SESSION_ENDS_HEADER = "x-opspilot-session-ends";

/** WebSocket close code when the session behind a connection has expired. */
export const CLOSE_SESSION_EXPIRED = 4401;

export interface ConnectionSession {
  /** When the session ends unless renewed (idle or absolute limit). */
  expiresAt: number;
  /** The absolute end of the session; renewal never moves it. */
  endsAt: number;
}

/** Removes any copies of the internal headers a client may have sent. */
export function stripSessionHeaders(request: Request): Request {
  if (
    !request.headers.has(SESSION_EXPIRES_HEADER) &&
    !request.headers.has(SESSION_ENDS_HEADER)
  )
    return request;
  const headers = new Headers(request.headers);
  headers.delete(SESSION_EXPIRES_HEADER);
  headers.delete(SESSION_ENDS_HEADER);
  return new Request(request, { headers });
}

export function withSessionHeaders(
  request: Request,
  session: ConnectionSession
): Request {
  const headers = new Headers(request.headers);
  headers.set(SESSION_EXPIRES_HEADER, String(session.expiresAt));
  headers.set(SESSION_ENDS_HEADER, String(session.endsAt));
  return new Request(request, { headers });
}

/** Reads the headers the Worker set. Anything missing or malformed is null (fail closed). */
export function readSessionHeaders(request: Request): ConnectionSession | null {
  const expires = request.headers.get(SESSION_EXPIRES_HEADER) ?? "";
  const ends = request.headers.get(SESSION_ENDS_HEADER) ?? "";
  if (!/^\d{1,12}$/.test(expires) || !/^\d{1,12}$/.test(ends)) return null;
  return { expiresAt: Number(expires), endsAt: Number(ends) };
}

export function isConnectionExpired(
  state: Partial<ConnectionSession> | null | undefined,
  now: number
): boolean {
  return typeof state?.expiresAt !== "number" || now >= state.expiresAt;
}
