import { describe, expect, it } from "vitest";
import {
  DEFAULT_MODEL_KEY,
  MODELS,
  neuronsForModel,
  resolveModel
} from "../src/models";
import { neuronsFor } from "../src/usage";

describe("model configuration", () => {
  it("uses the default model when none is configured", () => {
    expect(resolveModel(undefined)).toBe(MODELS[DEFAULT_MODEL_KEY]);
    expect(resolveModel("  ")).toBe(MODELS[DEFAULT_MODEL_KEY]);
  });

  it("resolves a known key", () => {
    expect(resolveModel("llama-4-scout")?.id).toBe(
      "@cf/meta/llama-4-scout-17b-16e-instruct"
    );
  });

  it("refuses an unknown key instead of falling back", () => {
    expect(resolveModel("gpt-5")).toBeNull();
    expect(resolveModel("@cf/meta/llama-3.3-70b-instruct-fp8-fast")).toBeNull();
  });

  it("prices each model with its own published rates", () => {
    expect(neuronsForModel(MODELS["llama-3.3"], 1_000_000, 0)).toBe(26_668);
    expect(neuronsForModel(MODELS["llama-4-scout"], 0, 1_000_000)).toBe(77_273);
    expect(neuronsFor(6_000, 512)).toBe(
      neuronsForModel(MODELS[DEFAULT_MODEL_KEY], 6_000, 512)
    );
  });
});
