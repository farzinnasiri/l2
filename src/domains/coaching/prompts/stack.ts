import { COACHING_CONFIG } from "@/domains/coaching/config";
import { BASE_COACH_SYSTEM_PROMPT } from "./base.prompt";
import { languageArchetypePrompt } from "./language-archetype.prompt";
import { buildAdaptiveCoachPolicy } from "./adaptive-policy.prompt";
import { buildCoachProfileBlock } from "./profile-block.prompt";
import { GENERAL_CONVERSATION_PERSONALITY_VERSION } from "./general-conversation.prompt";
import type { CoachProfile } from "../model-runtime";

export type CoachPromptMessage = {
  role: "system" | "user" | "assistant";
  content: string;
  images?: Array<{ url: string; detail?: "auto" | "low" | "high" }>;
};

export type CoachPromptStackInput = {
  profile: CoachProfile;
  learningLanguage: string;
  adaptivePosture?: "learning_activity" | "open_conversation";
  flowPrompt: string;
  history?: CoachPromptMessage[];
  userMessage: string;
  userImages?: Array<{ url: string; detail?: "auto" | "low" | "high" }>;
  extraSystemPrompts?: string[];
};

const COACH_PROMPT_STACK_VERSION = 20;

export function coachPromptTelemetry(messages: CoachPromptMessage[]) {
  const systemMessages = messages.filter((message) => message.role === "system");
  const hasSection = (heading: string) => systemMessages.some((message) => message.content.startsWith(heading));
  return {
    "prompt.stack_version": COACH_PROMPT_STACK_VERSION,
    "prompt.personality_version": GENERAL_CONVERSATION_PERSONALITY_VERSION,
    "prompt.system_message_count": systemMessages.length,
    "prompt.system_characters": systemMessages.reduce((total, message) => total + message.content.length, 0),
    "prompt.image_count": messages.reduce((total, message) => total + (message.images?.length ?? 0), 0),
    "prompt.base_present": systemMessages.some((message) => message.content === BASE_COACH_SYSTEM_PROMPT),
    "prompt.profile_present": hasSection("ABOUT THE LEARNER"),
    "prompt.adaptive_policy_present": hasSection("HOW TO COACH THIS LEARNER"),
    "prompt.personality_present": hasSection("THIS IS A CHAT"),
    "prompt.natural_speech_present": hasSection("HOW REAL PEOPLE TEXT"),
    "prompt.learner_portrait_present": hasSection("WHAT YOU KNOW ABOUT"),
    "prompt.language_archetype_present": hasSection("THE LEARNER'S CHOSEN EXPRESSION"),
    "prompt.conversation_recall_present": hasSection("PAST CONVERSATION EXCERPTS"),
    "prompt.daily_mood_present": systemMessages.some((message) =>
      message.content.includes("today. Do not") && message.content.includes("announce that you are adjusting")),
    "prompt.plan_awareness_present": hasSection("THE LEARNER'S CURRENT PLAN"),
    "prompt.surface_context_present": hasSection("WHAT THE LEARNER IS DOING IN L2:"),
    "prompt.scene_description_present": hasSection("CURRENT ACTIVITY: SCENE DESCRIPTION"),
    "prompt.phrase_practice_present": hasSection("PRACTICING THE PHRASES"),
  };
}

export function buildStableCoachContext(
  profile: CoachProfile,
  learningLanguage: string,
  adaptivePosture: "learning_activity" | "open_conversation" = "learning_activity",
): CoachPromptMessage[] {
  return [
    { role: "system", content: BASE_COACH_SYSTEM_PROMPT },
    { role: "system", content: buildCoachProfileBlock(profile, learningLanguage) },
    { role: "system", content: buildAdaptiveCoachPolicy(profile, learningLanguage, adaptivePosture) },
  ];
}

export function buildCoachPromptStack(input: CoachPromptStackInput): CoachPromptMessage[] {
  const expression = languageArchetypePrompt(input.learningLanguage, input.profile.languageArchetype);
  return [
    ...buildStableCoachContext(input.profile, input.learningLanguage, input.adaptivePosture),
    ...(expression ? [{ role: "system" as const, content: expression }] : []),
    { role: "system", content: input.flowPrompt },
    ...(input.extraSystemPrompts ?? []).map((content) => ({ role: "system" as const, content })),
    ...(input.history ?? []),
    { role: "user", content: input.userMessage, images: input.userImages },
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
      images: message.images?.length ?? 0,
      ...(sensitive ? { content: message.content } : {}),
    })),
  });
}
