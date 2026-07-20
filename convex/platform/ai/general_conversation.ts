import { ChatOpenRouter } from "@langchain/openrouter";
import { z } from "zod";
import { L2_EXPRESSIONS, type L2Expression } from "@/platform/sensory/model";
import { observeLangChainCall } from "@/platform/ai/service";
import type { CoachPromptMessage } from "../../../src/domains/coaching/prompt-stack";

const generalConversationReplySchema = z.object({
  message: z.string().min(1).describe("The conversational reply shown to the learner. Never include JSON or expression metadata in this text."),
  expression: z.enum(L2_EXPRESSIONS).nullable().describe("A new visible L2 face expression, or null when the face should remain unchanged."),
});

export type GeneralConversationReply = {
  content: string;
  expression?: L2Expression;
};

function openRouterKey() {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("OPENROUTER_API_KEY is missing from the Convex environment.");
  return key;
}

export async function runGeneralConversationTurn(messages: CoachPromptMessage[]): Promise<GeneralConversationReply> {
  const primaryModel = process.env.GENERAL_CHAT_MODEL || "x-ai/grok-4.5";
  const fallbackModel = process.env.GENERAL_CHAT_FALLBACK_MODEL || "openai/gpt-5.4";
  const model = new ChatOpenRouter(primaryModel, {
    apiKey: openRouterKey(),
    models: [primaryModel, fallbackModel],
    temperature: 0.78,
    maxTokens: 240,
    siteName: "L2",
  });
  const structured = model.withStructuredOutput(generalConversationReplySchema, {
    name: "l2_general_chat_reply",
    strict: true,
    includeRaw: true,
  });
  const response = await observeLangChainCall(
    messages,
    {
      operation: "chat_general_turn",
      provider: "openrouter",
      model: primaryModel,
      baseUrl: "https://openrouter.ai/api/v1",
      modelParameters: { temperature: 0.78, max_tokens: 240, fallback_model: fallbackModel },
    },
    async () => {
      const result = await structured.invoke(messages);
      if (result.parsed === null) {
        throw new Error("AI returned invalid structured output for general conversation");
      }
      return { response: result.raw, value: result.parsed, output: result.parsed };
    },
  );
  return {
    content: response.message.trim(),
    expression: response.expression ?? undefined,
  };
}
