export {
  aiModelPolicyForAccessPlan,
  aiModelRoute,
  aiImageModelRoute,
  STANDARD_AI_MODEL_POLICY,
} from "../../domains/access/ai_model_policy";

export type {
  AiModelPolicy,
  AiModelPolicyKey,
  AiModelRoute,
  AiImageWorkload,
  AiProvider,
  AiReasoningEffort,
  AiTextWorkload,
} from "../../domains/access/ai_model_policy";

export const SPECIALIZED_AI_MODELS = {
  transcription: "gpt-4o-transcribe",
  speech: "google/gemini-3.8-flash-tts",
  conversationRecallEmbedding: "text-embedding-3-small",
} as const;

export const TTS_VOICES: Record<string, string> = {
  "female-1": process.env.TTS_FEMALE_VOICE || "Kore",
  "male-1": process.env.TTS_MALE_VOICE || "Charon",
};
