export const SCENE_DESCRIPTION_MINIMUM_TURNS = 10;
export const SCENE_DESCRIPTION_MAXIMUM_TURNS = 25;
export const SCENE_DESCRIPTION_FORCED_WIND_DOWN_TURN = 23;
export const SCENE_DESCRIPTION_MAX_WIND_DOWN_TURNS = 2;

export type SceneDescriptionSessionDirection = "continue" | "begin_closing" | "complete";

export function canFinishSceneDescription(turnCount: number) {
  return turnCount >= SCENE_DESCRIPTION_MINIMUM_TURNS;
}

export function advanceSceneDescriptionSession(input: {
  currentTurnCount: number;
  closingStartedAtTurn?: number;
  modelDirection: SceneDescriptionSessionDirection;
}) {
  const turnCount = input.currentTurnCount + 1;

  if (turnCount >= SCENE_DESCRIPTION_MAXIMUM_TURNS) {
    return {
      turnCount,
      completed: true,
      closingStartedAtTurn: input.closingStartedAtTurn ?? SCENE_DESCRIPTION_FORCED_WIND_DOWN_TURN,
      completionReason: "maximum_turns" as const,
    };
  }

  if (input.closingStartedAtTurn !== undefined) {
    const closingTurns = turnCount - input.closingStartedAtTurn;
    const completed = (
      (input.modelDirection === "complete" && closingTurns >= 1)
      || closingTurns >= SCENE_DESCRIPTION_MAX_WIND_DOWN_TURNS
    );
    return {
      turnCount,
      completed,
      closingStartedAtTurn: input.closingStartedAtTurn,
      completionReason: completed ? "coach" as const : undefined,
    };
  }

  const shouldBeginClosing = turnCount >= SCENE_DESCRIPTION_FORCED_WIND_DOWN_TURN
    || (
      turnCount >= SCENE_DESCRIPTION_MINIMUM_TURNS
      && input.modelDirection !== "continue"
    );

  return {
    turnCount,
    completed: false,
    closingStartedAtTurn: shouldBeginClosing ? turnCount : undefined,
    completionReason: undefined,
  };
}
