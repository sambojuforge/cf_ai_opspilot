/**
 * Renders an IncidentReport as Markdown, and names export files (Phase 4).
 *
 * Every value from the incident (titles, facts, quotes, diagnostic results)
 * is untrusted text, so it is escaped: Markdown syntax in it shows as
 * typed and cannot add links, images, HTML or headings to the report.
 * Lists are used rather than tables, so a "|" in a value cannot break the
 * layout. Pure functions; the browser does the rendering and download.
 */
import type { IncidentReport, ReportFinding, ReportValue } from "./report";

/**
 * Characters that change Markdown anywhere in a line: emphasis, code,
 * strikethrough, HTML, entities, table cells and link brackets. With "[" and
 * "]" escaped no link or image can form, so "(", ")" and "!" stay as typed.
 */
const INLINE = /[\\`*_[\]<>|~&]/g;

/** Escapes one line of untrusted text for use in Markdown. */
export function escapeLine(text: string): string {
  return (
    text
      // Leading spaces would make an indented code block.
      .replace(/^\s+/, "")
      .replace(INLINE, (c) => `\\${c}`)
      // A heading, quote, list item or underline at the start of the line.
      .replace(/^([-+=#>])/, "\\$1")
      // "1. " or "1) " at the start would begin an ordered list.
      .replace(/^(\d+)([.)])/, "$1\\$2")
  );
}

/**
 * Escapes untrusted text that may span lines. Each line is escaped, blank
 * lines are dropped, and lines are joined with hard breaks so they stay in
 * one paragraph or list item.
 */
export function escapeText(text: string): string {
  return text
    .split(/\r?\n/)
    .map(escapeLine)
    .filter((line) => line !== "")
    .join("\\\n");
}

const SOURCE_NOTE: Record<ReportValue["source"], string> = {
  user: "entered by the team",
  record: "from the incident record",
  unknown: "not known"
};

function value(v: ReportValue): string {
  // An unknown value already says so in its text.
  if (v.source === "unknown") return escapeText(v.text);
  const note =
    v.source === "user" && v.updatedAt
      ? `${SOURCE_NOTE.user}, ${v.updatedAt}`
      : SOURCE_NOTE[v.source];
  return `${escapeText(v.text)}\n\n_(${note})_`;
}

function findings(list: ReportFinding[], none: string): string {
  if (list.length === 0) return `_${none}_`;
  return list
    .map((f) => {
      const parts = [
        `- ${escapeText(f.summary)} (confidence: ${escapeLine(f.confidence)}; recorded ${f.at})`
      ];
      if (f.evidenceIds.length > 0)
        parts.push(`  - Evidence: ${f.evidenceIds.map(escapeLine).join(", ")}`);
      if (f.quote) parts.push(`  - Quoting the chat: “${escapeText(f.quote)}”`);
      return parts.join("\n");
    })
    .join("\n");
}

function list(items: string[], none: string): string {
  return items.length === 0
    ? `_${none}_`
    : items.map((i) => `- ${escapeText(i)}`).join("\n");
}

function omittedNote(n: number, what: string): string {
  return n > 0 ? `\n\n_${n} older ${what} not included._` : "";
}

/** The report as a Markdown document. */
export function reportToMarkdown(r: IncidentReport): string {
  const i = r.incident;
  const sections: [string, string][] = [
    ["Summary", escapeText(r.summary)],
    ["Customer impact", value(r.customerImpact)],
    ["Affected services", value(r.affectedServices)],
    ["Symptoms reported", value(r.symptoms)],
    [
      "Timeline",
      (r.timeline.length === 0
        ? "_No events._"
        : r.timeline
            .map(
              (e) =>
                `- ${e.at} (${escapeLine(e.author)}): ${escapeText(e.text)}${e.evidenceId ? ` [${escapeLine(e.evidenceId)}]` : ""}`
            )
            .join("\n")) + omittedNote(r.omitted.timeline, "timeline events")
    ],
    [
      "Diagnostic evidence",
      (r.evidence.length === 0
        ? "_No diagnostic checks were run._"
        : r.evidence
            .map(
              (e) =>
                `- ${escapeLine(e.id)}: ${escapeLine(e.tool)} ${escapeLine(e.target)} (${escapeLine(e.kind)}, ${escapeLine(e.origin)}${e.measuredAt ? `, measured ${e.measuredAt}` : ""}${e.durationMs === null ? "" : `, ${e.durationMs} ms`})\n  - ${escapeText(e.result)}`
            )
            .join("\n")) + omittedNote(r.omitted.evidence, "checks")
    ],
    ["Observations", findings(r.observations, "None recorded.")],
    [
      "Possible causes (not confirmed)",
      findings(r.suspectedCauses, "None recorded.")
    ],
    ["Ruled out", findings(r.ruledOut, "Nothing ruled out.")],
    ["Confirmed root cause", value(r.confirmedRootCause)],
    ["Mitigation", value(r.mitigationActions)],
    [
      "Resolution",
      `Status: ${escapeLine(r.resolution.statusLabel)}\n\n${value(r.resolution.details)}`
    ],
    [
      "Outstanding questions",
      list(r.outstandingQuestions, "None.") +
        omittedNote(r.omitted.findings, "findings")
    ],
    [
      "Preventive recommendations",
      list(r.preventiveRecommendations, "None written yet.")
    ],
    ["Follow-up work", list(r.followUpWork, "None written yet.")],
    ["Limitations", list(r.limitations, "None.")]
  ];
  const header = [
    `# Incident report: ${escapeLine(i.title)}`,
    "",
    `- Incident: ${escapeLine(i.id)}`,
    `- Severity: ${escapeLine(i.severity)}`,
    `- Status: ${escapeLine(i.statusLabel)}`,
    `- Target: ${escapeLine(i.target)}`,
    `- Opened: ${i.openedAt}`,
    `- Last updated: ${i.lastUpdatedAt}`,
    `- Report version ${r.version}, generated ${r.generatedAt} by code from the stored record`
  ].join("\n");
  return `${header}\n\n${sections.map(([h, body]) => `## ${h}\n\n${body}`).join("\n\n")}\n`;
}

/** The report as pretty-printed JSON (the stored structure, unchanged). */
export function reportToJson(r: IncidentReport): string {
  return `${JSON.stringify(r, null, 2)}\n`;
}

/** File name for an export; the id is checked, so it is always safe. */
export function reportFileName(
  r: IncidentReport,
  format: "md" | "json"
): string {
  const id = /^inc-[0-9a-f]{16}$/.test(r.incident.id)
    ? r.incident.id
    : "incident";
  return `opspilot-report-${id}-v${r.version}.${format}`;
}
