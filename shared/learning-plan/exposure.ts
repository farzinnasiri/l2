import { dailyPace, type DailyPace } from "../learning-profile/goal";

export const EXPOSURE_POLICY_VERSION = "outside_l2_v2";

export const COMPREHENSION_LEVELS = [
  {
    value: 0,
    label: "Hardly anything",
    detail: "You caught occasional words or sounds.",
    percentage: 15,
    multiplier: 0.15,
  },
  {
    value: 1,
    label: "A few parts",
    detail: "You understood roughly a third of it.",
    percentage: 35,
    multiplier: 0.35,
  },
  {
    value: 2,
    label: "The gist",
    detail: "You understood more than half.",
    percentage: 60,
    multiplier: 0.6,
  },
  {
    value: 3,
    label: "Most of it",
    detail: "You understood most of what was happening.",
    percentage: 85,
    multiplier: 0.85,
  },
  {
    value: 4,
    label: "Nearly all",
    detail: "You understood nearly everything without effort.",
    percentage: 100,
    multiplier: 1,
  },
] as const;

export type ComprehensionLevel = (typeof COMPREHENSION_LEVELS)[number]["value"];

export const EXPOSURE_SOURCES = [
  { value: "youtube", label: "YouTube", visualDefault: true },
  { value: "film_tv", label: "Film / TV", visualDefault: true },
  { value: "podcast", label: "Podcast", visualDefault: false },
  { value: "music", label: "Music", visualDefault: false },
  { value: "audiobook", label: "Audiobook", visualDefault: false },
  { value: "social_video", label: "Social video", visualDefault: true },
  { value: "other", label: "Other", visualDefault: undefined },
] as const;

export type ExposureSource = (typeof EXPOSURE_SOURCES)[number]["value"];

export const EXPOSURE_ATTENTION_MODES = [
  {
    value: "focused",
    label: "Focused",
    detail: "Trying to follow closely.",
  },
  {
    value: "casual",
    label: "Casual",
    detail: "Listening, with some attention elsewhere.",
  },
  {
    value: "background",
    label: "Passive",
    detail: "Mostly playing in the background.",
  },
] as const;

export type ExposureAttentionMode =
  (typeof EXPOSURE_ATTENTION_MODES)[number]["value"];

export const EXPOSURE_SUBTITLE_MODES = [
  { value: "none", label: "None" },
  { value: "learning_language", label: "Learning language" },
  { value: "interface_language", label: "English" },
  { value: "both", label: "Both" },
] as const;

export type ExposureSubtitleMode =
  (typeof EXPOSURE_SUBTITLE_MODES)[number]["value"];

export function sourceHasVisuals(source?: ExposureSource) {
  return EXPOSURE_SOURCES.find((item) => item.value === source)?.visualDefault;
}

export const EXPOSURE_TOPICS = [
  { value: "Everyday life", label: "Everyday life", emoji: "☕" },
  { value: "Culture", label: "Culture", emoji: "🎭" },
  { value: "Comedy", label: "Comedy", emoji: "😄" },
  { value: "News", label: "News", emoji: "📰" },
  { value: "Sport", label: "Sport", emoji: "⚽" },
  { value: "Technology", label: "Technology", emoji: "💻" },
  { value: "History", label: "History", emoji: "🏛️" },
  { value: "Science", label: "Science", emoji: "🔬" },
] as const;

const BASE_EFFECTIVE_MINUTES: Record<number, number> = {
  0: 8,
  1: 8,
  2: 10,
  3: 12,
  4: 15,
  5: 18,
  6: 22,
};

const PACE_MULTIPLIER: Record<DailyPace, number> = {
  light: 0.8,
  steady: 1,
  deep: 1.3,
};

export function comprehensionMultiplier(level: ComprehensionLevel) {
  return (
    COMPREHENSION_LEVELS.find((item) => item.value === level)?.multiplier ?? 0
  );
}

export function effectiveExposureMinutes(
  durationMinutes: number,
  level?: ComprehensionLevel,
) {
  return level === undefined ? 0 : durationMinutes * comprehensionMultiplier(level);
}

export function dailyExposureTarget(input: {
  proficiencyLevel: number;
  goal: { minutesPerDay: number; passive: readonly string[] };
  languageBattery: number;
  daysSinceActivity: number | null;
}) {
  const base =
    BASE_EFFECTIVE_MINUTES[input.proficiencyLevel] ?? BASE_EFFECTIVE_MINUTES[3];
  const recovering =
    input.languageBattery < 35 ||
    input.daysSinceActivity === null ||
    input.daysSinceActivity >= 3;
  const targetEffectiveMinutes = Math.max(
    5,
    Math.round(
      base * PACE_MULTIPLIER[dailyPace(input.goal.minutesPerDay)] * (input.goal.passive.length ? 1.2 : 0.8) * (recovering ? 0.8 : 1),
    ),
  );
  const suggestedMinutes = Math.ceil(targetEffectiveMinutes / 0.4 / 5) * 5;
  return { targetEffectiveMinutes, suggestedMinutes };
}

export function dailyExposureCredits(
  effectiveMinutes: number,
  targetEffectiveMinutes: number,
) {
  if (effectiveMinutes <= 0 || targetEffectiveMinutes <= 0) return 0;
  return Math.min(3, (effectiveMinutes / targetEffectiveMinutes) * 3);
}

export function formatExposureDuration(minutes: number) {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return remainder ? `${hours}h ${remainder}m` : `${hours}h`;
}
