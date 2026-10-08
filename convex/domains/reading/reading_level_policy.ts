import { PROFICIENCY_LEVELS } from "../../../src/domains/learning-profile/profile-options";

export type ReadingLabDifficulty = "simple" | "adaptive" | "challenge";

export type ReadingLevelPolicy = {
  level: number;
  label: string;
  vocabulary: string;
  grammar: string;
  sentenceTarget: string;
  features: string;
  contentStrategy: string;
  targetSentenceWords: { min: number; max: number };
  hardMaxSentenceWords: number;
  maxLongSentenceRatio: number;
  maxShortSentenceRatio: number;
};

type ReadingLevelDetails = Omit<ReadingLevelPolicy, "level" | "label" | "vocabulary" | "sentenceTarget" | "features"> & {
  vocabularyOverride?: string;
  featuresOverride?: string;
};

const READING_LEVEL_DETAILS: Record<number, ReadingLevelDetails> = {
  0: { vocabularyOverride: "Introduce only a handful of concrete everyday words. Keep the source tiny and give the learner meaning through the existing translation support.", featuresOverride: "No idioms or assumed vocabulary. Use repeatable first exchanges.", grammar: "Single-clause present-tense phrases. No assumed grammar knowledge.", contentStrategy: "One familiar person and one concrete need. Repeat useful chunks without adding complexity.", targetSentenceWords: { min: 2, max: 5 }, hardMaxSentenceWords: 8, maxLongSentenceRatio: 0.15, maxShortSentenceRatio: 0.65 },
  1: {
    vocabularyOverride: "Use high-frequency beginner vocabulary. Allow a few concrete topic nouns needed for the situation when context makes them clear. Avoid literary wording, abstract synonyms, and dense lexical variety.",
    featuresOverride: "No idioms or subjunctive. Do not interrupt the source text with teaching explanations; translations and learner-initiated help provide the scaffold.",
    grammar: "Use present tense. Avoid compound tenses, conditional, subjunctive, passive voice, and nested clauses.",
    contentStrategy: "Keep adult subject matter concrete: at most two named people, one immediate situation, visible actions, needs, choices, and direct consequences. Choose an ongoing or habitual timeframe that can be narrated naturally in the present; do not describe completed past events as if they are happening now. Express one idea at a time and minimize pronoun-reference tracking.",
    targetSentenceWords: { min: 5, max: 8 },
    hardMaxSentenceWords: 12,
    maxLongSentenceRatio: 0.15,
    maxShortSentenceRatio: 0.55,
  },
  2: {
    vocabularyOverride: "Use high-frequency everyday vocabulary plus a small number of concrete topic words that are understandable from context.",
    featuresOverride: "Use only very common fixed expressions. Keep cultural references immediately understandable from context without inserting teaching notes into the source.",
    grammar: "Use present tense and common simple-past forms. Prefer one clause; use basic coordination such as and, but, and or.",
    contentStrategy: "Use familiar situations and concrete reasons. An adult voice is welcome, but abstract ideas must be paraphrased through everyday examples.",
    targetSentenceWords: { min: 6, max: 10 },
    hardMaxSentenceWords: 16,
    maxLongSentenceRatio: 0.2,
    maxShortSentenceRatio: 0.45,
  },
  3: {
    grammar: "Use common tenses and straightforward subordinate clauses. Avoid stacking multiple dependent clauses in one sentence.",
    contentStrategy: "Develop a clear idea through concrete examples, then allow a modest amount of explanation or reflection.",
    targetSentenceWords: { min: 8, max: 14 },
    hardMaxSentenceWords: 22,
    maxLongSentenceRatio: 0.25,
    maxShortSentenceRatio: 0.4,
  },
  4: {
    grammar: "Use the normal tense system, including conditional and future when useful. Keep syntactic nesting controlled.",
    contentStrategy: "Allow argument, implication, and humor while keeping the line of thought easy to follow on a first reading.",
    targetSentenceWords: { min: 10, max: 18 },
    hardMaxSentenceWords: 28,
    maxLongSentenceRatio: 0.3,
    maxShortSentenceRatio: 0.4,
  },
  5: {
    grammar: "Use complex tenses and subordinate structures naturally, but avoid complexity that does not improve meaning or voice.",
    contentStrategy: "Nuance, abstraction, and cultural texture are welcome. Preserve clarity and purposeful paragraph movement.",
    targetSentenceWords: { min: 10, max: 22 },
    hardMaxSentenceWords: 34,
    maxLongSentenceRatio: 0.35,
    maxShortSentenceRatio: 0.4,
  },
  6: {
    grammar: "Use the full natural grammatical range of the language.",
    contentStrategy: "Write for a highly proficient adult reader with native rhythm, precision, and genre-appropriate complexity.",
    targetSentenceWords: { min: 10, max: 26 },
    hardMaxSentenceWords: 42,
    maxLongSentenceRatio: 0.4,
    maxShortSentenceRatio: 0.4,
  },
};

