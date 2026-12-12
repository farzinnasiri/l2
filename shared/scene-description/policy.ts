export type SceneDescriptionLength = "quick" | "standard" | "extended";

/** Coach Turns. `closingFrom` is the earliest turn on which L2 may start wrapping up by itself. */
export const SCENE_DESCRIPTION_LENGTHS: Record<SceneDescriptionLength, { closingFrom: number; maximum: number }> = {
  quick: { closingFrom: 5, maximum: 12 },
  standard: { closingFrom: 9, maximum: 20 },
  extended: { closingFrom: 15, maximum: 29 },
};

export const SCENE_DESCRIPTION_MAXIMUM_TURNS = Math.max(
  ...Object.values(SCENE_DESCRIPTION_LENGTHS).map((length) => length.maximum),
);
export const SCENE_DESCRIPTION_MAX_WIND_DOWN_TURNS = 2;

/** Below this many learner-written replies there is too little to review. */
export const SCENE_DESCRIPTION_REVIEW_MINIMUM_REPLIES = 3;
/** A session counts toward the Learning Plan once the learner wrote this much, with this many real attempts in it. */
export const SCENE_DESCRIPTION_CREDIT_REPLIES = 5;
export const SCENE_DESCRIPTION_CREDIT_ATTEMPTS = 3;

export type SceneDescriptionSessionDirection = "continue" | "begin_closing" | "complete";

/** Sessions from before lengths existed run as standard. */
export function sceneDescriptionLength(length?: SceneDescriptionLength) {
  return SCENE_DESCRIPTION_LENGTHS[length ?? "standard"];
}

export function sceneDescriptionWindDownTurn(length?: SceneDescriptionLength) {
  return sceneDescriptionLength(length).maximum - SCENE_DESCRIPTION_MAX_WIND_DOWN_TURNS;
}

export function canFinishSceneDescription(authoredTurnCount: number) {
  return authoredTurnCount >= 1;
}

export function canReviewSceneDescription(authoredTurnCount: number) {
  return authoredTurnCount >= SCENE_DESCRIPTION_REVIEW_MINIMUM_REPLIES;
}

/** `attemptCount` is missing on sessions that started before attempts were counted; their replies stand in for it. */
export function sceneDescriptionEarnsCredit(input: { authoredTurnCount: number; attemptCount?: number }) {
  return input.authoredTurnCount >= SCENE_DESCRIPTION_CREDIT_REPLIES
    && (input.attemptCount ?? input.authoredTurnCount) >= SCENE_DESCRIPTION_CREDIT_ATTEMPTS;
}

export function advanceSceneDescriptionSession(input: {
  currentTurnCount: number;
  length?: SceneDescriptionLength;
  closingStartedAtTurn?: number;
  modelDirection: SceneDescriptionSessionDirection;
  /** L2 can't start wrapping up while a learning point is still open. The turn limit can. */
  hasOpenPoint?: boolean;
}) {
  const { closingFrom, maximum } = sceneDescriptionLength(input.length);
  const windDownTurn = sceneDescriptionWindDownTurn(input.length);
  const turnCount = input.currentTurnCount + 1;

  if (turnCount >= maximum) {
    return {
      turnCount,
      completed: true,
      closingStartedAtTurn: input.closingStartedAtTurn ?? windDownTurn,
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

  const shouldBeginClosing = turnCount >= windDownTurn
    || (turnCount >= closingFrom && input.modelDirection !== "continue" && !input.hasOpenPoint);

  return {
    turnCount,
    completed: false,
    closingStartedAtTurn: shouldBeginClosing ? turnCount : undefined,
    completionReason: undefined,
  };
}
