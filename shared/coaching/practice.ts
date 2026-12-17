/**
 * What every practice mode (Describe a scene, Roleplay, Learn with L2, Reading Lab) shares:
 * the help ladder, the "How L2 helps" settings and the language points a review lists.
 * Each mode supplies its own content; these shapes stay the same everywhere.
 */

export type PracticeExample = { text: string; translation: string };

/** A sentence beginning that stops right before the one detail the learner adds. */
export type PracticeFrame = { text: string; prompt: string; instruction: string; hints: string[] };

/** Help with one thought, from the smallest clue to the whole sentence. */
export type PracticeSayHelp = {
  idea: string;
  word: PracticeExample;
  chunk: PracticeExample;
  frame: PracticeFrame;
  sentence: PracticeExample;
};

/** "Why?" on one of L2's replies. */
export type PracticeExplanation = {
  title: string;
  explanation: string;
  examples: PracticeExample[];
  contrast?: { instead: string; use: string };
  frame?: PracticeFrame;
};

export const PRACTICE_HINT_DEPTHS = ["clue", "start", "example"] as const;
export type PracticeHintDepth = (typeof PRACTICE_HINT_DEPTHS)[number];

/** How L2 helps during one practice. `feedback` only changes modes where L2 corrects as it goes. */
export type PracticePreferences = {
  hint: PracticeHintDepth;
  feedback: "ask" | "each" | "review";
  alwaysTranslate: boolean;
};

export const DEFAULT_PRACTICE_PREFERENCES: PracticePreferences = { hint: "clue", feedback: "each", alwaysTranslate: false };

/** One language point and how far the learner got with it on their own. */
export type PracticePointStatus = "open" | "helped" | "independent";
export type PracticePoint = { label: string; status: PracticePointStatus; example?: string };

export const MAX_PRACTICE_POINTS = 6;

/** Help that went into the reply being written. It goes with the reply, so L2 knows what the learner built alone. */
export type PracticeSupport = "words" | "structure" | "sentence" | "correction" | "self_corrected";
