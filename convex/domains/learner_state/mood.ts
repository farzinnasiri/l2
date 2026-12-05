import type { L2Expression } from "../../../shared/sensory/model";

export const DAILY_MOODS = [
  "very_low",
  "low",
  "okay",
  "good",
  "very_good",
] as const;

export type DailyMood = (typeof DAILY_MOODS)[number];

export type DailyMoodOption = {
  value: DailyMood;
  label: string;
  accessibleLabel: string;
  expression: L2Expression;
  color: string;
};

export const DAILY_MOOD_OPTIONS: readonly DailyMoodOption[] = [
  {
    value: "very_low",
    label: "Not feeling great",
    accessibleLabel: "Honestly, I am not feeling great",
    expression: "thinking",
    color: "oklch(0.49 0.1 286)",
  },
  {
    value: "low",
    label: "A little low",
    accessibleLabel: "I am feeling a little low",
    expression: "neutral",
    color: "oklch(0.53 0.09 246)",
  },
  {
    value: "okay",
    label: "Doing alright",
    accessibleLabel: "I am doing alright",
    expression: "happy",
    color: "oklch(0.52 0.07 184)",
  },
  {
    value: "good",
    label: "Feeling good",
    accessibleLabel: "I am feeling good",
    expression: "playful",
    color: "oklch(0.54 0.13 151)",
  },
  {
    value: "very_good",
    label: "Full of energy",
    accessibleLabel: "I am feeling great and full of energy",
    expression: "excited",
    color: "oklch(0.62 0.16 72)",
  },
];

const DAILY_MOOD_QUESTIONS = [
  (name: string | null, greeting: string) => name
    ? `${greeting}, ${name}. How are you feeling?`
    : `${greeting}. How are you feeling?`,
  (name: string | null) => name ? `Hey, ${name}. What’s the vibe today?` : "Hey. What’s the vibe today?",
  (name: string | null, greeting: string) => name
    ? `${greeting}. What kind of headspace are you in, ${name}?`
    : `${greeting}. What kind of headspace are you in?`,
  (name: string | null) => name ? `How’s your energy today, ${name}?` : "How’s your energy today?",
  (name: string | null) => name ? `Quick check-in, ${name}—how are you doing?` : "Quick check-in—how are you doing?",
  (name: string | null) => name ? `Where’s your head at today, ${name}?` : "Where’s your head at today?",
  (name: string | null, greeting: string) => name
    ? `${greeting}, ${name}. How’s today feeling so far?`
    : `${greeting}. How’s today feeling so far?`,
  (name: string | null) => name ? `What’s the mood today, ${name}?` : "What’s the mood today?",
  (name: string | null) => name ? `Hey, ${name}—how’s today treating you?` : "Hey—how’s today treating you?",
  (name: string | null) => name
    ? `Before we get into it, how are you feeling, ${name}?`
    : "Before we get into it, how are you feeling?",
] as const;

function stableIndex(value: string, length: number) {
  let hash = 0;
  for (const character of value) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  return hash % length;
}

function learnerFirstName(displayName?: string | null) {
  if (!displayName || displayName.includes("@")) return null;
  const candidate = displayName.trim().split(/\s+/)[0] ?? "";
  return candidate.replace(/[^\p{L}\p{M}'’-]/gu, "").slice(0, 40) || null;
}

export function timeGreeting(localHour: number) {
  if (localHour < 12) return "Good morning";
  if (localHour < 18) return "Good afternoon";
  return "Good evening";
}

export function dailyMoodQuestion(input: {
  learnerName?: string | null;
  learningProfileId: string;
  localDate: string;
  localHour: number;
}) {
  const name = learnerFirstName(input.learnerName);
  const question = DAILY_MOOD_QUESTIONS[
    stableIndex(`${input.learningProfileId}:${input.localDate}`, DAILY_MOOD_QUESTIONS.length)
  ];
  return question(name, timeGreeting(input.localHour));
}
