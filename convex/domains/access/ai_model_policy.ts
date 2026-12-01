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
  | "appointmentReminderCopy"
  | "readingImport"
  | "sceneDescriptionPlanner"
  | "sceneDescriptionCoach"
  | "sceneDescriptionReviewer"
  | "speakingDelegation"
  | "phrasePack"
  | "partnerSetup"
  | "partnerReply"
  | "assessmentReviewer";

export type AiImageWorkload = "sceneDescriptionImage";

export type AiModelRoute = {
  provider: AiProvider;
  model: string;
  reasoningEffort?: AiReasoningEffort;
  /** OpenRouter only: rank the model's hosting providers by first-token latency or tokens per second. */
  providerSort?: "latency" | "throughput";
};

export type AiModelPolicy = {
  key: string;
  version: number;
  textFallback: AiModelRoute;
  workloads: Record<AiTextWorkload, AiModelRoute>;
  imageWorkloads: Record<AiImageWorkload, AiModelRoute>;
};

// Gemini 4 Neon (low) is our primary conversational/pedagogical model on OpenRouter:
// strong tool calling, persona fidelity, and nuanced language coaching.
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

// Practice Call replies are 1-2 short spoken sentences where latency matters most,
// while still needing solid in-character quality (stronger than no-reasoning DeepSeek).
const GEMINI_4_HYDROGEN_LOW = {
  provider: "openrouter",
  model: "google/gemini-4-hydrogen",
  reasoningEffort: "low",
  providerSort: "latency",
} as const satisfies AiModelRoute;

// Keep DeepSeek on simple utility and background workloads.
const DEEPSEEK_FLASH_LOW = {
  provider: "openrouter",
  model: "deepseek/deepseek-v4.1-flash",
  reasoningEffort: "low",
  providerSort: "latency",
} as const satisfies AiModelRoute;

// Translation is short and latency-bound. Measured on 18 Nov 2026: reasoning on costs 60-200 hidden
// tokens and about 2 s; off, a chat bubble translates in about 0.3 s on the lowest-latency host.
const DEEPSEEK_FLASH_FAST = {
  provider: "openrouter",
  model: "deepseek/deepseek-v4.1-flash",
  reasoningEffort: "none",
  providerSort: "latency",
} as const satisfies AiModelRoute;

export const STANDARD_AI_MODEL_POLICY = {
  key: "standard",
  version: 17,
  textFallback: GEMINI_4_HYDROGEN_LOW,
  workloads: {
    generalConversation: GEMINI_4_NEON_LOW,
    learnerPortrait: DEEPSEEK_FLASH_LOW,
    learningPlan: GEMINI_4_NEON_MEDIUM,
    contextualCoach: GEMINI_4_NEON_LOW,
    productionAssistance: GEMINI_4_NEON_LOW,
    guidedLearning: GEMINI_4_NEON_LOW,
    guidedLearningReviewer: GEMINI_4_NEON_MEDIUM,
    guidedLearningLessonNotes: DEEPSEEK_FLASH_LOW,
    readingCoach: GEMINI_4_NEON_LOW,
    roleplayLive: GEMINI_4_NEON_LOW,
    roleplayCallLive: GEMINI_4_HYDROGEN_LOW,
    lifeEncounterTurn: GEMINI_4_NEON_LOW,
    lifeMemory: DEEPSEEK_FLASH_LOW,
    roleplayCoach: GEMINI_4_NEON_LOW,
    translation: DEEPSEEK_FLASH_FAST,
    meaningGeneration: DEEPSEEK_FLASH_LOW,
    termPreparation: DEEPSEEK_FLASH_LOW,
    practiceDistractors: DEEPSEEK_FLASH_LOW,
    roleplaySuggestion: DEEPSEEK_FLASH_LOW,
    dailyReading: GEMINI_4_HYDROGEN_LOW,
    roleplayScenario: GEMINI_4_HYDROGEN_LOW,
    roleplayPromptCompiler: GEMINI_4_HYDROGEN_LOW,
    roleplayReviewer: GEMINI_4_NEON_MEDIUM,
    readingPlanner: GEMINI_4_HYDROGEN_LOW,
    readingWriter: GEMINI_4_HYDROGEN_LOW,
    readingReviewer: GEMINI_4_NEON_MEDIUM,
    readingStructurer: GEMINI_4_HYDROGEN_LOW,
    readingOrientation: DEEPSEEK_FLASH_LOW,
    appointmentReminderCopy: DEEPSEEK_FLASH_LOW,
    // PDF import currently depends on OpenRouter's file-parser plugin.
    readingImport: {
      provider: "openrouter",
      model: "google/gemini-3.1-flash-lite",
    },
    sceneDescriptionPlanner: DEEPSEEK_FLASH_LOW,
    sceneDescriptionCoach: GEMINI_4_NEON_LOW,
    sceneDescriptionReviewer: GEMINI_4_NEON_MEDIUM,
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
  },
} as const satisfies AiModelPolicy;

const AI_MODEL_POLICIES = {
  [STANDARD_AI_MODEL_POLICY.key]: STANDARD_AI_MODEL_POLICY,
} as const;

export type AiModelPolicyKey = keyof typeof AI_MODEL_POLICIES;

// Access Plans own policy selection. All plans intentionally share the same
// policy today; adding a plan-specific binding is a one-line change here.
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
    fallback: policy.textFallback,
  };
}

export function aiImageModelRoute(
  workload: AiImageWorkload,
  accessPlanKey?: string,
): AiModelRoute {
  return aiModelPolicyForAccessPlan(accessPlanKey).imageWorkloads[workload];
}
