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
  learn?: { familyId: string; targetId: string };
  phrases: ChallengePhrase[];
};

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
  finalTest?: boolean;
  entries?: AuthoredExchangeEntry[];
};

export type ChallengeSession =
  | { kind: "grammar"; topicId: string }
  | { kind: "scene"; topic: string; complexity: "focused" | "layered" | "bustling" }
  | { kind: "speaking"; topic: string; communicationAim: string; plannedSeconds: 180 | 300 }
  | { kind: "reading"; format: "article" | "essay" | "dialogue" | "letter"; topic: string };

export type PrepChallengeStep = ChallengeStepBase & {
  kind: "prep";
  session?: ChallengeSession;
};

export type ExamChallengeStep = ChallengeStepBase & {
  kind: "exam";
  exam: {
    checks: string[];
    opening: string;
  };
};

export type AuthoredChallengeStep = RoleplayChallengeStep | PrepChallengeStep | ExamChallengeStep;

export function isRoleplayStep(step: AuthoredChallengeStep): step is RoleplayChallengeStep {
  return step.kind === undefined || step.kind === "roleplay";
}

export function isFinalStep(step: AuthoredChallengeStep) {
  return step.kind === "exam" || (isRoleplayStep(step) && step.finalTest === true);
}

export type ChallengePhrase = { term: string; translation: string };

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

export type ChallengeFinale = { title: string; detail: string };

export type AuthoredChallenge = {
  challengeKey: string;
  edition: number;
  language: string;
  title: string;
  libraryLabel: string;
  outcome: string;
  summary: string;
  days: number;
  dailyMinutes: number;
  finale?: ChallengeFinale;
  category?: ChallengeCategory;
  level?: ChallengeLevel;
  steps: AuthoredChallengeStep[];
};
