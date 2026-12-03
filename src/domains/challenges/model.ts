export type AuthoredExchangeEntry = {
  itemKey: string;
  cueSpeaker: string;
  cueText: string;
  cueTranslation: string;
  responseExemplars: string[];
  acceptedIntents: string[];
  register: "formal" | "informal" | "either";
  alternateCueText: string;
  alternateCueTranslation: string;
};

type ChallengeStepBase = {
  stepKey: string;
  order: number;
  title: string;
  summary: string;
  /** The Learn with L2 communication target, taught at the learner's level. */
  learn?: { familyId: string; targetId: string };
  /** Saved to the Library under the Challenge's title when the Challenge starts; the day's Words part. */
  phrases: ChallengePhrase[];
};

/**
 * A step that ends in a roleplay scored against the step's criterion. The
 * authored Roleplay Challenges and every Challenge made with L2 use these.
 * Older rows have no `kind`.
 */
export type RoleplayChallengeStep = ChallengeStepBase & {
  kind?: "roleplay";
  outcomeKey: string;
  criterionKey: string;
  variantKey: string;
  alternateVariantKey: string;
  rubricVersion: number;
  preferredChannel: "in_person" | "text_messages" | "call";
  roleplaySeed: {
    situation: string;
    pressure: "gentle" | "realistic";
    briefGoals: string[];
    requiredFollowUp: string;
    targetChunks: string[];
    acceptableShortReplies: string[];
  };
  lifeMissionId?: string;
  /** The last step: one roleplay that puts the whole outcome together. */
  finalTest?: boolean;
  /** Example service turns, for authors and tests. Custom Challenges have none. */
  entries?: AuthoredExchangeEntry[];
};

/** A session from the Practice tab that prepares the learner for the exam. */
export type ChallengeSession =
  | { kind: "grammar"; topicId: string }
  | { kind: "scene"; topic: string; complexity: "focused" | "layered" | "bustling" }
  | { kind: "speaking"; topic: string; communicationAim: string; plannedSeconds: 180 | 300 }
  | { kind: "reading"; format: "article" | "essay" | "dialogue" | "letter"; topic: string };

/** Preparation: the step counts once the day's parts (phrases, lesson, session) are finished. */
export type PrepChallengeStep = ChallengeStepBase & {
  kind: "prep";
  session?: ChallengeSession;
};

/**
 * The last step of a prep Challenge: the learner talks to L2 in chat and L2
 * examines them. L2's verdict, not the learner, decides whether it's met.
 */
export type ExamChallengeStep = ChallengeStepBase & {
  kind: "exam";
  exam: {
    /** What L2 must see the learner do, unaided, before it passes them. */
    checks: string[];
    /** L2's first message, in the target language. */
    opening: string;
  };
};

export type AuthoredChallengeStep = RoleplayChallengeStep | PrepChallengeStep | ExamChallengeStep;

export function isRoleplayStep(step: AuthoredChallengeStep): step is RoleplayChallengeStep {
  return step.kind === undefined || step.kind === "roleplay";
}

/** The step that completes the Challenge: a final roleplay or the exam with L2. */
export function isFinalStep(step: AuthoredChallengeStep) {
  return step.kind === "exam" || (isRoleplayStep(step) && step.finalTest === true);
}

export type ChallengePhrase = { term: string; translation: string };

/** What a Challenge mostly has you do. Shown as its label and used to filter the list. */
export const CHALLENGE_CATEGORIES = {
  roleplay: "Roleplay",
  grammar: "Grammar",
  describe: "Describe",
  speaking: "Speaking",
  words: "Words",
  reading: "Reading",
} as const;
export type ChallengeCategory = keyof typeof CHALLENGE_CATEGORIES;
export type ChallengeLevel = "A1" | "A2" | "B1" | "B2";

/** The real-world finale: do the thing for real, then say so. */
export type ChallengeFinale = { title: string; detail: string };

export type AuthoredChallenge = {
  challengeKey: string;
  edition: number;
  language: string;
  title: string;
  /** The Library label its phrases are saved under (24 characters at most). */
  libraryLabel: string;
  /** The real-world capability the Challenge promises, in one sentence. */
  outcome: string;
  summary: string;
  /** Calendar days from the start day to the deadline, inclusive. */
  days: number;
  /** About how long one day's block takes. */
  dailyMinutes: number;
  /** Doing it for real, outside L2. The learner marks it done. */
  finale?: ChallengeFinale;
  /** Defaults to roleplay, which is what Challenges made with L2 are. */
  category?: ChallengeCategory;
  /** The level it's written for. No level means any level: sessions adapt. */
  level?: ChallengeLevel;
  steps: AuthoredChallengeStep[];
};
