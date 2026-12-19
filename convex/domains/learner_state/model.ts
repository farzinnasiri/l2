
export type MomentumLevel = "above_baseline" | "near_baseline" | "below_baseline";
export type MomentumDirection = "rising" | "steady" | "falling";

export type LearningStateMeasures = {
  battery: {
    score: number;
    daysSinceActivity: number | null;
  };
  consistency: {
    score: number;
    activeDays: number;
  };
  momentum: {
    score: number;
    level: MomentumLevel;
    direction: MomentumDirection;
    returning: boolean;
  };
  lastMeaningfulActivityAt: number | null;
};

