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
  speech: "gpt-4o-mini-tts",
  conversationalSpeech: "google/gemini-3.8-flash-lite-tts",
  conversationRecallEmbedding: "text-embedding-3-small",
} as const;

export const OPENAI_TTS_VOICE_MAP: Record<string, string> = {
  "female-1": process.env.TTS_FEMALE_VOICE || "marin",
  "male-1": process.env.TTS_MALE_VOICE || "cedar",
};
