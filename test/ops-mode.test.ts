/**
 * Kill switch (prompt entry 20): mode parsing fails closed, and model calls
 * are never retried automatically.
 */
import { describe, expect, it } from "vitest";
import { modelCallSettings } from "../src/model-request";
import {
  AI_PAUSED_REPLY,
  allowsAI,
  allowsDynamic,
  MAINTENANCE_REPLY,
  opsMode
} from "../src/ops-mode";

describe("operating mode", () => {
  it("accepts the three modes exactly", () => {
    expect(opsMode("NORMAL")).toBe("NORMAL");
    expect(opsMode("AI_PAUSED")).toBe("AI_PAUSED");
    expect(opsMode("MAINTENANCE")).toBe("MAINTENANCE");
  });

  it("fails closed: missing or unknown values mean maintenance", () => {
    for (const value of [undefined, null, "", "normal", " NORMAL", "OFF", 1])
      expect(opsMode(value)).toBe("MAINTENANCE");
  });

  it("AI only runs in NORMAL; requests are served unless in maintenance", () => {
    expect(allowsAI("NORMAL")).toBe(true);
    expect(allowsAI("AI_PAUSED")).toBe(false);
    expect(allowsAI("MAINTENANCE")).toBe(false);
    expect(allowsDynamic("NORMAL")).toBe(true);
    expect(allowsDynamic("AI_PAUSED")).toBe(true);
    expect(allowsDynamic("MAINTENANCE")).toBe(false);
  });

  it("has plain messages for users", () => {
    expect(AI_PAUSED_REPLY).toMatch(/paused/);
    expect(MAINTENANCE_REPLY).toMatch(/maintenance/);
  });
});

describe("retries", () => {
  it("never retries a model call automatically", () => {
    expect(modelCallSettings.maxRetries).toBe(0);
  });
});
