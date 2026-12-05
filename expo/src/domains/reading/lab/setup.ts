export const READING_LAB_SETUP_STAGES = [
  "choice",
  "format",
  "topic",
  "length",
  "support",
  "review",
  "generating",
  "ready",
] as const;

export type ReadingLabSetupStage = (typeof READING_LAB_SETUP_STAGES)[number];

export const READING_LAB_PROGRESS_STEPS = ["Format", "Topic", "Length", "Support", "Review"] as const;

const SETUP_PROGRESS_STAGES: readonly ReadingLabSetupStage[] = ["format", "topic", "length", "support", "review"];

export function readingLabProgress(stage: ReadingLabSetupStage) {
  const activeStep = SETUP_PROGRESS_STAGES.indexOf(stage as (typeof SETUP_PROGRESS_STAGES)[number]);
  return activeStep >= 0
    ? { steps: READING_LAB_PROGRESS_STEPS, activeStep }
    : null;
}

export function readingLabPreviousStage(stage: ReadingLabSetupStage): ReadingLabSetupStage | "exit" {
  if (stage === "choice" || stage === "ready") return "exit";
  if (stage === "format") return "choice";
  if (stage === "topic") return "format";
  if (stage === "length") return "topic";
  if (stage === "support") return "length";
  if (stage === "review") return "support";
  if (stage === "generating") return "review";
  return "exit";
}
