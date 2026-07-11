import { textOutput } from "@/lib/ai-service";
import { buildCoachPromptStack, logCoachPromptStack, type CoachPromptMessage } from "./prompt-stack";
import type { CoachProfile } from "./types";

export type CoachRuntimeMode = "general" | "reading_lab" | "roleplay_live" | "roleplay_review";

export type CoachRuntimeRequest = {
  mode: CoachRuntimeMode;
  profile: CoachProfile;
  targetLanguage: string;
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
    targetLanguage: request.targetLanguage,
    flowPrompt: request.flowPrompt,
    history: request.history,
    userMessage: request.userMessage,
    extraSystemPrompts: request.extraSystemPrompts,
  });
  logCoachPromptStack(request.mode, messages);
  const response = await textOutput(messages, {
    model: "chat",
    temperature: request.temperature,
    maxTokens: request.maxTokens,
  });
  if (!response?.trim()) throw new Error("Coach returned an empty response");
  return response.trim();
}
