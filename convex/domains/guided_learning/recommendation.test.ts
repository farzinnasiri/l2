import { describe, expect, it } from "vitest";
import { nextGuidedLearningRecommendation } from "./recommendation";
import type { GuidedLearningProgressSnapshot } from "./recommendation";

function next(progress: GuidedLearningProgressSnapshot[] = [], levelId = 1) {
  return nextGuidedLearningRecommendation({
    languageCode: "it",
    levelId,
    progress,
  });
}

describe("Learn with L2 recommendations", () => {
  it.each([0, 1])("starts Italian level %i with functional exchanges on the A1 content IDs", (levelId) => {
    expect(next([], levelId)).toMatchObject({
      track: "communication",
      selection: {
        mode: "practice",
        topicId: "it.communication.conversation.start.l1",
        familyId: "conversation",
        targetId: "start",
      },
    });
  });

  it("prioritizes small talk, requests, and repair before opening a grammar chapter on a tie", () => {
    const progress: GuidedLearningProgressSnapshot[] = [];
    const targets = [
      "conversation.start",
      "conversation.small-talk",
      "negotiation.request",
      "repair.repeat",
      "repair.slow",
    ];
    for (const target of targets) {
      const topicId = `it.communication.${target}.l1`;
      expect(next(progress)?.selection.topicId).toBe(topicId);
      progress.push({
        topicId,
        passedPracticeSlotIds: [],
        latestPracticePassed: true,
        lastPassedAt: 100,
        updatedAt: 100,
      });
    }
    expect(next(progress)?.track).toBe("essentials");
    expect(next([], 2)?.track).toBe("essentials");
  });

  it("continues an open chapter with its next unfinished practice", () => {
    const topicId = "it.a1.nouns-and-articles";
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

  it("recommends the latest failed communication target even if it was selected outside the early sequence", () => {
    expect(next([{
      topicId: "it.communication.information.details.l1",
      passedPracticeSlotIds: [],
      latestPracticePassed: false,
      latestPracticeSlotId: null,
      lastPracticedAt: 400,
      updatedAt: 400,
    }], 0)).toMatchObject({
      track: "communication",
      retry: true,
      selection: {
        topicId: "it.communication.information.details.l1",
        familyId: "information",
        targetId: "details",
      },
    });
  });
});
