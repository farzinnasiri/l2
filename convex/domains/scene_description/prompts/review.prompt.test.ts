import { describe, expect, it } from "vitest";
import { buildSceneDescriptionReviewInstructions } from "./review.prompt";

describe("Scene Description review prompt", () => {
  it("keeps the review evidence-bound and the saved language bounded", () => {
    const prompt = buildSceneDescriptionReviewInstructions({
      learningLanguageName: "Italian",
      sceneTitle: "Al mercato",
      sceneSummary: "Two people compare vegetables at a market stall.",
    });

    expect(prompt).toContain("quick action were selected interface help");
    expect(prompt).toContain('id "observation"');
    expect(prompt).toContain('id "connection"');
    expect(prompt).toContain('id "expression"');
    expect(prompt).toContain("2-10 useful target-language words or phrases");
    expect(prompt).toContain("Aim for 4 or 5");
    expect(prompt).toContain("Do not claim mastery");
  });
});
