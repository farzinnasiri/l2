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
  /** The Learn with L2 communication target, taught at the learner's level. */
  learn?: { familyId: string; targetId: string };
  lifeMissionId?: string;
  /** Saved to the Library under the Challenge's title when the Challenge starts; the day's Words part. */
  phrases: ChallengePhrase[];
  /** The last step: one roleplay that puts the whole outcome together. */
  finalTest?: boolean;
  /** Example service turns, for authors and tests. Custom Challenges have none. */
  entries?: AuthoredExchangeEntry[];
};

export type ChallengePhrase = { term: string; translation: string };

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
  steps: AuthoredChallengeStep[];
};
