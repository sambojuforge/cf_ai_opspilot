/**
 * Which hostnames the diagnostic tools may touch (prompt entry 15, ADR-016).
 *
 * Exact allowlist, checked in code before any request: the owner's portfolio
 * hosts, and names in the synthetic demo zone, which only the local demo
 * Worker answers. Every other name is refused, including the owner's other
 * domains, which are excluded by not being listed (they are deliberately not
 * named in this public repository).
 */

/** Portfolio hosts: read-only health checks only, with global limits. */
export const PORTFOLIO_HOSTS = ["samboju.com", "www.samboju.com"] as const;

/**
 * The synthetic demo zone. `.test` is reserved (RFC 6761) and never resolves
 * on the public internet, so these names can only reach the demo Worker
 * through its service binding.
 */
export const DEMO_ZONE = "opspilot-demo.test";

/** Host of the demo Worker's HTTP scenarios. */
export const DEMO_HTTP_HOST = `app.${DEMO_ZONE}`;

export type TargetScope = "portfolio" | "demo";

export type HostCheck =
  | { ok: true; host: string; scope: TargetScope }
  | { ok: false; reason: HostRejection };

export type HostRejection =
  | "hostname_invalid"
  | "ip_literal"
  | "single_label"
  | "not_allowed";

const MAX_HOSTNAME_CHARS = 253;
const LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const NUMERIC_OR_HEX = /^(?:0x[0-9a-f]*|[0-9]+)$/;
const DEMO_NAME = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.opspilot-demo\.test$/;

/**
 * Normalizes a hostname and checks its form. Lowercases and drops one
 * trailing dot; refuses anything but ASCII letters, digits, hyphens and dots
 * (so no Unicode look-alikes, percent-encoding, ports, user names or paths),
 * single-label names, and anything that parses as an IP address, including
 * shorthand forms such as `127.1` or `0x7f.1`.
 */
export function normalizeHostname(
  raw: string
): { ok: true; host: string } | { ok: false; reason: HostRejection } {
  if (raw.length === 0 || raw.length > MAX_HOSTNAME_CHARS + 1)
    return { ok: false, reason: "hostname_invalid" };
  let host = raw.toLowerCase();
  if (host.endsWith(".")) host = host.slice(0, -1);
  if (host.length === 0 || !/^[a-z0-9.-]+$/.test(host))
    return { ok: false, reason: "hostname_invalid" };
  const labels = host.split(".");
  const last = labels.at(-1) ?? "";
  // A name whose last label is a number is an IPv4 address in some form.
  if (NUMERIC_OR_HEX.test(last)) return { ok: false, reason: "ip_literal" };
  if (labels.length < 2) return { ok: false, reason: "single_label" };
  if (!labels.every((label) => LABEL.test(label)))
    return { ok: false, reason: "hostname_invalid" };
  return { ok: true, host };
}

/** The allowlist decision for a normalized hostname. */
export function hostScope(host: string): TargetScope | null {
  if ((PORTFOLIO_HOSTS as readonly string[]).includes(host)) return "portfolio";
  if (DEMO_NAME.test(host)) return "demo";
  return null;
}

/** Form check plus allowlist, for any hostname a tool receives. */
export function checkHost(raw: string): HostCheck {
  const normalized = normalizeHostname(raw);
  if (!normalized.ok) return normalized;
  const scope = hostScope(normalized.host);
  if (!scope) return { ok: false, reason: "not_allowed" };
  return { ok: true, host: normalized.host, scope };
}
