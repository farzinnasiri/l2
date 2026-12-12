import { describe, expect, it } from "vitest";
import {
  SCENE_DESCRIPTION_LENGTHS,
  advanceSceneDescriptionSession,
  canFinishSceneDescription,
  sceneDescriptionEarnsCredit,
  type SceneDescriptionLength,
} from "./policy";

describe("Scene Description session policy", () => {
  it.each(Object.entries(SCENE_DESCRIPTION_LENGTHS))("a %s session winds down and always stops at its limit", (length, limits) => {
    const session = length as SceneDescriptionLength;
    const early = advanceSceneDescriptionSession({ currentTurnCount: limits.closingFrom - 2, length: session, modelDirection: "complete" });
    expect(early).toMatchObject({ completed: false, closingStartedAtTurn: undefined });

    const start = advanceSceneDescriptionSession({ currentTurnCount: limits.closingFrom - 1, length: session, modelDirection: "complete" });
    expect(start).toMatchObject({ completed: false, closingStartedAtTurn: limits.closingFrom });

    const forced = advanceSceneDescriptionSession({ currentTurnCount: limits.maximum - 3, length: session, modelDirection: "continue", hasOpenPoint: true });
    expect(forced).toMatchObject({ completed: false, closingStartedAtTurn: limits.maximum - 2 });

    const last = advanceSceneDescriptionSession({ currentTurnCount: limits.maximum - 1, length: session, modelDirection: "continue" });
    expect(last).toMatchObject({ completed: true, completionReason: "maximum_turns" });
  });

  it("doesn't let L2 wrap up while a point is open", () => {
    expect(advanceSceneDescriptionSession({ currentTurnCount: 10, modelDirection: "begin_closing", hasOpenPoint: true }))
      .toMatchObject({ completed: false, closingStartedAtTurn: undefined });
  });

  it("ends a wind-down when L2 says so, and after two turns at most", () => {
    expect(advanceSceneDescriptionSession({ currentTurnCount: 9, closingStartedAtTurn: 9, modelDirection: "complete" }))
      .toMatchObject({ completed: true, completionReason: "coach" });
    expect(advanceSceneDescriptionSession({ currentTurnCount: 10, closingStartedAtTurn: 9, modelDirection: "continue" }))
      .toMatchObject({ completed: true, completionReason: "coach" });
  });

  it("lets the learner leave after one reply, and gives credit only for real practice", () => {
    expect(canFinishSceneDescription(0)).toBe(false);
    expect(canFinishSceneDescription(1)).toBe(true);
    expect(sceneDescriptionEarnsCredit({ authoredTurnCount: 4, attemptCount: 4 })).toBe(false);
    expect(sceneDescriptionEarnsCredit({ authoredTurnCount: 8, attemptCount: 2 })).toBe(false);
    expect(sceneDescriptionEarnsCredit({ authoredTurnCount: 5, attemptCount: 3 })).toBe(true);
    expect(sceneDescriptionEarnsCredit({ authoredTurnCount: 10 })).toBe(true);
  });
});
