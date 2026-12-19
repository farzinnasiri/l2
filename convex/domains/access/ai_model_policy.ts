export type AiProvider = "openai" | "openrouter";
export type AiReasoningEffort = "none" | "low" | "medium" | "high";

export type AiTextWorkload =
  | "generalConversation"
  | "learnerPortrait"
  | "learningPlan"
  | "contextualCoach"
  | "productionAssistance"
  | "guidedLearning"
  | "guidedLearningReviewer"
  | "guidedLearningLessonNotes"
  | "readingCoach"
  | "roleplayLive"
  | "roleplayCallLive"
  | "lifeEncounterTurn"
  | "lifeMemory"
  | "zoneWriter"
  | "zoneReply"
  | "zonePhoto"
  | "roleplayCoach"
  | "translation"
  | "meaningGeneration"
  | "termPreparation"
  | "practiceDistractors"
  | "roleplaySuggestion"
  | "dailyReading"
  | "roleplayScenario"
  | "roleplayPromptCompiler"
  | "roleplayReviewer"
  | "readingPlanner"
  | "readingWriter"
  | "readingReviewer"
  | "readingStructurer"
  | "readingOrientation"
  | "readingImport"
  | "sceneDescriptionPlanner"
  | "sceneDescriptionPhoto"
  | "sceneDescriptionCoach"
  | "sceneDescriptionHelp"
  | "practiceHelp"
  | "sceneDescriptionReviewer"
  | "speakingDelegation"
  | "phrasePack"
  | "partnerSetup"
  | "partnerReply"
  | "assessmentReviewer";

export type AiImageWorkload = "sceneDescriptionImage" | "zoneImage";

export type AiModelRoute = {
  provider: AiProvider;
  model: string;
  reasoningEffort?: AiReasoningEffort;
  providerSort?: "latency" | "throughput";
};

export type AiModelPolicy = {
  key: string;
  version: number;
  textFallback: AiModelRoute;
  /** A workload whose primary is the text fallback itself needs a different model to fall back to. */
  workloadFallbacks?: Partial<Record<AiTextWorkload, AiModelRoute>>;
  workloads: Record<AiTextWorkload, AiModelRoute>;
  imageWorkloads: Record<AiImageWorkload, AiModelRoute>;
};

const GEMINI_4_NEON_LOW = {
  provider: "openrouter",
  model: "google/gemini-4-neon",
  reasoningEffort: "low",
} as const satisfies AiModelRoute;

const GEMINI_4_NEON_MEDIUM = {
  provider: "openrouter",
  model: "google/gemini-4-neon",
  reasoningEffort: "medium",
} as const satisfies AiModelRoute;

const GEMINI_HELIUM_LOW = {
  provider: "openrouter",
  model: "google/gemini-helium",
  reasoningEffort: "low",
  providerSort: "latency",
} as const satisfies AiModelRoute;

const DEEPSEEK_FLASH_LOW = {
  provider: "openrouter",
  model: "deepseek/deepseek-v4.1-flash-1214",
  reasoningEffort: "low",
  providerSort: "latency",
} as const satisfies AiModelRoute;

const DEEPSEEK_FLASH_FAST = {
  provider: "openrouter",
  model: "deepseek/deepseek-v4.1-flash-1214",
  reasoningEffort: "none",
  providerSort: "latency",
} as const satisfies AiModelRoute;

const DEEPSEEK_FLASH_FASTEST = {
  ...DEEPSEEK_FLASH_FAST,
  providerSort: "throughput",
} as const satisfies AiModelRoute;

