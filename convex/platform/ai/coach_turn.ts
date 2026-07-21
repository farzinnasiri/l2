import { textOutput } from "@/platform/ai/service";
import { buildCoachPromptStack, logCoachPromptStack, type CoachPromptMessage } from "../../../src/domains/coaching/prompt-stack";
import type { CoachProfile } from "../../../src/domains/coaching/model-runtime";

export type CoachRuntimeMode = "general" | "reading_lab" | "roleplay_live" | "roleplay_review";

export type CoachRuntimeRequest = {
  mode: CoachRuntimeMode;
  profile: CoachProfile;
  learningLanguage: string;
  flowPrompt: string;
  history: CoachPromptMessage[];
  userMessage: string;
  extraSystemPrompts?: string[];
  temperature: number;
  maxTokens: number;
};

export async function runCoachTurn(request: CoachRuntimeRequest) {
  const messages = buildCoachPromptStack({
    profile: request.profile,
    learningLanguage: request.learningLanguage,
    flowPrompt: request.flowPrompt,
    history: request.history,
    userMessage: request.userMessage,
    extraSystemPrompts: request.extraSystemPrompts,
  });
  logCoachPromptStack(request.mode, messages);
  const model = request.mode === "reading_lab"
    ? "readingCoach"
    : request.mode === "roleplay_live" || request.mode === "roleplay_review"
      ? "roleplayCoach"
      : null;
  if (!model) throw new Error("General conversation must use the OpenRouter runtime");
  const response = await textOutput(messages, {
    name: `${request.mode}_coach_turn`,
    model,
    temperature: request.temperature,
    maxTokens: request.maxTokens,
    accessPlanKey: request.profile.accessPlanKey,
  });
  if (!response?.trim()) throw new Error("Coach returned an empty response");
  return response.trim();
}
