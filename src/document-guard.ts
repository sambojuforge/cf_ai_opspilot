/**
 * The document guard (Phase 4, ADR-022): code that checks every line of an
 * AI-drafted report narrative or runbook before it is stored. A line that
 * fails a check is dropped and listed as removed, never repaired, so the
 * stored document holds only text that passed. Pure functions.
 *
 * Checks:
 *   - evidence ids (EV-n) must exist in this incident;
 *   - no root cause stated as fact unless the team entered a confirmed one;
 *   - commands only from a read-only allowlist (D5), never with shell
 *     operators; the app never runs any of them;
 *   - no text copied from diagnostic results (DNS records, headers), which
 *     are untrusted network data;
 *   - length and count limits.
 */

export type RemovalReason =
  | "unknown_evidence"
  | "unconfirmed_cause"
  | "unsafe_command"
  | "network_text"
  | "too_long"
  | "too_many"
  | "empty";

export interface Removal {
  field: string;
  reason: RemovalReason;
}

export interface GuardContext {
  /** Evidence ids that exist in the incident. */
  evidenceIds: ReadonlySet<string>;
  /** True only when the team entered a confirmed root cause. */
  confirmedRootCause: boolean;
  /** Text from diagnostic results: never to be repeated as advice. */
  networkText: string[];
}

/** Read-only command families a runbook may show (D5). */
export const SAFE_COMMAND_FAMILIES = [
  "dig",
  "nslookup",
  "curl -I",
  "openssl s_client",
  "traceroute",
  "mtr"
] as const;

