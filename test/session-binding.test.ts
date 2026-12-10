import { describe, expect, it } from "vitest";
import {
  isConnectionExpired,
  readSessionHeaders,
  SESSION_ENDS_HEADER,
  SESSION_EXPIRES_HEADER,
  stripSessionHeaders,
  withSessionHeaders
} from "../src/session-binding";

const NOW = 1_800_000_000;
const URL = "http://127.0.0.1:5173/agents/incident-agent/x";

describe("session expiry on WebSocket connections", () => {
  it("drops client-supplied session headers", () => {
    const forged = new Request(URL, {
      headers: {
        [SESSION_EXPIRES_HEADER]: "9999999999",
        [SESSION_ENDS_HEADER]: "9999999999"
      }
    });
    expect(readSessionHeaders(stripSessionHeaders(forged))).toBeNull();
  });

  it("passes the verified expiry from the Worker to the agent", () => {
    const request = withSessionHeaders(new Request(URL), {
      expiresAt: NOW + 60,
      endsAt: NOW + 600
    });
    expect(readSessionHeaders(request)).toEqual({
      expiresAt: NOW + 60,
      endsAt: NOW + 600
    });
  });

  it("fails closed when the expiry is missing or malformed", () => {
    expect(readSessionHeaders(new Request(URL))).toBeNull();
    const bad = new Request(URL, {
      headers: { [SESSION_EXPIRES_HEADER]: "soon", [SESSION_ENDS_HEADER]: "1" }
    });
    expect(readSessionHeaders(bad)).toBeNull();
    expect(isConnectionExpired(null, NOW)).toBe(true);
    expect(isConnectionExpired({}, NOW)).toBe(true);
  });

  it("closes a connection once its session has expired", () => {
    expect(isConnectionExpired({ expiresAt: NOW + 1 }, NOW)).toBe(false);
    expect(isConnectionExpired({ expiresAt: NOW }, NOW)).toBe(true);
  });
});
