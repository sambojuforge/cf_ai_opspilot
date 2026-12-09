import { describe, expect, it } from "vitest";
import {
  agentName,
  authorizeAgent,
  isSameOrigin,
  needsOriginCheck
} from "../src/guard";

const SESSION = "AAAAAAAAAAAAAAAAAAAAAA";
const OTHER = "BBBBBBBBBBBBBBBBBBBBBB";

describe("authorizeAgent", () => {
  it("allows the caller's own agent", () => {
    expect(
      authorizeAgent(SESSION, "ChatAgent", agentName(SESSION, "default")).ok
    ).toBe(true);
  });

  it("refuses another session's agent", () => {
    expect(
      authorizeAgent(SESSION, "ChatAgent", agentName(OTHER, "default"))
    ).toEqual({
      ok: false,
      reason: "owner"
    });
  });

  it("refuses classes that are not routable", () => {
    expect(
      authorizeAgent(SESSION, "UsageLedger", agentName(SESSION, "default")).ok
    ).toBe(false);
  });

  it("refuses malformed instance names", () => {
    for (const name of [
      SESSION,
      `${SESSION}:`,
      `${SESSION}:../x`,
      `${SESSION}:${"a".repeat(65)}`
    ]) {
      expect(authorizeAgent(SESSION, "ChatAgent", name).ok).toBe(false);
    }
  });
});

describe("origin checks", () => {
  it("requires same origin for WebSocket upgrades and writes", () => {
    const ws = new Request("http://127.0.0.1:5173/agents/x", {
      headers: { Upgrade: "websocket", Origin: "http://127.0.0.1:5173" }
    });
    expect(needsOriginCheck(ws)).toBe(true);
    expect(isSameOrigin(ws)).toBe(true);

    const foreign = new Request("http://127.0.0.1:5173/agents/x", {
      method: "POST",
      headers: { Origin: "https://attacker.example" }
    });
    expect(needsOriginCheck(foreign)).toBe(true);
    expect(isSameOrigin(foreign)).toBe(false);

    const missing = new Request("http://127.0.0.1:5173/agents/x", {
      method: "POST"
    });
    expect(isSameOrigin(missing)).toBe(false);
  });

  it("does not require Origin for plain reads", () => {
    expect(
      needsOriginCheck(new Request("http://127.0.0.1:5173/api/session"))
    ).toBe(false);
  });
});
