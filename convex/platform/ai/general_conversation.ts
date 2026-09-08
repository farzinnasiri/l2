import { z } from "zod";
import { L2_EXPRESSIONS, type L2Expression } from "@/platform/sensory/model";
import { structuredOutput } from "./service";
import { coachPromptTelemetry, type CoachPromptMessage } from "../../../src/domains/coaching/prompts/stack";
import type { AiTextWorkload } from "../../domains/access/ai_model_policy";

const generalConversationReplySchema = z.object({
  message: z.string().min(1).describe("The conversational reply shown to the learner. Never include JSON or expression metadata in this text."),
  expression: z.enum(L2_EXPRESSIONS).nullable().describe("A new visible L2 face expression, or null when the face should remain unchanged."),
});

export type GeneralConversationReply = {
  content: string;
  expression?: L2Expression;
};

export async function runGeneralConversationTurn(
  messages: CoachPromptMessage[],
  accessPlanKey?: string,
  workload: Extract<AiTextWorkload, "generalConversation" | "contextualCoach"> = "generalConversation",
): Promise<GeneralConversationReply> {
  const response = await structuredOutput(
    generalConversationReplySchema,
    messages,
    {
      name: "chat_general_turn",
      model: workload,
      temperature: 0.78,
      // Astra's completion budget includes reasoning as well as the short reply.
      maxTokens: workload === "generalConversation" ? 2_048 : 240,
      accessPlanKey,
      telemetryProperties: coachPromptTelemetry(messages),
    },
  );
  return {
    content: response.message.trim(),
    expression: response.expression ?? undefined,
  };
}
