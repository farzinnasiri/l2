export const CONVERSATION_FOCUS_LIMITS = {
  maxTerms: 5,
  maxSelectedPassageWords: 5,
  maxSelectedPassageChars: 200,
  maxPassageContextChars: 1_200,
  maxReadingPromptChars: 60_000,
  maxMeaningsPerTerm: 5,
  openingClaimLeaseMs: 60_000,
} as const;

export const CONVERSATION_RECALL_LIMITS = {
  indexedCharactersPerSpeaker: 2_000,
  searchCandidatesPerMethod: 12,
  candidateFetchLimitPerMethod: 48,
  promptExcerpts: 1,
  promptCharacters: 3_000,
  sourceMaxAgeMs: 90 * 24 * 60 * 60 * 1_000,
  vectorScoreThreshold: 0.35,
  nearbyScoreDifference: 0.04,
} as const;
