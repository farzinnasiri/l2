"use node";

import { v } from "convex/values";
import { action } from "./_generated/server";
import { api, internal } from "./_generated/api";
import { generateCoachReply } from "../src/lib/coach/coach-runtime";
import { createWideEvent } from "../src/lib/wide-events";
import type { ChatMessage } from "../src/types/chat";
import type { CoachQuickAction } from "../src/lib/coach/types";
import type { Doc, Id } from "./_generated/dataModel";
import { boundedText, requireAiAccess } from "./lib/aiAccess";

type SendMessageResult = {
  userMessage: Doc<"chatMessages">;
  assistantMessage: Doc<"chatMessages"> | null;
  turnCount: number;
};

export const sendMessage = action({
  args: {
    sessionId: v.id("chatSessions"),
    clientTurnId: v.string(),
    expectedTurnCount: v.number(),
    content: v.string(),
    language: v.string(),
    quickAction: v.optional(v.union(
      v.literal("main_idea"),
      v.literal("vocabulary"),
      v.literal("grammar"),
      v.literal("discuss"),
      v.literal("simplify"),
      v.literal("explain_more"),
      v.literal("help_reply"),
    )),
  },
  handler: async (ctx, args): Promise<SendMessageResult> => {
    const persisted = await ctx.runQuery(internal.chat.getTurnByClientId, {
      sessionId: args.sessionId,
      clientTurnId: args.clientTurnId,
    });
    if (persisted?.assistantMessage) return persisted as SendMessageResult;
    const profile = await requireAiAccess(ctx, "coach_chat", 200);
    const content = boundedText(args.content, "Message", 4000);
    const displayName = profile.displayName ?? "Learner";
    const proficiency = profile.proficiency ?? 1;
    const persona = profile.persona ?? 1;

    const event = createWideEvent("chat_message_send")
      .setUser(displayName, { proficiency, persona })
      .set("message.length", content.length)
      .startTiming("total");

    try {
      const historyDocs = await ctx.runQuery(api.chat.listMessages, {
        sessionId: args.sessionId,
      }) as Doc<"chatMessages">[];

      const history: ChatMessage[] = historyDocs
        .map((message: Doc<"chatMessages">) => ({
          id: message._id,
          role: message.role,
          content: message.content,
          createdAt: new Date(message.createdAt),
        }));

      const readingLabPiece = await ctx.runQuery(api.readingLab.getForSession, {
        sessionId: args.sessionId,
      }) as Doc<"readingLabPieces"> | null;

      event.set("history.count", history.length).startTiming("ai_call");
      const aiResponse = await generateCoachReply({
        profile,
        targetLanguage: args.language,
        userMessage: content,
        history,
        quickAction: args.quickAction as CoachQuickAction | undefined,
        flow: readingLabPiece?.status === "ready"
          ? { kind: "reading_lab", piece: readingLabPiece }
          : { kind: "general" },
      });
      event.endTiming("ai_call").set("ai_response.length", aiResponse.content.length);

      const completedTurn = await ctx.runMutation(internal.chat.appendTurn, {
        sessionId: args.sessionId as Id<"chatSessions">,
        clientTurnId: args.clientTurnId,
        expectedTurnCount: args.expectedTurnCount,
        userContent: content,
        assistantContent: aiResponse.content,
        assistantExpression: aiResponse.expression,
      }) as {
        userMessage: Doc<"chatMessages"> | null;
        assistantMessage: Doc<"chatMessages"> | null;
        turnCount: number;
      };

      if (!completedTurn.userMessage || !completedTurn.assistantMessage) {
        throw new Error("Failed to save chat turn");
      }

      event.endTiming("total").success().emit();

      return {
        userMessage: completedTurn.userMessage,
        assistantMessage: completedTurn.assistantMessage,
        turnCount: completedTurn.turnCount,
      };
    } catch (error) {
      event
        .endTiming("total")
        .failure(error instanceof Error ? error : "Unknown error")
        .emit();
      throw error;
    }
  },
});
