export const CATCH_UP_POLICY = {
  targetDays: 30,
  windowDays: 90,
  baseCredits: 2,
  returnCredits: 4,
  milestoneCredits: 2,
  maxTurns: 16,
  minimumMeaningfulTurns: 2,
  returnGapHours: 4,
} as const;

export const CATCH_UP_MILESTONES = [
  { days: 10, title: "Finding your words" },
  { days: 20, title: "Keeping the conversation going" },
  { days: 30, title: "Your life, in another language" },
  { days: 60, title: "More of the story" },
  { days: 90, title: "A familiar voice" },
] as const;

export type CatchUpPeriod = "morning" | "afternoon" | "evening";
// Leave one final attempt when L2 asks for the recap at the normal turn limit.
export function catchUpTurnLimit(phase?: "sharing" | "recap") {
  return CATCH_UP_POLICY.maxTurns + (phase === "recap" ? 1 : 0);
}

export function catchUpPeriod(localMinute: number): CatchUpPeriod {
  return localMinute < 12 * 60
    ? "morning"
    : localMinute < 18 * 60
      ? "afternoon"
      : "evening";
}

export type CatchUpProgress = {
  meaningful: boolean;
  independent: boolean;
  requestRecap: boolean;
  complete: boolean;
  observation: string;
};

export type CatchUpPromptContext = {
  phase: "sharing" | "recap";
  period: CatchUpPeriod;
  completedDays: number;
  targetDays: number;
  turnCount: number;
  meaningfulTurns: number;
  independentTurns: number;
  returnVisit: boolean;
  earlierLearnerTurns: string[];
};
