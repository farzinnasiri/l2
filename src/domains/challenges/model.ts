export type ChallengeKind = "exchanges" | "phrases" | "vocabulary";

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

export type AuthoredChallengeStep = {
  stepKey: string;
  order: number;
  title: string;
  summary: string;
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
  guidedTargetId?: string;
  lifeMissionId?: string;
  entries: AuthoredExchangeEntry[];
};

export type AuthoredChallenge = {
  challengeKey: string;
  edition: number;
  language: string;
  kind: ChallengeKind;
  title: string;
  subtitle: string;
  summary: string;
  estimatedSpanLabel: string;
  isPilot?: boolean;
  steps: AuthoredChallengeStep[];
};

export function countOrthographicWords(text: string): number {
  return text.split(/\s+/u).filter((token) => token.replace(/\p{P}+$/u, "")).length;
}
