"use node";

import { v } from "convex/values";
import { action } from "./_generated/server";
import { api, internal } from "./_generated/api";
import { generateCoachReply } from "../src/lib/coach/coach-runtime";
import { createConvexWideEvent, scheduleWideEvent } from "./lib/observability";
import type { ChatMessage } from "../src/types/chat";
import type { CoachQuickAction } from "../src/lib/coach/types";
import type { Doc, Id } from "./_generated/dataModel";
import { boundedText, requireAiAccess } from "./lib/aiAccess";
import { withL2AiTrace } from "./lib/aiTelemetry";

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
    const proficiency = profile.proficiency ?? 1;
    const persona = profile.persona ?? 1;

    const event = createConvexWideEvent("chat_message_send")
      .setUser(String(profile._id), { proficiency, persona })
      .set("chat.session_id", String(args.sessionId))
      .set("chat.expected_turn", args.expectedTurnCount)
      .set("chat.quick_action", args.quickAction ?? "none")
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
      const aiResponse = await withL2AiTrace({
        actorId: String(profile._id),
        feature: readingLabPiece?.status === "ready" ? "reading_lab_chat" : "general_chat",
        sessionId: String(args.sessionId),
        correlationId: args.clientTurnId,
        properties: {
          "chat.quick_action": args.quickAction ?? "none",
        },
      }, async (trace) => {
        event.set("ai.trace_id", trace.traceId);
        return await generateCoachReply({
          profile,
          targetLanguage: args.language,
          userMessage: content,
          history,
          quickAction: args.quickAction as CoachQuickAction | undefined,
          flow: readingLabPiece?.status === "ready"
            ? { kind: "reading_lab", piece: readingLabPiece }
            : { kind: "general" },
        });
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

      event.endTiming("total").success();
      await scheduleWideEvent(ctx, event);

      return {
        userMessage: completedTurn.userMessage,
        assistantMessage: completedTurn.assistantMessage,
        turnCount: completedTurn.turnCount,
      };
    } catch (error) {
      event
        .endTiming("total")
        .failure(error instanceof Error ? error : "Unknown error");
      await scheduleWideEvent(ctx, event);
      throw error;
    }
  },
});
