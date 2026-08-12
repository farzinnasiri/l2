import { describe, expect, it } from "vitest";

import type { GuidedLearningActivityLaunch } from "@/domains/learning-plan/model";

import { resolveCoachLearningActivityEntry } from "./learning-activity-entry";

describe("resolveCoachLearningActivityEntry", () => {
  it("opens a guided Learning Activity in Chat with its assigned target", () => {
    const launch: GuidedLearningActivityLaunch = {
      kind: "guided_learning",
      target: {
        id: "recurring:initiative_and_follow_through",
        categoryId: "communication",
        label: "Take initiative and follow through",
        outcome: "Carry the practical task to its next clear step.",
        strategy: "communication",
      },
      difficulty: "adaptive",
    };

    expect(resolveCoachLearningActivityEntry(launch)).toEqual(launch);
  });
});
