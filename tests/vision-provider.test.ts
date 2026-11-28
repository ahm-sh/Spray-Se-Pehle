import { describe, expect, it } from "vitest";
import { z } from "zod";
import { DEFAULT_GEMINI_MODEL, DiagnosisSchema, activeProvider, fallbackProvider, modelFor } from "../src/lib/vision";

describe("vision fallback provider", () => {
  it("uses the other provider only when its key exists", () => {
    expect(fallbackProvider("gemini", {})).toBeNull();
    expect(fallbackProvider("gemini", { ANTHROPIC_API_KEY: "x" })).toBe("claude");
    expect(fallbackProvider("claude", { GEMINI_API_KEY: "x" })).toBe("gemini");
  });
  it("can be forced or switched off", () => {
    expect(fallbackProvider("gemini", { ANTHROPIC_API_KEY: "x", VISION_FALLBACK_PROVIDER: "none" })).toBeNull();
    expect(fallbackProvider("gemini", { VISION_FALLBACK_PROVIDER: "claude" })).toBe("claude");
    expect(fallbackProvider("gemini", { VISION_FALLBACK_PROVIDER: "gemini" })).toBeNull();
  });
});

describe("vision provider selection", () => {
  it("VISION_PROVIDER wins when set", () => {
    expect(activeProvider({ VISION_PROVIDER: "gemini", ANTHROPIC_API_KEY: "x" })).toBe("gemini");
    expect(activeProvider({ VISION_PROVIDER: "Claude", GEMINI_API_KEY: "x" })).toBe("claude");
  });

  it("falls back to whichever key exists, Claude first", () => {
    expect(activeProvider({ GEMINI_API_KEY: "x" })).toBe("gemini");
    expect(activeProvider({ ANTHROPIC_API_KEY: "x", GEMINI_API_KEY: "y" })).toBe("claude");
    expect(activeProvider({ VISION_PROVIDER: "nonsense", GEMINI_API_KEY: "y" })).toBe("gemini");
  });

  it("Gemini model is configurable with a default", () => {
    expect(modelFor("gemini", {})).toBe(DEFAULT_GEMINI_MODEL);
    expect(modelFor("gemini", { GEMINI_MODEL: "gemini-custom" })).toBe("gemini-custom");
    expect(modelFor("claude", {})).toBe("claude-opus-5-5");
  });

  it("the shared schema converts to JSON Schema for Gemini", () => {
    const schema = z.toJSONSchema(DiagnosisSchema) as { properties: Record<string, unknown>; required: string[] };
    expect(Object.keys(schema.properties)).toEqual(
      expect.arrayContaining(["is_plant_photo", "crop", "problem", "confidence", "visible_evidence"]),
    );
    expect(schema.required).toContain("problem");
  });
});
