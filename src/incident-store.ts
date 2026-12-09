/**
 * SQLite implementation of IncidentStore, on the IncidentAgent's own
 * Durable Object storage. Every query is parameterized.
 */
import type {
  Confidence,
  Finding,
  Incident,
  IncidentStore,
  Severity,
  Status,
  TimelineEntry
} from "./incidents";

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
      "INSERT INTO timeline (at, author, kind, text) VALUES (?, ?, ?, ?)",
      e.at,
      e.author,
      e.kind,
      e.text
    );
  }

  recentTimeline(limit: number): TimelineEntry[] {
    return this.sql
      .exec<Row>(
        "SELECT at, author, kind, text FROM timeline ORDER BY seq DESC LIMIT ?",
        limit
      )
      .toArray()
      .reverse()
      .map((r) => ({
        at: Number(r.at),
        author: String(r.author) as TimelineEntry["author"],
        kind: String(r.kind) as TimelineEntry["kind"],
        text: String(r.text)
      }));
  }

  addFinding(f: Finding): void {
    this.sql.exec(
      "INSERT INTO findings (at, summary, evidence, confidence) VALUES (?, ?, ?, ?)",
      f.at,
      f.summary,
      f.evidence,
      f.confidence
    );
  }

  recentFindings(limit: number): Finding[] {
    return this.sql
      .exec<Row>(
        "SELECT at, summary, evidence, confidence FROM findings ORDER BY seq DESC LIMIT ?",
        limit
      )
      .toArray()
      .reverse()
      .map((r) => ({
        at: Number(r.at),
        summary: String(r.summary),
        evidence: String(r.evidence),
        confidence: String(r.confidence) as Confidence
      }));
  }

  /** Removes all incident content at once (used before the agent is destroyed). */
  wipe(): void {
    this.sql.exec("DELETE FROM incident");
    this.sql.exec("DELETE FROM timeline");
    this.sql.exec("DELETE FROM findings");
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
