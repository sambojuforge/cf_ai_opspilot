import { describe, expect, it } from "vitest";
import {
  deleteAllIncidents,
  deleteIncident,
  type DeletionPorts
} from "../src/deletion";

function fakeSession(ids: string[], failPurge = new Set<string>()) {
  const directory = new Set(ids);
  const purged: string[] = [];
  const ports: DeletionPorts = {
    ids: async () => [...directory],
    has: async (id) => directory.has(id),
    purge: async (id) => {
      if (failPurge.has(id)) throw new Error("purge failed");
      purged.push(id);
    },
    remove: async (id) => {
      directory.delete(id);
    }
  };
  return { ports, directory, purged };
}

describe("user deletion", () => {
  it("deletes every incident and its directory entry", async () => {
    const s = fakeSession(["a", "b"]);
    expect(await deleteAllIncidents(s.ports)).toEqual({
      deleted: ["a", "b"],
      failed: []
    });
    expect(s.purged).toEqual(["a", "b"]);
    expect(s.directory.size).toBe(0);
  });

  it("keeps the entry of an incident whose purge failed, so it can be retried", async () => {
    const s = fakeSession(["a", "b"], new Set(["a"]));
    expect(await deleteAllIncidents(s.ports)).toEqual({
      deleted: ["b"],
      failed: ["a"]
    });
    expect([...s.directory]).toEqual(["a"]);
  });

  it("is idempotent and safe when requests overlap", async () => {
    const s = fakeSession(["a"]);
    const results = await Promise.all([
      deleteIncident(s.ports, "a"),
      deleteIncident(s.ports, "a"),
      deleteAllIncidents(s.ports)
    ]);
    expect(results[0]).toBe("deleted");
    expect(s.directory.size).toBe(0);
    expect(await deleteIncident(s.ports, "a")).toBe("absent");
  });

  it("only touches ids in the caller's own directory", async () => {
    const mine = fakeSession(["a"]);
    expect(await deleteIncident(mine.ports, "someone-elses")).toBe("absent");
    expect(mine.purged).toEqual([]);
  });
});
