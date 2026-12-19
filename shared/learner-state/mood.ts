
export const DAILY_MOODS = [
  "very_low",
  "low",
  "okay",
  "good",
  "very_good",
] as const;

export type DailyMood = (typeof DAILY_MOODS)[number];

