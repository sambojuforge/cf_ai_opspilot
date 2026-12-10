import { describe, expect, it } from "vitest";
import { SqlDirectoryStore } from "../src/directory-store";
import { MAX_INCIDENTS_PER_SESSION } from "../src/limits";
import { memorySql } from "./support/sqlite";

const summary = (id: string, updatedAt = 1) => ({
  id,
  title: `Incident ${id}`,
  severity: "SEV3" as const,
  status: "investigating" as const,
  updatedAt
});

describe("session directory", () => {
  it("keeps each session's incidents separate", () => {
    // One directory per session, each with its own storage.
    const a = new SqlDirectoryStore(memorySql());
    const b = new SqlDirectoryStore(memorySql());
    a.add(summary("inc-a"));
    expect(a.has("inc-a")).toBe(true);
    expect(b.has("inc-a")).toBe(false);
    expect(b.list()).toEqual([]);
  });

  it("caps incidents per session", () => {
    const dir = new SqlDirectoryStore(memorySql());
    for (let i = 0; i < MAX_INCIDENTS_PER_SESSION; i++) {
      expect(dir.hasRoom()).toBe(true);
      expect(dir.add(summary(`inc-${i}`))).toBe(true);
    }
    expect(dir.hasRoom()).toBe(false);
    expect(dir.add(summary("inc-over"))).toBe(false);
  });

  it("never re-creates a removed entry from a late sync", () => {
    const dir = new SqlDirectoryStore(memorySql());
    dir.add(summary("inc-a"));
    dir.remove("inc-a");
    expect(dir.sync(summary("inc-a", 99))).toBe(false);
    expect(dir.has("inc-a")).toBe(false);
  });

  it("removes idempotently", () => {
    const dir = new SqlDirectoryStore(memorySql());
    dir.add(summary("inc-a"));
    dir.remove("inc-a");
    expect(() => dir.remove("inc-a")).not.toThrow();
    expect(dir.list()).toEqual([]);
  });

  it("records the session's absolute end once", () => {
    const dir = new SqlDirectoryStore(memorySql());
    dir.setSessionEnd(100);
    dir.setSessionEnd(999);
    expect(dir.sessionEnd()).toBe(100);
  });
});