/** Shell operators and substitutions: never allowed in a shown command. */
const SHELL_OPERATORS = /[;&|`$<>\\\n\r]|\$\(/;

/** curl options that send data, change the method, or write files. */
const CURL_FORBIDDEN =
  /(^|\s)(-X|--request|-d|--data[\w-]*|-F|--form[\w-]*|-T|--upload-file|-o|--output|-O|--remote-name[\w-]*|-K|--config|-u|--user|-H|--header|-b|--cookie[\w-]*|-c)(?=\s|=|$)/;

/** A curl flag cluster that includes -I (HEAD), or --head. */
const CURL_HEAD = /(^|\s)(-[a-zA-Z]*I[a-zA-Z]*|--head)(?=\s|$)/;

export const MAX_COMMAND_CHARS = 200;

/**
 * Whether a command may be shown in a runbook: one allowlisted read-only
 * family, no shell operators, and for curl a HEAD request with no data,
 * headers, credentials or output files.
 */
export function isSafeCommand(command: string): boolean {
  const cmd = command.trim();
  if (cmd === "" || cmd.length > MAX_COMMAND_CHARS) return false;
  if (SHELL_OPERATORS.test(cmd)) return false;
  const [first = "", second = ""] = cmd.split(/\s+/);
  switch (first) {
    case "dig":
    case "nslookup":
    case "traceroute":
    case "mtr":
      return true;
    case "openssl":
      return second === "s_client";
    case "curl":
      return CURL_HEAD.test(cmd) && !CURL_FORBIDDEN.test(cmd);
    default:
      return false;
  }
}

/** Assertive cause wording; hedged wording (below) is allowed. */
const CAUSE_CLAIM =
  /\b(the root cause (is|was)|root cause:|(is|was|were) caused by|the cause (is|was)|confirmed (the )?(root )?cause|caused the (outage|incident|errors?|failures?))\b/i;
const HEDGE =
  /\b(may|might|could|possibl[ey]|likely|suspect(ed)?|hypothes[ie]s|unconfirmed|not|unknown|unclear|if)\b/i;

const words = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}.:-]+/gu, " ")
    .trim()
    .split(" ")
    .filter(Boolean);

/** Runs of this many words copied from network text are refused. */
const COPY_WINDOW = 6;

/** Every run of COPY_WINDOW words in the network text, for lookups. */
function networkWindows(networkText: string[]): Set<string> {
  const windows = new Set<string>();
  for (const text of networkText) {
    const w = words(text);
    for (let i = 0; i + COPY_WINDOW <= w.length; i++)
      windows.add(w.slice(i, i + COPY_WINDOW).join(" "));
  }
  return windows;
}

/** A checker bound to one incident's context. */
export function documentGuard(context: GuardContext) {
  const windows = networkWindows(context.networkText);

  const copiesNetworkText = (text: string): boolean => {
    if (windows.size === 0) return false;
    const w = words(text);
    for (let i = 0; i + COPY_WINDOW <= w.length; i++)
      if (windows.has(w.slice(i, i + COPY_WINDOW).join(" "))) return true;
    return false;
  };

  /** Why a line of text fails, or null when it passes. */
  const checkText = (text: string, maxChars: number): RemovalReason | null => {
    const trimmed = text.trim();
    if (trimmed === "") return "empty";
    if (trimmed.length > maxChars) return "too_long";
    for (const id of trimmed.match(/\bEV-\d+\b/g) ?? [])
      if (!context.evidenceIds.has(id)) return "unknown_evidence";
    if (
      !context.confirmedRootCause &&
      CAUSE_CLAIM.test(trimmed) &&
      !HEDGE.test(trimmed)
    )
      return "unconfirmed_cause";
    // Code spans may hold a safe command or a single token (a name, an id).
    for (const span of trimmed.match(/`[^`]*`/g) ?? []) {
      const inner = span.slice(1, -1).trim();
      if (/\s/.test(inner) && !isSafeCommand(inner)) return "unsafe_command";
    }
    if (copiesNetworkText(trimmed)) return "network_text";
    return null;
  };

  return {
    checkText,

    /** One text field: the text, or null when it was removed. */
    text(
      field: string,
      value: string | undefined,
      maxChars: number,
      removed: Removal[]
    ): string | null {
      if (value === undefined) return null;
      const reason = checkText(value, maxChars);
      if (reason) {
        if (reason !== "empty") removed.push({ field, reason });
        return null;
      }
      return value.trim();
    },

    /** A list: items that pass, up to maxItems. */
    list(
      field: string,
      items: string[] | undefined,
      limits: { maxItems: number; maxChars: number },
      removed: Removal[]
    ): string[] {
      const kept: string[] = [];
      for (const item of items ?? []) {
        const reason = checkText(item, limits.maxChars);
        if (reason) {
          if (reason !== "empty") removed.push({ field, reason });
          continue;
        }
        if (kept.length >= limits.maxItems) {
          removed.push({ field, reason: "too_many" });
          continue;
        }
        kept.push(item.trim());
      }
      return kept;
    },

    /** A command: kept only when it is safe and copies no network text. */
    command(
      field: string,
      value: string | undefined | null,
      removed: Removal[]
    ): string | null {
      if (value === undefined || value === null || value.trim() === "")
        return null;
      const cmd = value.trim().replace(/^`|`$/g, "");
      if (!isSafeCommand(cmd)) {
        removed.push({ field, reason: "unsafe_command" });
        return null;
      }
      for (const id of cmd.match(/\bEV-\d+\b/g) ?? [])
        if (!context.evidenceIds.has(id)) {
          removed.push({ field, reason: "unknown_evidence" });
          return null;
        }
      return cmd;
    }
  };
}

export type DocumentGuard = ReturnType<typeof documentGuard>;

/** Plain-language names for removal reasons, for the document's notes. */
export const REMOVAL_TEXT: Record<RemovalReason, string> = {
  unknown_evidence: "cited evidence that does not exist in this incident",
  unconfirmed_cause: "stated a cause as fact without a confirmed root cause",
  unsafe_command: "contained a command outside the read-only list",
  network_text: "repeated text from a diagnostic result",
  too_long: "was too long",
  too_many: "went over the item limit",
  empty: "was empty"
};
