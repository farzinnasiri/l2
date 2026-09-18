import { describe, expect, it } from "vitest";
import { nextGuidedLearningRecommendation } from "./recommendation";
import type { GuidedLearningProgressSnapshot } from "./recommendation";

function next(progress: GuidedLearningProgressSnapshot[] = []) {
  return nextGuidedLearningRecommendation({
    languageCode: "it",
    levelId: 1,
    progress,
  });
}

describe("Learn with L2 recommendations", () => {
  it("starts with the first available lesson, then advances its practices in order", () => {
    const topicId = "it.a1.nouns-and-articles";
    expect(next()).toMatchObject({
      track: "essentials",
      selection: { mode: "lesson", topicId, practiceSlotId: null },
    });

    expect(next([{
      topicId,
      lessonCompletedAt: 100,
      passedPracticeSlotIds: [],
      updatedAt: 100,
    }])).toMatchObject({
      track: "essentials",
      selection: {
        mode: "practice",
        topicId,
        practiceSlotId: `${topicId}.practice-1`,
      },
    });

    expect(next([{
      topicId,
      lessonCompletedAt: 100,
      passedPracticeSlotIds: [`${topicId}.practice-1`],
      latestPracticePassed: true,
      latestPracticeSlotId: `${topicId}.practice-1`,
      lastPracticedAt: 200,
      updatedAt: 200,
    }])?.selection.practiceSlotId).toBe(`${topicId}.practice-2`);
  });

  it("keeps a failed practice as the next repair", () => {
    const topicId = "it.a1.nouns-and-articles";
    expect(next([{
      topicId,
      lessonCompletedAt: 100,
      passedPracticeSlotIds: [],
      latestPracticePassed: false,
      latestPracticeSlotId: `${topicId}.practice-1`,
      lastPracticedAt: 200,
      updatedAt: 200,
    }])).toMatchObject({
      retry: true,
      selection: { practiceSlotId: `${topicId}.practice-1` },
    });
  });

  it("moves to communication practice after completing a chapter", () => {
    const topicId = "it.a1.nouns-and-articles";
    expect(next([{
      topicId,
      lessonCompletedAt: 100,
      passedPracticeSlotIds: [
        `${topicId}.practice-1`,
        `${topicId}.practice-2`,
        `${topicId}.practice-3`,
      ],
      latestPracticePassed: true,
      lastPassedAt: 300,
      updatedAt: 300,
    }])).toMatchObject({
      track: "communication",
      selection: {
        mode: "practice",
        topicId: "it.communication.conversation.start.l1",
        familyId: "conversation",
        targetId: "start",
      },
    });
  });

  it("recommends the latest failed communication target before new coverage", () => {
    expect(next([{
      topicId: "it.communication.repair.repeat.l1",
      passedPracticeSlotIds: [],
      latestPracticePassed: false,
      latestPracticeSlotId: null,
      lastPracticedAt: 400,
      updatedAt: 400,
    }])).toMatchObject({
      track: "communication",
      retry: true,
      selection: {
        topicId: "it.communication.repair.repeat.l1",
        familyId: "repair",
        targetId: "repeat",
      },
    });
  });
});
