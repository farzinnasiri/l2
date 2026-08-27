import { describe, expect, it } from "vitest";
import { aiImageModelRoute, aiModelRoute, STANDARD_AI_MODEL_POLICY } from "./ai_model_policy";

describe("AI model policy", () => {
  it("uses high reasoning for final quality gates and low reasoning for orientation", () => {
    expect(aiModelRoute("readingReviewer").primary).toMatchObject({
      model: "gpt-5.6-luna",
      reasoningEffort: "high",
    });
    expect(aiModelRoute("guidedLearningReviewer").primary).toMatchObject({
      model: "gpt-5.6-luna",
      reasoningEffort: "high",
    });
    expect(aiModelRoute("sceneDescriptionReviewer").primary).toMatchObject({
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
    expect(STANDARD_AI_MODEL_POLICY.version).toBe(6);
    expect(aiModelRoute("generalConversation").primary).toEqual({
      provider: "openrouter",
      model: "x-ai/grok-4.6",
    });
    expect(aiImageModelRoute("sceneDescriptionImage")).toEqual({
      provider: "openrouter",
      model: "google/gemini-3.1-flash-lite-image",
    });
  });
});
