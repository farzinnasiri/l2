import { withoutDashes } from "./plain_text";
import { z } from "zod";
import { L2_EXPRESSIONS, type L2Expression } from "../../../shared/sensory/model";
import { structuredOutput, textOutput } from "./service";
import { buildCoachPromptStack, logCoachPromptStack, type CoachPromptMessage } from "../../domains/coaching/prompts/stack";
import type { CoachProfile } from "../../domains/coaching/model_runtime";
import type { SceneDescriptionSessionDirection } from "../../../shared/scene-description/policy";
import {
  SCENE_LEARNER_MOVES,
  SCENE_POINT_RESULTS,
  type SceneLearnerMove,
  type ScenePointObservation,
} from "../../../shared/scene-description/teaching";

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

export type SceneCoachReply = {
  content: string;
  expression?: L2Expression;
  sessionDirection: SceneDescriptionSessionDirection;
  learnerMove: SceneLearnerMove;
  observations: ScenePointObservation[];
};

/** `read` comes first so the model settles what the message means before it writes the reply. */
const sceneCoachReplySchema = z.object({
  read: z.string().describe("Private: what the learner meant and the main thing to teach, if any. One sentence."),
  learnerMove: z.enum(SCENE_LEARNER_MOVES).describe("What the learner's message is."),
  points: z.array(z.object({
    label: z.string(),
    result: z.enum(SCENE_POINT_RESULTS),
    example: z.string(),
  })).describe("The one or two language points of this exchange, or an empty list."),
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

export async function runSceneCoachTurn(request: CoachRuntimeRequest): Promise<SceneCoachReply> {
  const { messages, model } = coachTurnInput(request);
  const response = await structuredOutput(sceneCoachReplySchema, messages, {
    name: `${request.mode}_coach_turn`,
    model,
    temperature: request.temperature,
    maxTokens: request.maxTokens,
    accessPlanKey: request.profile.accessPlanKey,
  });
  return {
    content: withoutDashes(response.message.trim()),
    expression: response.expression ?? undefined,
    sessionDirection: response.sessionDirection,
    learnerMove: response.learnerMove,
    observations: response.points,
  };
}
