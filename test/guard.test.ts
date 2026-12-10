import { describe, expect, it } from "vitest";
import {
  agentName,
  authorizeAgent,
  isSameOrigin,
  needsOriginCheck
} from "../src/guard";

const SESSION = "AAAAAAAAAAAAAAAAAAAAAA";
const OTHER = "BBBBBBBBBBBBBBBBBBBBBB";
const INCIDENT = "inc-0123456789abcdef";

describe("authorizeAgent", () => {
  it("allows the caller's own agent", () => {
    expect(
      authorizeAgent(SESSION, "IncidentAgent", agentName(SESSION, INCIDENT)).ok
    ).toBe(true);
  });

  it("refuses another session's agent", () => {
    expect(
      authorizeAgent(SESSION, "IncidentAgent", agentName(OTHER, INCIDENT))
    ).toEqual({
      ok: false,
      reason: "owner"
    });
  });

  it("refuses classes that are not routable, including internal ones", () => {
    for (const className of ["SessionDirectory", "UsageLedger", "ChatAgent"]) {
      expect(
        authorizeAgent(SESSION, className, agentName(SESSION, INCIDENT)).ok
      ).toBe(false);
    }
  });

  it("refuses malformed instance names", () => {
    for (const name of [
      SESSION,
      `${SESSION}:`,
      `${SESSION}:../x`,
      `${SESSION}:${"a".repeat(65)}`,
      `${SESSION}:inc-0123456789ABCDEF`,
      `${SESSION}:default`
    ]) {
      expect(authorizeAgent(SESSION, "IncidentAgent", name).ok).toBe(false);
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
