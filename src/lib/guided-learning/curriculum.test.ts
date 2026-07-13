import { describe, expect, it } from "vitest";
import { LEARNING_TARGET_CATEGORIES, customLearningTarget } from "@/lib/learning-targets/catalog";
import { formatTeachingBrief, hasTeachingBrief, teachingBriefFor } from "./curriculum";

describe("guided learning curriculum", () => {
  it("has an explicit teaching brief for every catalog target", () => {
    const targets = LEARNING_TARGET_CATEGORIES.flatMap((category) => category.targets);
    expect(targets).toHaveLength(39);
    expect(targets.filter((target) => !hasTeachingBrief(target.id))).toEqual([]);
  });

  it("gives custom requests a useful pedagogical fallback", () => {
    const target = customLearningTarget("understand football scores");
    const brief = teachingBriefFor(target);
    expect(brief.idea).toContain("communicative job");
    expect(formatTeachingBrief(target)).toContain("Credible evidence:");
  });
});
