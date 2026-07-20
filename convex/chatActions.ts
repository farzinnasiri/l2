"use node";

import { v } from "convex/values";
import { action } from "./_generated/server";
import { api, internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";

type CoachTurnResult = {
  userMessage: Doc<"chatMessages">;
  assistantMessage: Doc<"chatMessages"> | null;
  turnCount: number;
};

const quickActionValidator = v.optional(v.union(
  v.literal("main_idea"),
  v.literal("vocabulary"),
  v.literal("grammar"),
  v.literal("discuss"),
  v.literal("simplify"),
  v.literal("explain_more"),
  v.literal("help_reply"),
  v.literal("term_nuance"),
  v.literal("term_memory"),
  v.literal("term_use"),
  v.literal("terms_connect"),
  v.literal("terms_compare"),
  v.literal("terms_use"),
));

/** Compatibility adapter for clients that still address a general conversation directly. */
export const sendMessage = action({
  args: {
    sessionId: v.id("chatSessions"),
    clientTurnId: v.string(),
    expectedTurnCount: v.number(),
    content: v.string(),
    quickAction: quickActionValidator,
  },
  handler: async (ctx, args): Promise<CoachTurnResult> => {
    const coachSessionId = await ctx.runQuery(internal.coachSessions.getCoachSessionIdForGeneralConversation, {
      generalConversationId: args.sessionId,
    });
    return await ctx.runAction(api.coachActions.sendTurn, {
      coachSessionId,
      clientTurnId: args.clientTurnId,
      expectedTurnCount: args.expectedTurnCount,
      content: args.content,
      quickAction: args.quickAction,
    });
  },
});

/** Compatibility adapter for the legacy focused-opening action. */
export const openFocusedConversation = action({
  args: { sessionId: v.id("chatSessions") },
  returns: v.null(),
  handler: async (ctx, args): Promise<null> => {
    const coachSessionId = await ctx.runQuery(internal.coachSessions.getCoachSessionIdForGeneralConversation, {
      generalConversationId: args.sessionId,
    });
    return await ctx.runAction(api.coachActions.openFocusedGeneral, { coachSessionId });
  },
});
