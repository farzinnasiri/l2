import { ConvexError } from "convex/values";
import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import { internal } from "../../_generated/api";
import { markCoachResultPersisted } from "../coach_access/claims";
import type { CoachQuickAction } from "../../../src/domains/coaching/model-runtime";

export async function getCoachTurnByClientId(
  ctx: QueryCtx | MutationCtx,
  generalConversation: Doc<"chatSessions">,
  clientTurnId: string,
) {
  const learnerMessage = await ctx.db.query("chatMessages")
    .withIndex("by_sessionId_and_clientTurnId", (q) => q
      .eq("sessionId", generalConversation._id)
      .eq("clientTurnId", clientTurnId))
    .unique();
  if (!learnerMessage || learnerMessage.sequence === undefined) return null;
  const coachMessage = await ctx.db.query("chatMessages")
    .withIndex("by_sessionId_and_sequence", (q) => q
      .eq("sessionId", generalConversation._id)
      .gt("sequence", learnerMessage.sequence!))
    .first();
  return { userMessage: learnerMessage, assistantMessage: coachMessage, turnCount: generalConversation.turnCount };
}

export async function appendCoachTurn(
  ctx: MutationCtx,
  generalConversation: Doc<"chatSessions">,
  input: {
    clientTurnId: string;
    expectedTurnCount: number;
    learnerContent: string;
    coachContent: string;
    coachExpression?: Doc<"chatMessages">["expression"];
    accessClaimId?: Id<"coachAccessClaims">;
    showInHistory?: boolean;
    indexForRecall?: boolean;
    quickAction?: CoachQuickAction;
  },
) {
  const existing = await getCoachTurnByClientId(ctx, generalConversation, input.clientTurnId);
  if (existing) {
    await markCoachResultPersisted(ctx, input.accessClaimId, {
      learningProfileId: generalConversation.learningProfileId,
      capabilities: ["general_conversation", "conversation_focus", "reading_lab_discuss", "scene_description_turn"],
      accessKey: `chat:${generalConversation._id}:${input.clientTurnId}`,
    });
    return existing;
  }
  if (generalConversation.turnCount !== input.expectedTurnCount) throw new ConvexError("COACH_TURN_CONFLICT");
  const now = Date.now();
  const latestMessage = await ctx.db.query("chatMessages")
    .withIndex("by_sessionId_and_sequence", (q) => q.eq("sessionId", generalConversation._id))
    .order("desc")
    .first();
  const sequence = (latestMessage?.sequence ?? -1) + 1;
  const learnerMessageId = await ctx.db.insert("chatMessages", {
    sessionId: generalConversation._id,
    role: "user",
    content: input.learnerContent,
    sequence,
    clientTurnId: input.clientTurnId,
    quickAction: input.quickAction,
    recallEligible: input.indexForRecall || undefined,
    createdAt: now,
  });
  const coachMessageId = await ctx.db.insert("chatMessages", {
    sessionId: generalConversation._id,
    role: "assistant",
    content: input.coachContent,
    expression: input.coachExpression,
    sequence: sequence + 1,
    createdAt: now,
  });
  const turnCount = generalConversation.turnCount + 1;
  await ctx.db.patch(generalConversation._id, { turnCount, updatedAt: now });
  if (generalConversation.coachSessionId) {
    await ctx.db.patch(generalConversation.coachSessionId, {
      historyVisible: input.showInHistory ?? true,
      turnCount,
      updatedAt: now,
    });
  }
  await markCoachResultPersisted(ctx, input.accessClaimId, {
    learningProfileId: generalConversation.learningProfileId,
    capabilities: ["general_conversation", "conversation_focus", "reading_lab_discuss", "scene_description_turn"],
    accessKey: `chat:${generalConversation._id}:${input.clientTurnId}`,
  });
  if (input.indexForRecall) {
    await ctx.scheduler.runAfter(0, internal.domains.coaching.recall.actions.indexCompletedTurn, {
      sourceConversationId: generalConversation._id,
      sourceUserMessageId: learnerMessageId,
      sourceAssistantMessageId: coachMessageId,
    });
  }
  return {
    userMessage: (await ctx.db.get(learnerMessageId))!,
    assistantMessage: await ctx.db.get(coachMessageId),
    turnCount,
  };
}
