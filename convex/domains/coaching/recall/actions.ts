"use node";

import { v } from "convex/values";
import { internalAction } from "../../../_generated/server";
import { internal } from "../../../_generated/api";
import {
  CONVERSATION_RECALL_EMBEDDING_VERSION,
  embedConversationRecallText,
} from "../../../platform/ai/embeddings";
import { createConvexWideEvent, scheduleWideEvent } from "../../../platform/observability/wide_events";
import { withL2AiTrace } from "../../../platform/observability/ai_telemetry";

const MAX_INDEX_ATTEMPTS = 3;

function retryDelayMs(attempt: number) {
  return 1_000 * (2 ** (attempt - 1));
}

export const indexCompletedTurn = internalAction({
  args: {
    sourceConversationId: v.id("chatSessions"),
    sourceUserMessageId: v.id("chatMessages"),
    sourceAssistantMessageId: v.id("chatMessages"),
    attempt: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const attempt = args.attempt ?? 1;
    const sourceRef = {
      sourceConversationId: args.sourceConversationId,
      sourceUserMessageId: args.sourceUserMessageId,
      sourceAssistantMessageId: args.sourceAssistantMessageId,
    };
    const event = createConvexWideEvent("conversation_recall_index")
      .set("recall.source_conversation_id", String(args.sourceConversationId))
      .set("recall.embedding_version", CONVERSATION_RECALL_EMBEDDING_VERSION)
      .set("recall.index_attempt", attempt)
      .startTiming("total");
    try {
      const source = await ctx.runQuery(internal.domains.coaching.recall.interface.loadSource, {
        ...sourceRef,
        embeddingVersion: CONVERSATION_RECALL_EMBEDDING_VERSION,
      });
      if (source.kind !== "ready") {
        event.set("recall.index_status", source.kind).endTiming("total").success();
        await scheduleWideEvent(ctx, event);
        return null;
      }
      event.setUser(String(source.learningProfileId));
      const embedding = await withL2AiTrace(ctx, {
        actorId: String(source.learningProfileId),
        feature: "conversation_recall_index",
        sessionId: String(args.sourceConversationId),
        correlationId: String(args.sourceUserMessageId),
        contentPolicy: "metadata_only",
        properties: {
          "conversation_recall.embedding_version": CONVERSATION_RECALL_EMBEDDING_VERSION,
        },
      }, async () => await embedConversationRecallText(source.text));
      const result = await ctx.runMutation(internal.domains.coaching.recall.interface.storeChunk, {
        ...sourceRef,
        embedding,
        embeddingVersion: CONVERSATION_RECALL_EMBEDDING_VERSION,
      });
      event
        .set("recall.index_status", result.stored ? "stored" : result.reason)
        .set("recall.source_characters", source.text.length)
        .endTiming("total")
        .success();
      await scheduleWideEvent(ctx, event);
      return null;
    } catch (error) {
      let retryScheduled = false;
      if (attempt < MAX_INDEX_ATTEMPTS) {
        try {
          await ctx.scheduler.runAfter(
            retryDelayMs(attempt),
            internal.domains.coaching.recall.actions.indexCompletedTurn,
            { ...sourceRef, attempt: attempt + 1 },
          );
          retryScheduled = true;
        } catch (scheduleError) {
          event.set(
            "recall.retry_schedule_error_type",
            scheduleError instanceof Error ? scheduleError.name : "UnknownError",
          );
        }
      }
      event
        .set("recall.retry_scheduled", retryScheduled)
        .endTiming("total")
        .failure(error instanceof Error ? error : "Unknown recall indexing error");
      await scheduleWideEvent(ctx, event);
      throw error;
    }
  },
});
