export type PracticeExample = { text: string; translation: string };

export type PracticeFrame = { text: string; prompt: string; instruction: string; hints: string[] };

export type PracticeSayHelp = {
  idea: string;
  word: PracticeExample;
  chunk: PracticeExample;
  frame: PracticeFrame;
  sentence: PracticeExample;
};

export type PracticeExplanation = {
  title: string;
  explanation: string;
  examples: PracticeExample[];
  contrast?: { instead: string; use: string };
  frame?: PracticeFrame;
};

export const PRACTICE_HINT_DEPTHS = ["clue", "start", "example"] as const;
export type PracticeHintDepth = (typeof PRACTICE_HINT_DEPTHS)[number];

export type PracticePreferences = {
  hint: PracticeHintDepth;
  feedback: "ask" | "each" | "review";
  alwaysTranslate: boolean;
};

export const DEFAULT_PRACTICE_PREFERENCES: PracticePreferences = { hint: "clue", feedback: "each", alwaysTranslate: false };

export function lessonPreferencesForLevel(proficiencyLevel: number | undefined): PracticePreferences {
  return { ...DEFAULT_PRACTICE_PREFERENCES, alwaysTranslate: (proficiencyLevel ?? 1) <= 1 };
}

export type PracticePointStatus = "open" | "helped" | "independent";
export type PracticePoint = { label: string; status: PracticePointStatus; example?: string };

export const MAX_PRACTICE_POINTS = 6;

export type PracticeSupport = "words" | "structure" | "sentence" | "correction" | "self_corrected";