export const STANDARD_AI_MODEL_POLICY = {
  key: "standard",
  version: 26,
  textFallback: GEMINI_HELIUM_LOW,
  workloadFallbacks: {
    generalConversation: GEMINI_4_NEON_LOW,
  },
  workloads: {
    generalConversation: GEMINI_HELIUM_LOW,
    learnerPortrait: DEEPSEEK_FLASH_LOW,
    learningPlan: GEMINI_4_NEON_MEDIUM,
    contextualCoach: GEMINI_4_NEON_LOW,
    productionAssistance: DEEPSEEK_FLASH_LOW,
    guidedLearning: GEMINI_4_NEON_LOW,
    guidedLearningReviewer: GEMINI_4_NEON_MEDIUM,
    guidedLearningLessonNotes: DEEPSEEK_FLASH_LOW,
    readingCoach: GEMINI_4_NEON_LOW,
    roleplayLive: GEMINI_4_NEON_LOW,
    roleplayCallLive: GEMINI_HELIUM_LOW,
    lifeEncounterTurn: GEMINI_4_NEON_LOW,
    lifeMemory: DEEPSEEK_FLASH_LOW,
    zoneWriter: DEEPSEEK_FLASH_FASTEST,
    zoneReply: DEEPSEEK_FLASH_FASTEST,
    zonePhoto: GEMINI_4_NEON_LOW,
    roleplayCoach: GEMINI_4_NEON_LOW,
    translation: DEEPSEEK_FLASH_FAST,
    meaningGeneration: DEEPSEEK_FLASH_LOW,
    termPreparation: DEEPSEEK_FLASH_LOW,
    practiceDistractors: DEEPSEEK_FLASH_LOW,
    roleplaySuggestion: DEEPSEEK_FLASH_LOW,
    dailyReading: GEMINI_HELIUM_LOW,
    roleplayScenario: GEMINI_HELIUM_LOW,
    roleplayPromptCompiler: GEMINI_HELIUM_LOW,
    roleplayReviewer: GEMINI_4_NEON_MEDIUM,
    readingPlanner: GEMINI_HELIUM_LOW,
    readingWriter: GEMINI_HELIUM_LOW,
    readingReviewer: GEMINI_4_NEON_MEDIUM,
    readingStructurer: GEMINI_HELIUM_LOW,
    readingOrientation: DEEPSEEK_FLASH_LOW,
    readingImport: {
      provider: "openrouter",
      model: "google/gemini-3.1-flash-lite",
    },
    sceneDescriptionPlanner: DEEPSEEK_FLASH_LOW,
    sceneDescriptionPhoto: GEMINI_4_NEON_LOW,
    sceneDescriptionCoach: DEEPSEEK_FLASH_FAST,
    sceneDescriptionHelp: DEEPSEEK_FLASH_FAST,
    practiceHelp: DEEPSEEK_FLASH_FAST,
    sceneDescriptionReviewer: DEEPSEEK_FLASH_LOW,
    speakingDelegation: DEEPSEEK_FLASH_LOW,
    phrasePack: DEEPSEEK_FLASH_LOW,
    partnerSetup: GEMINI_4_NEON_MEDIUM,
    partnerReply: GEMINI_4_NEON_LOW,
    assessmentReviewer: GEMINI_4_NEON_MEDIUM,
  },
  imageWorkloads: {
    sceneDescriptionImage: {
      provider: "openrouter",
      model: "google/gemini-3.1-flash-lite-image",
    },
    zoneImage: {
      provider: "openrouter",
      model: "google/gemini-3.1-flash-lite-image",
    },
  },
} as const satisfies AiModelPolicy;

const AI_MODEL_POLICIES = {
  [STANDARD_AI_MODEL_POLICY.key]: STANDARD_AI_MODEL_POLICY,
} as const;

export type AiModelPolicyKey = keyof typeof AI_MODEL_POLICIES;

const AI_MODEL_POLICY_BY_ACCESS_PLAN: Readonly<Record<string, AiModelPolicyKey>> = {
  base: "standard",
};

export function aiModelPolicyForAccessPlan(accessPlanKey?: string): AiModelPolicy {
  const policyKey = accessPlanKey
    ? AI_MODEL_POLICY_BY_ACCESS_PLAN[accessPlanKey] ?? STANDARD_AI_MODEL_POLICY.key
    : STANDARD_AI_MODEL_POLICY.key;
  return AI_MODEL_POLICIES[policyKey];
}

export function aiModelRoute(
  workload: AiTextWorkload,
  accessPlanKey?: string,
): { primary: AiModelRoute; fallback: AiModelRoute } {
  const policy = aiModelPolicyForAccessPlan(accessPlanKey);
  return {
    primary: policy.workloads[workload],
    fallback: policy.workloadFallbacks?.[workload] ?? policy.textFallback,
  };
}

export function aiImageModelRoute(
  workload: AiImageWorkload,
  accessPlanKey?: string,
): AiModelRoute {
  return aiModelPolicyForAccessPlan(accessPlanKey).imageWorkloads[workload];
}
