import { v } from "convex/values";
import type { Id } from "../../_generated/dataModel";
import type { QueryCtx } from "../../_generated/server";
import { internalMutation, internalQuery } from "../../_generated/server";
import { l2ExpressionValidator, l2ReactionValidator } from "../../schemaValidators";
import { notify } from "../notifications/delivery";
import { appendCoachTurn, getCoachTurnByClientId } from "./turns";

const NOTIFICATION_THREAD_HISTORY = 30;

async function generalConversationOf(ctx: Pick<QueryCtx, "db">, learningProfileId: Id<"learningProfiles">, coachSessionId: Id<"coachSessions">) {
  const coachSession = await ctx.db.get(coachSessionId);
  if (!coachSession || coachSession.learningProfileId !== learningProfileId || coachSession.mode !== "general" || !coachSession.generalConversationId) return null;
  return await ctx.db.get(coachSession.generalConversationId);
}

export const context = internalQuery({
  args: { learningProfileId: v.id("learningProfiles"), coachSessionId: v.id("coachSessions") },
  handler: async (ctx, args) => {
    const conversation = await generalConversationOf(ctx, args.learningProfileId, args.coachSessionId);
    if (!conversation) return null;
    const messages = await ctx.db.query("chatMessages")
      .withIndex("by_sessionId_and_sequence", (q) => q.eq("sessionId", conversation._id))
      .order("desc")
      .take(NOTIFICATION_THREAD_HISTORY);
    return {
      generalConversationId: conversation._id,
      turnCount: conversation.turnCount,
      history: messages.reverse().map((message) => ({
        id: message._id,
        role: message.role,
        content: message.content,
        createdAt: message.createdAt,
      })),
    };
  },
});

export const save = internalMutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    coachSessionId: v.id("coachSessions"),
    clientTurnId: v.string(),
    expectedTurnCount: v.number(),
    learnerContent: v.string(),
    coachContent: v.string(),
    coachExtraBubbles: v.optional(v.array(v.string())),
    coachExpression: v.optional(l2ExpressionValidator),
    learnerReaction: v.optional(l2ReactionValidator),
    accessClaimId: v.id("coachAccessClaims"),
  },
  returns: v.boolean(),
  handler: async (ctx, args) => {
    const conversation = await generalConversationOf(ctx, args.learningProfileId, args.coachSessionId);
    if (!conversation) return false;
    if (await getCoachTurnByClientId(ctx, conversation, args.clientTurnId)) return true;
    const { learningProfileId, coachSessionId, ...turn } = args;
    const result = await appendCoachTurn(ctx, conversation, { ...turn, indexForRecall: true });
    if (!result.assistantMessage) return false;
    await notify(ctx, {
      learningProfileId,
      kind: "l2_reply",
      body: [args.coachContent, ...(args.coachExtraBubbles ?? [])].join("\n"),
      coachSessionId,
      now: Date.now(),
    });
    return true;
  },
});
