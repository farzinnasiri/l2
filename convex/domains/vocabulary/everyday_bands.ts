export const EVERYDAY_JOURNEY_POLICY = {
  termsPerStep: 10,
  termsPerPriority: 250,
  stepsPerPriority: 25,
  masteredToUnlock: 200,
} as const;

export const EVERYDAY_BANDS = [
  { priority: 1, label: "Essential", milestone: "Essential 250", color: "var(--primary)" },
  { priority: 2, label: "High-use", milestone: "Everyday 500", color: "var(--success)" },
  { priority: 3, label: "Situational", milestone: "Practical 750", color: "var(--learning-warning)" },
  { priority: 4, label: "Extended", milestone: "Everyday 1000", color: "var(--chart-4)" },
] as const;

export type EverydayPriority = (typeof EVERYDAY_BANDS)[number]["priority"];

export function everydayBand(priority: EverydayPriority) {
  return EVERYDAY_BANDS[priority - 1];
}
