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
  | "lifeEncounterTurn"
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

// Low is Terra's fast cost-efficient setting: most of the quality gain over
// no reasoning, with about 1.5s to the first token. Medium is for review and
// planning. Higher efforts wait much longer for little gain on language work.
const TERRA_LOW = {
  provider: "openai",
  model: "gpt-6.1-terra",
  reasoningEffort: "low",
} as const satisfies AiModelRoute;

// Translation is short and latency-bound. Measured on 18 Nov 2026: reasoning on costs 60-200 hidden
// tokens and about 2 s; off, a chat bubble translates in about 0.3 s on the lowest-latency host.
const DEEPSEEK_FLASH_FAST = {
  provider: "openrouter",
  model: "deepseek/deepseek-v4.1-flash",
  reasoningEffort: "none",
  providerSort: "latency",
} as const satisfies AiModelRoute;

const TERRA_MEDIUM = {
  provider: "openai",
  model: "gpt-6.1-terra",
  reasoningEffort: "medium",
} as const satisfies AiModelRoute;

export const STANDARD_AI_MODEL_POLICY = {
  key: "standard",
  version: 15,
  textFallback: {
    provider: "openai",
    model: "chat-latest",
  },
  workloads: {
    generalConversation: TERRA_LOW,
    learnerPortrait: TERRA_LOW,
    learningPlan: TERRA_MEDIUM,
    contextualCoach: TERRA_LOW,
    productionAssistance: TERRA_LOW,
    guidedLearning: TERRA_LOW,
    guidedLearningReviewer: TERRA_MEDIUM,
    guidedLearningLessonNotes: TERRA_LOW,
    readingCoach: TERRA_LOW,
    roleplayLive: TERRA_LOW,
    lifeEncounterTurn: TERRA_LOW,
    roleplayCoach: TERRA_LOW,
    translation: DEEPSEEK_FLASH_FAST,
    meaningGeneration: TERRA_LOW,
    termPreparation: TERRA_LOW,
    practiceDistractors: TERRA_LOW,
    roleplaySuggestion: TERRA_LOW,
    dailyReading: TERRA_LOW,
    roleplayScenario: TERRA_LOW,
    roleplayPromptCompiler: TERRA_LOW,
    roleplayReviewer: TERRA_MEDIUM,
    readingPlanner: TERRA_LOW,
    readingWriter: TERRA_LOW,
    readingReviewer: TERRA_MEDIUM,
    readingStructurer: TERRA_MEDIUM,
    readingOrientation: TERRA_LOW,
    appointmentReminderCopy: TERRA_LOW,
    // PDF import currently depends on OpenRouter's file-parser plugin. Keep this
    // non-OpenAI workload on OpenRouter until the import adapter moves to the
    // OpenAI Responses file-input API.
    readingImport: {
      provider: "openrouter",
      model: "google/gemini-3.1-flash-lite",
    },
    sceneDescriptionPlanner: TERRA_LOW,
    sceneDescriptionCoach: TERRA_LOW,
    sceneDescriptionReviewer: TERRA_MEDIUM,
    speakingDelegation: TERRA_LOW,
    phrasePack: TERRA_LOW,
    partnerSetup: TERRA_MEDIUM,
    partnerReply: TERRA_LOW,
    assessmentReviewer: TERRA_MEDIUM,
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
