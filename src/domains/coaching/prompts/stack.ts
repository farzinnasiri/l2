import { COACHING_CONFIG } from "@/domains/coaching/config";
import { BASE_COACH_SYSTEM_PROMPT } from "./base.prompt";
import { buildAdaptiveCoachPolicy } from "./adaptive-policy.prompt";
import { buildCoachProfileBlock } from "./profile-block.prompt";
import type { CoachProfile } from "../model-runtime";

export type CoachPromptMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type CoachPromptStackInput = {
  profile: CoachProfile;
  learningLanguage: string;
  flowPrompt: string;
  history?: CoachPromptMessage[];
  userMessage: string;
  extraSystemPrompts?: string[];
};

export function buildStableCoachContext(profile: CoachProfile, learningLanguage: string): CoachPromptMessage[] {
  return [
    { role: "system", content: BASE_COACH_SYSTEM_PROMPT },
    { role: "system", content: buildCoachProfileBlock(profile, learningLanguage) },
    { role: "system", content: buildAdaptiveCoachPolicy(profile, learningLanguage) },
  ];
}

export function buildCoachPromptStack(input: CoachPromptStackInput): CoachPromptMessage[] {
  return [
    ...buildStableCoachContext(input.profile, input.learningLanguage),
    { role: "system", content: input.flowPrompt },
    ...(input.extraSystemPrompts ?? []).map((content) => ({ role: "system" as const, content })),
    ...(input.history ?? []),
    { role: "user", content: input.userMessage },
  ];
}

export function logCoachPromptStack(label: string, messages: CoachPromptMessage[]) {
  if (!COACHING_CONFIG.debugMode) return;
  const sensitive = process.env.NODE_ENV === "development" && process.env.COACH_PROMPT_DEBUG_SENSITIVE === "true";
  console.log("[coach.prompt]", {
    mode: label,
    messages: messages.map((message) => ({
      role: message.role,
      characters: message.content.length,
      ...(sensitive ? { content: message.content } : {}),
    })),
  });
}
