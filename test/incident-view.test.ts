import { describe, expect, it } from "vitest";
import {
  createErrorMessage,
  EMPTY_DRAFT,
  percentLeft,
  timeAgo,
  usageView,
  validateDraft
} from "../src/incident-view";
import { FIELD_LIMITS } from "../src/limits";

const DRAFT = {
  title: "  Checkout returns 502  ",
  severity: "SEV2" as const,
  target: "shop.example.test",
  description: "Synthetic: half of checkout requests fail."
};

describe("validateDraft", () => {
  it("trims and accepts a complete draft", () => {
    const result = validateDraft(DRAFT);
    expect(result).toEqual({
      ok: true,
      input: { ...DRAFT, title: "Checkout returns 502" }
    });
  });

  it("requires every field", () => {
    expect(validateDraft(EMPTY_DRAFT)).toEqual({
      ok: false,
      error: "Title is required."
    });
    expect(validateDraft({ ...DRAFT, target: "   " })).toEqual({
      ok: false,
      error: "Affected service or URL is required."
    });
  });

  it("enforces the server's length limits", () => {
    const result = validateDraft({
      ...DRAFT,
      description: "x".repeat(FIELD_LIMITS.description + 1)
    });
    expect(result.ok).toBe(false);
  });
});

describe("display helpers", () => {
  it("explains create errors", () => {
    expect(createErrorMessage("incident_limit")).toContain("limit of 20");
    expect(createErrorMessage(undefined)).toContain("try again");
  });

  it("formats relative times", () => {
    expect(timeAgo(1000, 1030)).toBe("just now");
    expect(timeAgo(1000, 1000 + 300)).toBe("5 min ago");
    expect(timeAgo(1000, 1000 + 3 * 3600)).toBe("3 h ago");
    expect(timeAgo(1000, 1000 + 2 * 86_400)).toBe("2 d ago");
  });

  it("clamps percentages", () => {
    expect(percentLeft(500, 2000)).toBe(25);
    expect(percentLeft(-5, 2000)).toBe(0);
    expect(percentLeft(10, 0)).toBe(0);
  });
});

describe("usageView", () => {
  const usage = {
    messagesLeft: 18,
    messagesPerDay: 20,
    sessionNeuronsLeft: 1500,
    sessionNeuronsPerDay: 2000,
    demoNeuronsLeft: 7000,
    demoNeuronsPerDay: 7000,
    resetsAt: "2026-12-10T00:00:00.000Z"
  };

  it("summarizes remaining budgets", () => {
    expect(usageView(usage)).toEqual({
      messages: "18 of 20 messages left today",
      session: 75,
      demo: 100,
      exhausted: null
    });
  });

  it("names the limit that stops chat", () => {
    expect(usageView({ ...usage, messagesLeft: 0 }).exhausted).toContain(
      "messages"
    );
    expect(usageView({ ...usage, sessionNeuronsLeft: 0 }).exhausted).toContain(
      "AI budget"
    );
    expect(usageView({ ...usage, demoNeuronsLeft: 0 }).exhausted).toContain(
      "demo"
    );
  });
});
