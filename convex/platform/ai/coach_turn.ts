import { z } from "zod";
import { L2_EXPRESSIONS, type L2Expression } from "../../../src/platform/sensory/model";
import { structuredOutput, textOutput } from "./service";
import { buildCoachPromptStack, logCoachPromptStack, type CoachPromptMessage } from "../../../src/domains/coaching/prompts/stack";
import type { CoachProfile } from "../../../src/domains/coaching/model-runtime";
import type { SceneDescriptionSessionDirection } from "../../../src/domains/scene-description/policy";

export type CoachRuntimeMode = "general" | "reading_lab" | "scene_description" | "roleplay_live" | "roleplay_review";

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

export type ExpressiveCoachReply = {
  content: string;
  expression?: L2Expression;
  sessionDirection: SceneDescriptionSessionDirection;
};

const expressiveCoachReplySchema = z.object({
  message: z.string().min(1).describe("The conversational reply shown to the learner. Never include timestamps, JSON, or expression metadata in this text."),
  expression: z.enum(L2_EXPRESSIONS).nullable().describe("The visible L2 face expression that best matches this reply, or null to retain the current expression."),
  sessionDirection: z.enum(["continue", "begin_closing", "complete"]).describe("Scene Description lifecycle direction. Follow the current turn-state instructions exactly; this field is never shown to the learner."),
});

function coachTurnInput(request: CoachRuntimeRequest) {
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
    ? "readingCoach" as const
    : request.mode === "scene_description"
      ? "sceneDescriptionCoach" as const
      : request.mode === "roleplay_live" || request.mode === "roleplay_review"
        ? "roleplayCoach" as const
        : null;
  if (!model) throw new Error("General conversation must use the OpenRouter runtime");
  return { messages, model };
}

export async function runCoachTurn(request: CoachRuntimeRequest) {
  const { messages, model } = coachTurnInput(request);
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

export async function runExpressiveCoachTurn(request: CoachRuntimeRequest): Promise<ExpressiveCoachReply> {
  const { messages, model } = coachTurnInput(request);
  const response = await structuredOutput(expressiveCoachReplySchema, messages, {
    name: `${request.mode}_coach_turn`,
    model,
    temperature: request.temperature,
    maxTokens: request.maxTokens,
    accessPlanKey: request.profile.accessPlanKey,
  });
  return {
    content: response.message.trim(),
    expression: response.expression ?? undefined,
    sessionDirection: response.sessionDirection,
  };
}
