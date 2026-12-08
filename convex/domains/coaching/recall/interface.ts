import { v } from "convex/values";
import type { MutationCtx, QueryCtx } from "../../../_generated/server";
import { internalMutation, internalQuery } from "../../../_generated/server";
import type { Doc, Id } from "../../../_generated/dataModel";
import { CONVERSATION_RECALL_LIMITS } from "../../../../shared/coaching/policy";
import {
  conversationRecallLearnerText,
  conversationRecallVectorPartition,
  isConversationRecallQuestionOnlyText,
} from "./policy";
import { portraitDoc } from "../portrait/knowledge";

type DatabaseCtx = QueryCtx | MutationCtx;

async function validRecallSource(
  ctx: DatabaseCtx,
  sourceConversationId: Id<"chatSessions">,
  sourceUserMessageId: Id<"chatMessages">,
  sourceAssistantMessageId: Id<"chatMessages">,
) {
  const [conversation, userMessage, assistantMessage] = await Promise.all([
    ctx.db.get(sourceConversationId),
    ctx.db.get(sourceUserMessageId),
    ctx.db.get(sourceAssistantMessageId),
  ]);
  if (!conversation || !userMessage || !assistantMessage || !conversation.coachSessionId) return null;
  const coachSession = await ctx.db.get(conversation.coachSessionId);
  if (!coachSession
    || coachSession.mode !== "general"
    || (coachSession.origin ?? "chat") !== "chat"
    || userMessage.sessionId !== conversation._id
    || assistantMessage.sessionId !== conversation._id
    || userMessage.role !== "user"
    || assistantMessage.role !== "assistant"
    || userMessage.recallEligible !== true
    || isConversationRecallQuestionOnlyText(userMessage.content)
    || userMessage.sequence === undefined
    || assistantMessage.sequence !== userMessage.sequence + 1) return null;
  return {
    learningProfileId: conversation.learningProfileId,
    text: conversationRecallLearnerText(userMessage.content),
    sourceCreatedAt: userMessage.createdAt,
  };
}

export const loadSource = internalQuery({
  args: {
    sourceConversationId: v.id("chatSessions"),
    sourceUserMessageId: v.id("chatMessages"),
    sourceAssistantMessageId: v.id("chatMessages"),
    embeddingVersion: v.number(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db.query("conversationRecallChunks")
      .withIndex("by_sourceUserMessageId", (q) => q.eq("sourceUserMessageId", args.sourceUserMessageId))
      .unique();
    if (existing?.embeddingVersion === args.embeddingVersion
      && existing.vectorPartition === conversationRecallVectorPartition(
        String(existing.learningProfileId),
        args.embeddingVersion,
      )) return { kind: "already_indexed" as const };
    const source = await validRecallSource(
      ctx,
      args.sourceConversationId,
      args.sourceUserMessageId,
      args.sourceAssistantMessageId,
    );
    return source ? { kind: "ready" as const, ...source } : { kind: "ineligible" as const };
  },
});

export const storeChunk = internalMutation({
  args: {
    sourceConversationId: v.id("chatSessions"),
    sourceUserMessageId: v.id("chatMessages"),
    sourceAssistantMessageId: v.id("chatMessages"),
    embedding: v.array(v.number()),
    embeddingVersion: v.number(),
  },
  handler: async (ctx, args) => {
    const source = await validRecallSource(
      ctx,
      args.sourceConversationId,
      args.sourceUserMessageId,
      args.sourceAssistantMessageId,
    );
    if (!source) return { stored: false as const, reason: "ineligible" as const };
    const existing = await ctx.db.query("conversationRecallChunks")
      .withIndex("by_sourceUserMessageId", (q) => q.eq("sourceUserMessageId", args.sourceUserMessageId))
      .unique();
    const value = {
      ...source,
      sourceConversationId: args.sourceConversationId,
      sourceUserMessageId: args.sourceUserMessageId,
      sourceAssistantMessageId: args.sourceAssistantMessageId,
      embedding: args.embedding,
      embeddingVersion: args.embeddingVersion,
      vectorPartition: conversationRecallVectorPartition(
        String(source.learningProfileId),
        args.embeddingVersion,
      ),
    };
    if (existing) await ctx.db.replace(existing._id, value);
    else await ctx.db.insert("conversationRecallChunks", value);
    return { stored: true as const };
  },
});

function candidateProjection(candidate: {
  _id: Id<"conversationRecallChunks">;
  sourceConversationId: Id<"chatSessions">;
  sourceCreatedAt: number;
  text: string;
}) {
  return {
    id: candidate._id,
    sourceConversationId: candidate.sourceConversationId,
    sourceCreatedAt: candidate.sourceCreatedAt,
    text: `Learner said:\n${candidate.text}`,
  };
}

export const loadCandidates = internalQuery({
  args: {
    currentConversationId: v.id("chatSessions"),
    expectedLearningProfileId: v.id("learningProfiles"),
    searchText: v.string(),
    vectorIds: v.array(v.id("conversationRecallChunks")),
    embeddingVersion: v.number(),
    oldestSourceCreatedAt: v.number(),
  },
  handler: async (ctx, args) => {
    const currentConversation = await ctx.db.get(args.currentConversationId);
    const currentCoachSession = currentConversation?.coachSessionId
      ? await ctx.db.get(currentConversation.coachSessionId)
      : null;
    if (!currentConversation
      || currentConversation.learningProfileId !== args.expectedLearningProfileId
      || !currentCoachSession
      || currentCoachSession.mode !== "general"
      || (currentCoachSession.origin ?? "chat") !== "chat"
      || currentConversation.conversationFocus?.status === "active") {
      return { lexical: [], vector: [] };
    }
    const lexicalDocs = args.searchText
      ? await ctx.db.query("conversationRecallChunks")
          .withSearchIndex("search_text", (q) => q
            .search("text", args.searchText)
            .eq("learningProfileId", args.expectedLearningProfileId)
            .eq("embeddingVersion", args.embeddingVersion))
          .take(CONVERSATION_RECALL_LIMITS.candidateFetchLimitPerMethod)
      : [];
    const forgottenBefore = (await portraitDoc(ctx, args.expectedLearningProfileId))?.forgottenBefore ?? 0;
    const oldest = Math.max(args.oldestSourceCreatedAt, forgottenBefore);
    const eligibleCandidate = (candidate: Doc<"conversationRecallChunks"> | null) => candidate
      && candidate.learningProfileId === args.expectedLearningProfileId
      && candidate.embeddingVersion === args.embeddingVersion
      && candidate.sourceCreatedAt >= oldest
      && candidate.sourceConversationId !== args.currentConversationId;
    const vectorDocs = (await Promise.all(args.vectorIds.map((id) => ctx.db.get(id))))
      .filter(eligibleCandidate);
    return {
      lexical: lexicalDocs
        .filter(eligibleCandidate)
        .slice(0, CONVERSATION_RECALL_LIMITS.searchCandidatesPerMethod)
        .map(candidateProjection),
      vector: vectorDocs
        .slice(0, CONVERSATION_RECALL_LIMITS.searchCandidatesPerMethod)
        .map((candidate) => candidateProjection(candidate!)),
    };
  },
});
