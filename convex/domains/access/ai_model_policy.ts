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
  | "phrasePack";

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

const LUNA_LOW = {
  provider: "openai",
  model: "gpt-5.6-luna",
  reasoningEffort: "low",
} as const satisfies AiModelRoute;

const LUNA_INSTANT = {
  provider: "openai",
  model: "gpt-5.6-luna",
  reasoningEffort: "none",
} as const satisfies AiModelRoute;

const LUNA_MEDIUM = {
  provider: "openai",
  model: "gpt-5.6-luna",
  reasoningEffort: "medium",
} as const satisfies AiModelRoute;

const LUNA_HIGH = {
  provider: "openai",
  model: "gpt-5.6-luna",
  reasoningEffort: "high",
} as const satisfies AiModelRoute;

const ASTRA_LOW = {
  provider: "openai",
  model: "gpt-6-astra",
  reasoningEffort: "low",
} as const satisfies AiModelRoute;

export const STANDARD_AI_MODEL_POLICY = {
  key: "standard",
  version: 9,
  textFallback: {
    provider: "openai",
    model: "chat-latest",
  },
  workloads: {
    generalConversation: ASTRA_LOW,
    learningPlan: ASTRA_LOW,
    contextualCoach: LUNA_LOW,
    productionAssistance: LUNA_INSTANT,
    guidedLearning: LUNA_MEDIUM,
    guidedLearningReviewer: LUNA_HIGH,
    guidedLearningLessonNotes: LUNA_LOW,
    readingCoach: LUNA_LOW,
    roleplayLive: LUNA_LOW,
    roleplayCoach: LUNA_LOW,
    translation: LUNA_LOW,
    meaningGeneration: LUNA_LOW,
    termPreparation: LUNA_MEDIUM,
    practiceDistractors: LUNA_LOW,
    roleplaySuggestion: LUNA_LOW,
    dailyReading: LUNA_MEDIUM,
    roleplayScenario: LUNA_MEDIUM,
    roleplayPromptCompiler: LUNA_LOW,
    roleplayReviewer: LUNA_HIGH,
    readingPlanner: LUNA_MEDIUM,
    readingWriter: LUNA_MEDIUM,
    readingReviewer: LUNA_HIGH,
    readingStructurer: LUNA_HIGH,
    readingOrientation: LUNA_LOW,
    appointmentReminderCopy: LUNA_LOW,
    // PDF import currently depends on OpenRouter's file-parser plugin. Keep this
    // non-OpenAI workload on OpenRouter until the import adapter moves to the
    // OpenAI Responses file-input API.
    readingImport: {
      provider: "openrouter",
      model: "google/gemini-3.1-flash-lite",
    },
    sceneDescriptionPlanner: LUNA_MEDIUM,
    sceneDescriptionCoach: LUNA_LOW,
    sceneDescriptionReviewer: LUNA_HIGH,
    speakingDelegation: LUNA_MEDIUM,
    phrasePack: LUNA_MEDIUM,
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