function clampLevel(level: number) {
  if (!Number.isFinite(level)) return 1;
  return Math.min(6, Math.max(0, Math.round(level)));
}

export function targetReadingLevel(profileLevel: number, difficulty: ReadingLabDifficulty) {
  const base = clampLevel(profileLevel);
  return difficulty === "challenge" ? Math.min(6, base + 1) : base;
}

export function readingLevelPolicy(level: number): ReadingLevelPolicy {
  const normalizedLevel = clampLevel(level);
  const profileLevel = PROFICIENCY_LEVELS.find((entry) => entry.id === normalizedLevel);
  const details = READING_LEVEL_DETAILS[normalizedLevel];
  if (!profileLevel || !details) throw new Error(`Unsupported reading level: ${level}`);
  const { vocabularyOverride, featuresOverride, ...policyDetails } = details;
  return {
    level: normalizedLevel,
    label: profileLevel.level,
    vocabulary: vocabularyOverride ?? profileLevel.vocabulary,
    sentenceTarget: profileLevel.sentenceLength,
    features: featuresOverride ?? profileLevel.features,
    ...policyDetails,
  };
}

export function readingDifficultyGuidance(difficulty: ReadingLabDifficulty, targetLevel: number) {
  if (difficulty === "simple") {
    return "Stay comfortably inside this level. Prefer the most familiar vocabulary and grammatical forms permitted by the policy.";
  }
  if (difficulty === "challenge") {
    if (targetLevel === 6) {
      return "Use the full natural range of level 6 with a demanding idea or genre, but never add obscurity merely to signal difficulty.";
    }
    return "Use the next level's range, but keep the reading coherent and independently understandable. Difficulty must come from useful language, not obscurity.";
  }
  return "Use the full range of this level and occasionally approach its upper edge, while keeping every sentence within the policy.";
}

export function readingLevelPrompt(policy: ReadingLevelPolicy, difficulty: ReadingLabDifficulty) {
  return `
LEARNER LANGUAGE POLICY — NON-NEGOTIABLE:
- Target: ${policy.label} (internal level ${policy.level}/6).
- Vocabulary: ${policy.vocabulary}
- Grammar: ${policy.grammar}
- Sentence shape: ${policy.sentenceTarget}
- Language features: ${policy.features}
- Content strategy: ${policy.contentStrategy}
- Difficulty mode: ${readingDifficultyGuidance(difficulty, policy.level)}
- Adult does not mean linguistically advanced. Preserve adult dignity through the situation and point of view, never by exceeding this language policy.
- When editorial ambition conflicts with comprehensibility, comprehensibility wins.
`.trim();
}

function countWords(text: string) {
  return text.trim().split(/\s+/u).filter(Boolean).length;
}

export function validateReadingLevelFit(sentences: string[], policy: ReadingLevelPolicy) {
  if (sentences.length === 0) return ["The reading has no sentence objects."];

  const lengths = sentences.map((sentence) => countWords(sentence));
  const issues: string[] = [];
  const overHardLimit = lengths
    .map((words, index) => ({ words, index }))
    .filter(({ words }) => words > policy.hardMaxSentenceWords);
  if (overHardLimit.length > 0) {
    const examples = overHardLimit.slice(0, 3).map(({ words, index }) => `sentence ${index + 1}: ${words} words`).join(", ");
    issues.push(`Sentence length exceeds the level ${policy.level} hard limit of ${policy.hardMaxSentenceWords} words (${examples}).`);
  }

  const longSentenceCount = lengths.filter((words) => words > policy.targetSentenceWords.max).length;
  const longSentenceRatio = longSentenceCount / lengths.length;
  if (longSentenceRatio > policy.maxLongSentenceRatio) {
    issues.push(
      `Too many sentences exceed the ${policy.targetSentenceWords.min}-${policy.targetSentenceWords.max} word target: ${longSentenceCount}/${lengths.length}.`,
    );
  }

  const shortSentenceCount = lengths.filter((words) => words < policy.targetSentenceWords.min).length;
  const shortSentenceRatio = shortSentenceCount / lengths.length;
  if (shortSentenceRatio > policy.maxShortSentenceRatio) {
    issues.push(
      `Too many sentences fall below the ${policy.targetSentenceWords.min}-${policy.targetSentenceWords.max} word target: ${shortSentenceCount}/${lengths.length}. Connect nearby ideas without exceeding the level policy.`,
    );
  }

  return issues;
}
