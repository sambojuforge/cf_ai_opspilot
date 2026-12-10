/**
 * SQLite implementation of IncidentStore, on the IncidentAgent's own
 * Durable Object storage. Every query is parameterized.
 */
import type {
  Confidence,
  Evidence,
  EvidenceInput,
  EvidenceKind,
  Finding,
  FindingCategory,
  Incident,
  IncidentStore,
  Severity,
  Status,
  TimelineEntry
} from "./incidents";
import { FINDING_CATEGORIES } from "./incidents";

type Row = Record<string, SqlStorageValue>;

export class SqlIncidentStore implements IncidentStore {
  constructor(private readonly sql: SqlStorage) {
    sql.exec(`CREATE TABLE IF NOT EXISTS incident (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      severity TEXT NOT NULL,
      target TEXT NOT NULL,
      description TEXT NOT NULL,
      status TEXT NOT NULL,
      pending_resolution TEXT,
      tool_calls INTEGER NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    )`);
    sql.exec(`CREATE TABLE IF NOT EXISTS timeline (
      seq INTEGER PRIMARY KEY AUTOINCREMENT,
      at INTEGER NOT NULL,
      author TEXT NOT NULL,
      kind TEXT NOT NULL,
      text TEXT NOT NULL
    )`);
    sql.exec(`CREATE TABLE IF NOT EXISTS findings (
      seq INTEGER PRIMARY KEY AUTOINCREMENT,
      at INTEGER NOT NULL,
      summary TEXT NOT NULL,
      evidence TEXT NOT NULL,
      confidence TEXT NOT NULL
    )`);
    // Added after the first release of the table: where the evidence came
    // from (see EvidenceRef). Rows written before this have NULL here.
    addColumn(sql, "findings", "source_kind TEXT");
    addColumn(sql, "findings", "source_id TEXT");
    // Phase 3: diagnostic evidence, and the evidence a timeline event refers to.
    addColumn(sql, "timeline", "evidence_id TEXT");
    // Diagnostic evidence ids a finding cites, as a JSON array.
    addColumn(sql, "findings", "evidence_ids TEXT");
    // Finding category; rows written before it existed read as observations.
    addColumn(sql, "findings", "category TEXT");
    sql.exec(`CREATE TABLE IF NOT EXISTS evidence (
      seq INTEGER PRIMARY KEY AUTOINCREMENT,
      at INTEGER NOT NULL,
      tool TEXT NOT NULL,
      target TEXT NOT NULL,
      status TEXT NOT NULL,
      cached INTEGER NOT NULL,
      synthetic INTEGER NOT NULL,
      origin TEXT NOT NULL,
      measured_at INTEGER,
      duration_ms INTEGER,
      result TEXT,
      error TEXT
    )`);
    addColumn(sql, "evidence", "message_id TEXT");
  }

  get(): Incident | null {
    const row = this.sql
      .exec<Row>("SELECT * FROM incident LIMIT 1")
      .toArray()[0];
    if (!row) return null;
    return {
      id: String(row.id),
      title: String(row.title),
      severity: String(row.severity) as Severity,
      target: String(row.target),
      description: String(row.description),
      status: String(row.status) as Status,
      pendingResolution:
        row.pending_resolution === null ? null : String(row.pending_resolution),
      toolCalls: Number(row.tool_calls),
      createdAt: Number(row.created_at),
      updatedAt: Number(row.updated_at)
    };
  }

