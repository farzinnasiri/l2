import { describe, expect, it } from "vitest";
import {
  SCENE_DESCRIPTION_MAXIMUM_TURNS,
  advanceSceneDescriptionSession,
  canFinishSceneDescription,
} from "./policy";

describe("Scene Description session policy", () => {
  it("never closes before ten Coach Turns", () => {
    expect(advanceSceneDescriptionSession({
      currentTurnCount: 8,
      modelDirection: "complete",
    })).toMatchObject({ turnCount: 9, completed: false, closingStartedAtTurn: undefined });
    expect(canFinishSceneDescription(9)).toBe(false);
    expect(canFinishSceneDescription(10)).toBe(true);
  });

  it("turns a coach close decision into a gradual wind-down", () => {
    const start = advanceSceneDescriptionSession({
      currentTurnCount: 9,
      modelDirection: "complete",
    });
    expect(start).toMatchObject({ turnCount: 10, completed: false, closingStartedAtTurn: 10 });

    const finish = advanceSceneDescriptionSession({
      currentTurnCount: 10,
      closingStartedAtTurn: 10,
      modelDirection: "complete",
    });
    expect(finish).toMatchObject({ turnCount: 11, completed: true, completionReason: "coach" });
  });

  it("begins winding down by turn 23 and always finishes at 25", () => {
    const windDown = advanceSceneDescriptionSession({
      currentTurnCount: 22,
      modelDirection: "continue",
    });
    expect(windDown).toMatchObject({ turnCount: 23, completed: false, closingStartedAtTurn: 23 });

    const maximum = advanceSceneDescriptionSession({
      currentTurnCount: SCENE_DESCRIPTION_MAXIMUM_TURNS - 1,
      closingStartedAtTurn: 23,
      modelDirection: "continue",
    });
    expect(maximum).toMatchObject({
      turnCount: SCENE_DESCRIPTION_MAXIMUM_TURNS,
      completed: true,
      completionReason: "maximum_turns",
    });
  });
});
