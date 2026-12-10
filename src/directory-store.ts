/**
 * SQLite storage for a SessionDirectory: the session's incident index and its
 * activity time. Kept separate from the Durable Object so it is tested in Node.
 */
import type { IncidentSummary, Severity, Status } from "./incidents";
import { MAX_INCIDENTS_PER_SESSION } from "./limits";

type Row = Record<string, SqlStorageValue>;

export class SqlDirectoryStore {
  constructor(private readonly sql: SqlStorage) {
    sql.exec(`CREATE TABLE IF NOT EXISTS directory (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      severity TEXT NOT NULL,
      status TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    )`);
    sql.exec(
      "CREATE TABLE IF NOT EXISTS directory_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)"
    );
  }

  list(): IncidentSummary[] {
    return this.sql
      .exec<Row>("SELECT * FROM directory ORDER BY updated_at DESC, id")
      .toArray()
      .map((r) => ({
        id: String(r.id),
        title: String(r.title),
        severity: String(r.severity) as Severity,
        status: String(r.status) as Status,
        updatedAt: Number(r.updated_at)
      }));
  }

  has(id: string): boolean {
    return (
      this.sql.exec("SELECT 1 FROM directory WHERE id = ?", id).toArray()
        .length > 0
    );
  }

  /** Adds a new incident unless the session already holds the maximum. */
  /** Whether the session may add another incident. */
  hasRoom(): boolean {
    return this.count() < MAX_INCIDENTS_PER_SESSION;
  }

  private count(): number {
    return Number(
      this.sql.exec<Row>("SELECT COUNT(*) AS n FROM directory").one().n
    );
  }

  add(summary: IncidentSummary): boolean {
    if (!this.hasRoom() || this.has(summary.id)) return false;
    this.write(summary);
    return true;
  }

  /** Updates an existing entry. Never re-creates one that was removed. */
  sync(summary: IncidentSummary): boolean {
    if (!this.has(summary.id)) return false;
    this.write(summary);
    return true;
  }

  /** Idempotent: removing a missing id is not an error. */
  remove(id: string): void {
    this.sql.exec("DELETE FROM directory WHERE id = ?", id);
  }

  /** Absolute end of the owning session, recorded once. */
  setSessionEnd(endsAt: number): void {
    if (this.getMeta("session_ends_at") === null)
      this.setMeta("session_ends_at", String(endsAt));
  }

  sessionEnd(): number | undefined {
    const value = this.getMeta("session_ends_at");
    return value === null ? undefined : Number(value);
  }

  getMeta(key: string): string | null {
    const row = this.sql
      .exec<Row>("SELECT value FROM directory_meta WHERE key = ?", key)
      .toArray()[0];
    return row ? String(row.value) : null;
  }

  setMeta(key: string, value: string): void {
    this.sql.exec(
      "INSERT OR REPLACE INTO directory_meta (key, value) VALUES (?, ?)",
      key,
      value
    );
  }

  private write(s: IncidentSummary): void {
    this.sql.exec(
      `INSERT INTO directory (id, title, severity, status, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET title = excluded.title,
         severity = excluded.severity, status = excluded.status,
         updated_at = excluded.updated_at`,
      s.id,
      s.title,
      s.severity,
      s.status,
      s.updatedAt
    );
  }
}