  create(i: Incident): void {
    this.sql.exec(
      `INSERT INTO incident (id, title, severity, target, description, status,
        pending_resolution, tool_calls, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      i.id,
      i.title,
      i.severity,
      i.target,
      i.description,
      i.status,
      i.pendingResolution,
      i.toolCalls,
      i.createdAt,
      i.updatedAt
    );
  }

  update(i: Incident): void {
    this.sql.exec(
      `UPDATE incident SET status = ?, pending_resolution = ?, tool_calls = ?,
        updated_at = ? WHERE id = ?`,
      i.status,
      i.pendingResolution,
      i.toolCalls,
      i.updatedAt,
      i.id
    );
  }

  addTimeline(e: TimelineEntry): void {
    this.sql.exec(
      "INSERT INTO timeline (at, author, kind, text, evidence_id) VALUES (?, ?, ?, ?, ?)",
      e.at,
      e.author,
      e.kind,
      e.text,
      e.evidenceId ?? null
    );
  }

  recentTimeline(limit: number): TimelineEntry[] {
    return this.sql
      .exec<Row>(
        "SELECT at, author, kind, text, evidence_id FROM timeline ORDER BY seq DESC LIMIT ?",
        limit
      )
      .toArray()
      .reverse()
      .map((r) => ({
        at: Number(r.at),
        author: String(r.author) as TimelineEntry["author"],
        kind: String(r.kind) as TimelineEntry["kind"],
        text: String(r.text),
        evidenceId: r.evidence_id === null ? null : String(r.evidence_id)
      }));
  }

  addFinding(f: Finding): void {
    this.sql.exec(
      "INSERT INTO findings (at, summary, evidence, confidence, source_kind, source_id, evidence_ids, category) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      f.at,
      f.summary,
      f.evidence,
      f.confidence,
      f.source?.kind ?? null,
      f.source?.id ?? null,
      JSON.stringify(f.evidenceIds),
      f.category
    );
  }

  recentFindings(limit: number): Finding[] {
    return this.sql
      .exec<Row>(
        "SELECT at, summary, evidence, confidence, source_kind, source_id, evidence_ids, category FROM findings ORDER BY seq DESC LIMIT ?",
        limit
      )
      .toArray()
      .reverse()
      .map((r) => ({
        at: Number(r.at),
        summary: String(r.summary),
        evidence: String(r.evidence),
        confidence: String(r.confidence) as Confidence,
        category: parseCategory(r.category),
        source:
          r.source_kind === null || r.source_id === null
            ? null
            : {
                kind: String(r.source_kind) as EvidenceKind,
                id: String(r.source_id)
              },
        evidenceIds: parseIds(r.evidence_ids)
      }));
  }

  addEvidence(e: EvidenceInput): string {
    this.sql.exec(
      `INSERT INTO evidence (at, tool, target, status, cached, synthetic, origin,
        measured_at, duration_ms, result, error, message_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      e.at,
      e.tool,
      e.target,
      e.status,
      e.cached ? 1 : 0,
      e.synthetic ? 1 : 0,
      e.origin,
      e.measuredAt,
      e.durationMs,
      e.result,
      e.error,
      e.messageId
    );
    const seq = Number(
      this.sql.exec<Row>("SELECT MAX(seq) AS seq FROM evidence").one().seq
    );
    return `EV-${seq}`;
  }

  recentEvidence(limit: number): Evidence[] {
    return this.sql
      .exec<Row>("SELECT * FROM evidence ORDER BY seq DESC LIMIT ?", limit)
      .toArray()
      .reverse()
      .map(evidenceFromRow);
  }

  getEvidence(id: string): Evidence | null {
    const match = /^EV-([1-9][0-9]{0,8})$/.exec(id);
    if (!match) return null;
    const row = this.sql
      .exec<Row>("SELECT * FROM evidence WHERE seq = ?", Number(match[1]))
      .toArray()[0];
    return row ? evidenceFromRow(row) : null;
  }

  /** Removes all incident content at once (used before the agent is destroyed). */
  wipe(): void {
    this.sql.exec("DELETE FROM incident");
    this.sql.exec("DELETE FROM timeline");
    this.sql.exec("DELETE FROM findings");
    this.sql.exec("DELETE FROM evidence");
  }
}

function evidenceFromRow(r: Row): Evidence {
  return {
    id: `EV-${Number(r.seq)}`,
    at: Number(r.at),
    tool: String(r.tool) as Evidence["tool"],
    target: String(r.target),
    status: String(r.status) as Evidence["status"],
    cached: Number(r.cached) === 1,
    synthetic: Number(r.synthetic) === 1,
    origin: String(r.origin) as Evidence["origin"],
    measuredAt: r.measured_at === null ? null : Number(r.measured_at),
    durationMs: r.duration_ms === null ? null : Number(r.duration_ms),
    result: r.result === null ? null : String(r.result),
    error: r.error === null ? null : String(r.error),
    messageId:
      r.message_id === null || r.message_id === undefined
        ? null
        : String(r.message_id)
  };
}

/** Evidence ids stored as a JSON array; anything else reads as none. */
function parseCategory(value: SqlStorageValue | undefined): FindingCategory {
  return (FINDING_CATEGORIES as readonly unknown[]).includes(value)
    ? (value as FindingCategory)
    : "observation";
}

function parseIds(value: SqlStorageValue | undefined): string[] {
  if (typeof value !== "string") return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.filter((v): v is string => typeof v === "string")
      : [];
  } catch {
    return [];
  }
}

/**
 * Adds a column to an existing table, once. SQLite has no "ADD COLUMN IF NOT
 * EXISTS", so a repeat attempt's "duplicate column" error is expected and
 * ignored; any other error is raised.
 */
function addColumn(sql: SqlStorage, table: string, column: string): void {
  try {
    sql.exec(`ALTER TABLE ${table} ADD COLUMN ${column}`);
  } catch (error) {
    if (!/duplicate column/i.test(String(error))) throw error;
  }
}

/** Small key/value table for agent bookkeeping (tombstone, alarm ids). Kept on wipe. */
export class SqlMeta {
  constructor(private readonly sql: SqlStorage) {
    sql.exec(
      "CREATE TABLE IF NOT EXISTS agent_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)"
    );
  }

  get(key: string): string | null {
    const row = this.sql
      .exec<Row>("SELECT value FROM agent_meta WHERE key = ?", key)
      .toArray()[0];
    return row ? String(row.value) : null;
  }

  set(key: string, value: string): void {
    this.sql.exec(
      "INSERT OR REPLACE INTO agent_meta (key, value) VALUES (?, ?)",
      key,
      value
    );
  }
}
