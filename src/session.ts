/**
 * Anonymous, signed session cookies.
 *
 * Value format: v2.<sessionId>.<createdAt>.<refreshedAt>.<signature>
 * - sessionId: 128 random bits, base64url.
 * - createdAt / refreshedAt: Unix seconds.
 * - signature: HMAC-SHA-256 over everything before it, with SESSION_SECRET,
 *   base64url. Verified with crypto.subtle.verify (constant time).
 *
 * Lifetime (ADR-013): rolling. A session ends after 7 days without use
 * (matching incident data retention) and in any case 30 days after creation.
 * While in use, the Worker re-signs the cookie at most once a day.
 * The cookie carries no personal data and is never sent to the model or logged.
 */

export const SESSION_COOKIE_NAME = "__Host-opspilot_session";
const DAY_SECONDS = 24 * 60 * 60;
/** Idle limit: matches RETENTION_SECONDS in limits.ts. */
export const SESSION_IDLE_SECONDS = 7 * DAY_SECONDS;
/** Absolute limit from creation, however active the session is. */
export const SESSION_ABSOLUTE_SECONDS = 30 * DAY_SECONDS;
/** Re-sign the cookie when it was last refreshed longer ago than this. */
export const SESSION_REFRESH_AFTER_SECONDS = DAY_SECONDS;
export const MIN_SECRET_BYTES = 32;
const VERSION = "v2";
const SESSION_ID_PATTERN = /^[A-Za-z0-9_-]{22}$/;

export interface Session {
  id: string;
  createdAt: number;
  refreshedAt: number;
}

/** When the session ends if it is not used again. */
export function sessionExpiresAt(session: Session): number {
  return Math.min(
    session.refreshedAt + SESSION_IDLE_SECONDS,
    session.createdAt + SESSION_ABSOLUTE_SECONDS
  );
}

/** The absolute end of a session; renewals never move it. */
export function sessionEndsAt(session: Session): number {
  return session.createdAt + SESSION_ABSOLUTE_SECONDS;
}

/** Whether to re-sign the cookie on this request (rolling renewal). */
export function needsRefresh(session: Session, nowSeconds: number): boolean {
  return (
    nowSeconds - session.refreshedAt >= SESSION_REFRESH_AFTER_SECONDS &&
    session.createdAt + SESSION_ABSOLUTE_SECONDS > nowSeconds
  );
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function fromBase64Url(value: string): Uint8Array<ArrayBuffer> | null {
  if (!/^[A-Za-z0-9_-]*$/.test(value)) return null;
  const padded = value.replace(/-/g, "+").replace(/_/g, "/");
  try {
    const binary = atob(padded + "=".repeat((4 - (padded.length % 4)) % 4));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

/** Throws if the secret is missing or too short, so the Worker fails closed. */
export function assertSecret(
  secret: string | undefined
): asserts secret is string {
  if (!secret || new TextEncoder().encode(secret).length < MIN_SECRET_BYTES) {
    throw new Error("SESSION_SECRET is missing or too short");
  }
}

const keyCache = new Map<string, Promise<CryptoKey>>();

function hmacKey(secret: string): Promise<CryptoKey> {
  let key = keyCache.get(secret);
  if (!key) {
    key = crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign", "verify"]
    );
    keyCache.set(secret, key);
  }
  return key;
}

function payload(session: Session): string {
  return `${VERSION}.${session.id}.${session.createdAt}.${session.refreshedAt}`;
}

export function newSessionId(): string {
  return toBase64Url(crypto.getRandomValues(new Uint8Array(16)));
}

export async function signSession(
  session: Session,
  secret: string
): Promise<string> {
  const signature = await crypto.subtle.sign(
    "HMAC",
    await hmacKey(secret),
    new TextEncoder().encode(payload(session))
  );
  return `${payload(session)}.${toBase64Url(new Uint8Array(signature))}`;
}

/** Returns the session if the value is well formed, correctly signed and not expired. */
export async function verifySession(
  value: string,
  secret: string,
  nowSeconds: number
): Promise<Session | null> {
  const parts = value.split(".");
  if (parts.length !== 5) return null;
  const [version, id, createdText, refreshedText, signatureText] = parts as [
    string,
    string,
    string,
    string,
    string
  ];
  if (version !== VERSION || !SESSION_ID_PATTERN.test(id)) return null;
  if (!/^\d{1,12}$/.test(createdText) || !/^\d{1,12}$/.test(refreshedText))
    return null;
  const session = {
    id,
    createdAt: Number(createdText),
    refreshedAt: Number(refreshedText)
  };
  if (session.refreshedAt < session.createdAt) return null;
  if (session.refreshedAt > nowSeconds + 60) return null;
  if (nowSeconds >= sessionExpiresAt(session)) return null;
  const signature = fromBase64Url(signatureText);
  if (!signature || signature.length !== 32) return null;
  const valid = await crypto.subtle.verify(
    "HMAC",
    await hmacKey(secret),
    signature,
    new TextEncoder().encode(payload(session))
  );
  return valid ? session : null;
}

export function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get("Cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index).trim() === name)
      return part.slice(index + 1).trim();
  }
  return null;
}

/** Set-Cookie value. Max-Age matches the session's own expiry. */
export function sessionCookieHeader(
  value: string,
  session: Session,
  nowSeconds: number
): string {
  const maxAge = Math.max(0, sessionExpiresAt(session) - nowSeconds);
  return `${SESSION_COOKIE_NAME}=${value}; Max-Age=${maxAge}; Path=/; HttpOnly; Secure; SameSite=Strict`;
}
