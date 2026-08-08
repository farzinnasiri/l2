import { describe, expect, it } from "vitest";
import { aiModelRoute, STANDARD_AI_MODEL_POLICY } from "./ai_model_policy";

describe("Reading Lab AI model policy", () => {
  it("uses high reasoning for final quality gates and low reasoning for orientation", () => {
    expect(aiModelRoute("readingReviewer").primary).toMatchObject({
      model: "gpt-5.6-luna",
      reasoningEffort: "high",
    });
    expect(aiModelRoute("readingStructurer").primary).toMatchObject({
      model: "gpt-5.6-luna",
      reasoningEffort: "high",
    });
    expect(aiModelRoute("readingOrientation").primary).toMatchObject({
      model: "gpt-5.6-luna",
      reasoningEffort: "low",
    });
    expect(STANDARD_AI_MODEL_POLICY.version).toBe(3);
  });
});
