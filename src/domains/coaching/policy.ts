export const CONVERSATION_FOCUS_LIMITS = {
  maxTerms: 5,
  maxSelectedPassageWords: 5,
  maxSelectedPassageChars: 200,
  maxPassageContextChars: 1_200,
  maxReadingPromptChars: 60_000,
  maxMeaningsPerTerm: 5,
  openingClaimLeaseMs: 60_000,
} as const;
