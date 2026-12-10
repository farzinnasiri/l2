"use node";

import { SPECIALIZED_AI_MODELS } from "./models";
import { openRouterClient } from "./service";
import { openRouterCostUsd } from "./openrouter_cost";
import { observeGeneration } from "../observability/ai_telemetry_core";

export const CONVERSATION_RECALL_EMBEDDING_VERSION = 1;
const CONVERSATION_RECALL_EMBEDDING_TIMEOUT_MS = 3_000;

export async function embedConversationRecallText(text: string) {
  const model = SPECIALIZED_AI_MODELS.conversationRecallEmbedding;
  const openai = openRouterClient({ maxRetries: 0, timeout: CONVERSATION_RECALL_EMBEDDING_TIMEOUT_MS });
  return await observeGeneration({
    operation: "conversation_recall_embedding",
    provider: "openrouter",
    model,
    input: text,
    modelParameters: {
      dimensions: 1536,
      timeout_ms: CONVERSATION_RECALL_EMBEDDING_TIMEOUT_MS,
    },
  }, async () => {
    const response = await openai.embeddings.create({
      model,
      input: text,
      encoding_format: "float",
    });
    const embedding = response.data[0]?.embedding;
    if (!embedding || embedding.length !== 1536) {
      throw new Error("Conversation recall embedding returned an unexpected shape");
    }
    return {
      value: embedding,
      output: { dimensions: embedding.length },
      model: response.model,
      usage: { inputTokens: response.usage.prompt_tokens, costUsd: openRouterCostUsd(response.usage) },
      providerMetadata: { total_tokens: response.usage.total_tokens },
    };
  });
}
