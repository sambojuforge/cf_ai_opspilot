/**
 * Address checks for HTTP diagnostics (prompt entry 15, ADR-018). Before
 * each request to a portfolio host, its addresses are looked up through the
 * fixed public resolver and the request is refused if any of them is not a
 * public unicast address. This is defense in depth: the allowlist already
 * fixes the hostnames, and the Workers runtime does its own resolution.
 */

type Range = [prefix: number[], bits: number];

/** Not public: RFC 6890 special-purpose IPv4 ranges, multicast and reserved. */
const IPV4_BLOCKED: Range[] = [
  [[0], 8],
  [[10], 8],
  [[100, 64], 10],
  [[127], 8],
  [[169, 254], 16],
  [[172, 16], 12],
  [[192, 0, 0], 24],
  [[192, 0, 2], 24],
  [[192, 88, 99], 24],
  [[192, 168], 16],
  [[198, 18], 15],
  [[198, 51, 100], 24],
  [[203, 0, 113], 24],
  [[224], 4],
  [[240], 4]
];

function inRange(bytes: number[], [prefix, bits]: Range, width = 8): boolean {
  let remaining = bits;
  for (let i = 0; remaining > 0; i += 1) {
    const take = Math.min(width, remaining);
    const mask = ((1 << take) - 1) << (width - take);
    if (((bytes[i] ?? 0) & mask) !== ((prefix[i] ?? 0) & mask)) return false;
    remaining -= take;
  }
  return true;
}

/** Parses dotted-quad IPv4 only (no shorthand forms). */
export function parseIpv4(text: string): number[] | null {
  const parts = text.split(".");
  if (parts.length !== 4) return null;
  const bytes = parts.map((p) =>
    /^(?:0|[1-9][0-9]{0,2})$/.test(p) ? Number(p) : NaN
  );
  return bytes.every((b) => b >= 0 && b <= 255) ? bytes : null;
}

/**
 * Parses IPv6 text into eight 16-bit groups. Forms with an embedded IPv4
 * tail (such as ::ffff:10.0.0.1) are refused: none of them is in the global
 * unicast range, so none could pass the check anyway.
 */
export function parseIpv6(text: string): number[] | null {
  if (!/^[0-9a-f:]+$/i.test(text)) return null;
  const halves = text.split("::");
  if (halves.length > 2) return null;
  const parse = (s: string) =>
    s === ""
      ? []
      : s
          .split(":")
          .map((g) => (/^[0-9a-f]{1,4}$/i.test(g) ? parseInt(g, 16) : NaN));
  const left = parse(halves[0] ?? "");
  const right = halves.length === 2 ? parse(halves[1] ?? "") : [];
  if ([...left, ...right].some(Number.isNaN)) return null;
  if (halves.length === 1) return left.length === 8 ? left : null;
  const fill = 8 - left.length - right.length;
  if (fill < 1) return null;
  return [...left, ...Array<number>(fill).fill(0), ...right];
}

function v6Bytes(groups: number[]): number[] {
  return groups.flatMap((g) => [g >> 8, g & 0xff]);
}

/** Only global unicast (2000::/3) counts as public, minus these. */
const IPV6_BLOCKED_IN_GLOBAL: Range[] = [
  [[0x20, 0x01, 0x00], 23], // IETF protocol assignments, incl. Teredo
  [[0x20, 0x01, 0x0d, 0xb8], 32], // documentation
  [[0x20, 0x02], 16], // 6to4
  [[0x3f, 0xff, 0x00], 20] // documentation (RFC 9637)
];

/** True only for a public unicast IPv4 or IPv6 address. */
export function isPublicAddress(text: string): boolean {
  const v4 = parseIpv4(text);
  if (v4) return !IPV4_BLOCKED.some((range) => inRange(v4, range));
  const v6 = parseIpv6(text);
  if (!v6) return false;
  const bytes = v6Bytes(v6);
  if (!inRange(bytes, [[0x20], 3])) return false;
  return !IPV6_BLOCKED_IN_GLOBAL.some((range) => inRange(bytes, range));
}
