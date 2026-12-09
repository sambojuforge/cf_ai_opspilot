/**
 * Anonymous, signed session cookies.
 *
 * Value format: v1.<sessionId>.<issuedAtSeconds>.<signature>
 * - sessionId: 128 random bits, base64url.
 * - signature: HMAC-SHA-256 over "v1.<sessionId>.<issuedAt>" with SESSION_SECRET,
 *   base64url. Verified with crypto.subtle.verify (constant time).
 * The cookie carries no personal data and is never sent to the model or logged.
 */

export const SESSION_COOKIE_NAME = "__Host-opspilot_session";
export const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;
export const MIN_SECRET_BYTES = 32;
const VERSION = "v1";
const SESSION_ID_PATTERN = /^[A-Za-z0-9_-]{22}$/;

export interface Session {
  id: string;
  issuedAt: number;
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

function payload(id: string, issuedAt: number): string {
  return `${VERSION}.${id}.${issuedAt}`;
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
    new TextEncoder().encode(payload(session.id, session.issuedAt))
  );
  return `${payload(session.id, session.issuedAt)}.${toBase64Url(new Uint8Array(signature))}`;
}

/** Returns the session if the value is well formed, correctly signed and not expired. */
export async function verifySession(
  value: string,
  secret: string,
  nowSeconds: number
): Promise<Session | null> {
  const parts = value.split(".");
  if (parts.length !== 4) return null;
  const [version, id, issuedAtText, signatureText] = parts as [
    string,
    string,
    string,
    string
  ];
  if (version !== VERSION || !SESSION_ID_PATTERN.test(id)) return null;
  if (!/^\d{1,12}$/.test(issuedAtText)) return null;
  const issuedAt = Number(issuedAtText);
  if (issuedAt > nowSeconds + 60) return null;
  if (nowSeconds - issuedAt > SESSION_MAX_AGE_SECONDS) return null;
  const signature = fromBase64Url(signatureText);
  if (!signature || signature.length !== 32) return null;
  const valid = await crypto.subtle.verify(
    "HMAC",
    await hmacKey(secret),
    signature,
    new TextEncoder().encode(payload(id, issuedAt))
  );
  return valid ? { id, issuedAt } : null;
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

export function sessionCookieHeader(value: string): string {
  return `${SESSION_COOKIE_NAME}=${value}; Max-Age=${SESSION_MAX_AGE_SECONDS}; Path=/; HttpOnly; Secure; SameSite=Strict`;
}
