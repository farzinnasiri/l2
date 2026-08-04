import { COACHING_CONFIG } from "@/domains/coaching/config";
import { BASE_COACH_SYSTEM_PROMPT } from "./base.prompt";
import { buildAdaptiveCoachPolicy } from "./adaptive-policy.prompt";
import { buildCoachProfileBlock } from "./profile-block.prompt";
import { GENERAL_CONVERSATION_PERSONALITY_VERSION } from "./general-conversation.prompt";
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

const COACH_PROMPT_STACK_VERSION = 2;

export function coachPromptTelemetry(messages: CoachPromptMessage[]) {
  const systemMessages = messages.filter((message) => message.role === "system");
  const hasSection = (heading: string) => systemMessages.some((message) => message.content.startsWith(heading));
  return {
    "prompt.stack_version": COACH_PROMPT_STACK_VERSION,
    "prompt.personality_version": GENERAL_CONVERSATION_PERSONALITY_VERSION,
    "prompt.system_message_count": systemMessages.length,
    "prompt.system_characters": systemMessages.reduce((total, message) => total + message.content.length, 0),
    "prompt.base_present": systemMessages.some((message) => message.content.includes("You are L2, a language coach with personality.")),
    "prompt.profile_present": hasSection("LEARNING PROFILE"),
    "prompt.adaptive_policy_present": hasSection("ADAPTIVE COACHING POLICY"),
    "prompt.personality_present": hasSection("GENERAL CONVERSATION PERSONALITY"),
    "prompt.surface_context_present": hasSection("CURRENT PRODUCT SURFACE:"),
  };
}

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
