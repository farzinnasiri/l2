export type AiProvider = "openai" | "openrouter";
export type AiReasoningEffort = "none" | "low" | "medium" | "high";

export type AiTextWorkload =
  | "generalConversation"
  | "learningPlan"
  | "contextualCoach"
  | "productionAssistance"
  | "guidedLearning"
  | "guidedLearningReviewer"
  | "guidedLearningLessonNotes"
  | "readingCoach"
  | "roleplayLive"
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
};

export type AiModelPolicy = {
  key: string;
  version: number;
  textFallback: AiModelRoute;
  workloads: Record<AiTextWorkload, AiModelRoute>;
  imageWorkloads: Record<AiImageWorkload, AiModelRoute>;
};

const LUNA_NONE = {
  provider: "openai",
  model: "gpt-6-luna",
  reasoningEffort: "none",
} as const satisfies AiModelRoute;

const LUNA_LOW = {
  provider: "openai",
  model: "gpt-6-luna",
  reasoningEffort: "low",
} as const satisfies AiModelRoute;

const LUNA_MEDIUM = {
  provider: "openai",
  model: "gpt-6-luna",
  reasoningEffort: "medium",
} as const satisfies AiModelRoute;

const LUNA_HIGH = {
  provider: "openai",
  model: "gpt-6-luna",
  reasoningEffort: "high",
} as const satisfies AiModelRoute;

const SOL_LOW = {
  provider: "openai",
  model: "gpt-6-sol",
  reasoningEffort: "low",
} as const satisfies AiModelRoute;

const SOL_MEDIUM = {
  provider: "openai",
  model: "gpt-6-sol",
  reasoningEffort: "medium",
} as const satisfies AiModelRoute;

export const STANDARD_AI_MODEL_POLICY = {
  key: "standard",
  version: 12,
  textFallback: {
    provider: "openai",
    model: "chat-latest",
  },
  workloads: {
    generalConversation: SOL_LOW,
    learningPlan: SOL_MEDIUM,
    contextualCoach: LUNA_NONE,
    productionAssistance: LUNA_NONE,
    guidedLearning: LUNA_LOW,
    guidedLearningReviewer: LUNA_MEDIUM,
    guidedLearningLessonNotes: LUNA_NONE,
    readingCoach: LUNA_NONE,
    roleplayLive: LUNA_NONE,
    roleplayCoach: LUNA_NONE,
    translation: LUNA_NONE,
    meaningGeneration: LUNA_NONE,
    termPreparation: LUNA_LOW,
    practiceDistractors: LUNA_NONE,
    roleplaySuggestion: LUNA_NONE,
    dailyReading: LUNA_LOW,
    roleplayScenario: LUNA_LOW,
    roleplayPromptCompiler: LUNA_NONE,
    roleplayReviewer: LUNA_MEDIUM,
    readingPlanner: LUNA_LOW,
    readingWriter: LUNA_LOW,
    readingReviewer: LUNA_MEDIUM,
    readingStructurer: LUNA_MEDIUM,
    readingOrientation: LUNA_NONE,
    appointmentReminderCopy: LUNA_NONE,
    // PDF import currently depends on OpenRouter's file-parser plugin. Keep this
    // non-OpenAI workload on OpenRouter until the import adapter moves to the
    // OpenAI Responses file-input API.
    readingImport: {
      provider: "openrouter",
      model: "google/gemini-3.1-flash-lite",
    },
    sceneDescriptionPlanner: LUNA_LOW,
    sceneDescriptionCoach: LUNA_NONE,
    sceneDescriptionReviewer: LUNA_MEDIUM,
    speakingDelegation: LUNA_LOW,
    phrasePack: LUNA_LOW,
    partnerSetup: LUNA_HIGH,
    partnerReply: LUNA_LOW,
    assessmentReviewer: SOL_MEDIUM,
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
