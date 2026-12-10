/**
 * Test-only adapter: exposes Node's built-in SQLite (node:sqlite) through the
 * small part of the Durable Object SqlStorage API that the app uses, so the
 * storage code is tested against a real SQLite engine without workerd.
 */
import { DatabaseSync } from "node:sqlite";

type Value = string | number | null | ArrayBuffer;

export function memorySql(): SqlStorage {
  const db = new DatabaseSync(":memory:");
  const exec = (query: string, ...bindings: Value[]) => {
    const statement = db.prepare(query);
    const rows = /^\s*(SELECT|WITH)/i.test(query)
      ? (statement.all(...(bindings as never[])) as Record<string, Value>[])
      : (statement.run(...(bindings as never[])), []);
    return {
      toArray: () => rows,
      one: () => {
        if (rows.length !== 1) throw new Error("expected exactly one row");
        return rows[0];
      }
    };
  };
  return { exec } as unknown as SqlStorage;
}
