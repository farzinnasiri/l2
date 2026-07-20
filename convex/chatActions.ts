"use node";

import { v } from "convex/values";
import { action } from "./_generated/server";
import { api, internal } from "./_generated/api";
import { generateCoachReply } from "../src/lib/coach/coach-runtime";
import { createConvexWideEvent, scheduleWideEvent } from "./lib/observability";
import type { ChatMessage } from "../src/types/chat";
import type { CoachQuickAction } from "../src/lib/coach/types";
import type { ResolvedConversationFocus } from "../src/lib/coach/types";
import { focusedOpeningInstruction } from "../src/lib/coach/conversation-focus-prompt";
import { CONVERSATION_FOCUS_LIMITS } from "../src/constants/conversation-focus";
import type { Doc, Id } from "./_generated/dataModel";
import { boundedText } from "./lib/aiAccess";
import { withL2AiTrace } from "./lib/aiTelemetry";
import type { CoachProfile } from "../src/lib/coach/types";

type CoachReservation = {
  claimId: Id<"coachAccessClaims">;
  acquired: boolean;
  accessMode: "limited" | "available" | "unrestricted";
  appointmentId?: Id<"coachAppointmentOccurrences">;
  leaseExpiresAt?: number;
  profile: CoachProfile;
  policyVersion: number;
};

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
    quickAction: v.optional(v.union(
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
    )),
  },
  handler: async (ctx, args): Promise<SendMessageResult> => {
    const persisted = await ctx.runQuery(internal.chat.getTurnByClientId, {
      sessionId: args.sessionId,
      clientTurnId: args.clientTurnId,
    });
    if (persisted?.assistantMessage) {
      await ctx.runMutation(internal.coachAccess.settleByAccessKey, {
        accessKey: `chat:${args.sessionId}:${args.clientTurnId}`,
      });
      return persisted as SendMessageResult;
    }
    const learningProfile = await ctx.runQuery(internal.chat.getSessionLearningProfile, {
      sessionId: args.sessionId,
    });
    const content = boundedText(args.content, "Message", 4000);
    const resolvedFocus = await ctx.runQuery(internal.chat.resolveConversationFocus, {
      sessionId: args.sessionId,
    });
    if (resolvedFocus && !resolvedFocus.available) {
      throw new Error("The conversation focus is no longer available. Remove or replace it to continue.");
    }
    const conversationFocus = resolvedFocus as ResolvedConversationFocus | null;
    const readingLabSession = await ctx.runQuery(api.readingLab.getForSession, {
      sessionId: args.sessionId,
    }) as Doc<"readingLabPieces"> | null;
    const capability = readingLabSession?.status === "ready"
      ? "reading_lab_discuss" as const
      : conversationFocus
        ? "conversation_focus" as const
        : "general_chat" as const;
    const coachBrief = capability === "general_chat"
      ? await ctx.runMutation(internal.coachBriefs.getFresh, { learningProfileId: learningProfile._id })
      : null;
    const reservation = await ctx.runMutation(internal.coachAccess.reserve, {
      learningProfileId: learningProfile._id,
      capability,
      accessKey: `chat:${args.sessionId}:${args.clientTurnId}`,
      coachSessionId: readingLabSession?.coachSessionId,
      generalChatSessionId: capability === "general_chat" ? args.sessionId : undefined,
    });
    const profile = reservation.profile;
    const proficiency = profile.proficiency ?? 1;
    const persona = profile.persona ?? 1;
    const readingPromptTruncated = conversationFocus?.kind === "reading"
      ? conversationFocus.reading.paragraphs.reduce((total, paragraph) => total + paragraph.text.length + 2, 0) > CONVERSATION_FOCUS_LIMITS.maxReadingPromptChars
      : false;

    const event = createConvexWideEvent("chat_message_send")
      .setUser(String(profile._id), { proficiency, persona })
      .set("chat.session_id", String(args.sessionId))
      .set("chat.expected_turn", args.expectedTurnCount)
      .set("chat.quick_action", args.quickAction ?? "none")
      .set("message.length", content.length)
      .set("focus.kind", conversationFocus?.kind ?? "none")
      .set("focus.source", conversationFocus?.source ?? "none")
      .set("focus.item_count", conversationFocus?.kind === "terms" ? conversationFocus.terms.length : conversationFocus ? 1 : 0)
      .set("focus.has_passage", conversationFocus?.kind === "reading" && Boolean(conversationFocus.selectedText))
      .set("focus.prompt_truncated", readingPromptTruncated)
      .set("focus.turn", conversationFocus ? resolvedFocus!.focusedTurnCount + 1 : 0)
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

      event.set("history.count", history.length).startTiming("ai_call");
      const aiResponse = await withL2AiTrace({
        actorId: String(profile._id),
        feature: readingLabSession?.status === "ready" ? "reading_lab_chat" : "general_chat",
        sessionId: String(args.sessionId),
        correlationId: args.clientTurnId,
        contentPolicy: conversationFocus ? "metadata_only" : "full",
        properties: {
          "chat.quick_action": args.quickAction ?? "none",
          "focus.kind": conversationFocus?.kind ?? "none",
          "focus.source": conversationFocus?.source ?? "none",
          "focus.prompt_truncated": readingPromptTruncated,
          "focus.turn": conversationFocus ? resolvedFocus!.focusedTurnCount + 1 : 0,
          "coach.access_mode": reservation.accessMode,
          "coach.policy_version": reservation.policyVersion,
        },
      }, async (trace) => {
        event.set("ai.trace_id", trace.traceId);
        return await generateCoachReply({
          profile,
          targetLanguage: learningProfile.language,
          userMessage: content,
          history,
          quickAction: args.quickAction as CoachQuickAction | undefined,
          flow: readingLabSession?.status === "ready"
            ? { kind: "reading_lab", session: readingLabSession }
            : { kind: "general" },
          conversationFocus: readingLabSession?.status === "ready" ? undefined : conversationFocus ?? undefined,
          coachBrief: coachBrief ? [
            "COACH CONTINUITY BRIEF (system-derived; never claim facts beyond it):",
            `Appointment pattern: ${coachBrief.recentAppointments.map((item) => item.status).join(", ") || "no recent appointments"}.`,
            `Practice progress: ${coachBrief.currentWeekAnytimeCompleted} anytime and ${coachBrief.currentWeekCoachCompleted} coach-window activities completed recently.`,
            `Current learning actions: ${coachBrief.recentLearningActions.map((item) => `${item.title} (${item.count})`).join("; ") || "none"}.`,
            coachBrief.cueKey && coachBrief.cueKey !== coachBrief.consumedCueKey
              ? `Relationship cue: ${coachBrief.relationshipStance}. Acknowledge the pattern once with curiosity and care. Do not guilt, punish, moralize, or fabricate disappointment.`
              : "Do not raise attendance proactively on this turn.",
          ].join("\n") : undefined,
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
        coachAccessClaimId: reservation.claimId,
      }) as {
        userMessage: Doc<"chatMessages"> | null;
        assistantMessage: Doc<"chatMessages"> | null;
        turnCount: number;
      };

      if (!completedTurn.userMessage || !completedTurn.assistantMessage) {
        throw new Error("Failed to save chat turn");
      }

      await ctx.runMutation(internal.coachAccess.consume, { claimId: reservation.claimId });
      if (coachBrief?.cueKey && coachBrief.cueKey !== coachBrief.consumedCueKey) {
        await ctx.runMutation(internal.coachBriefs.consumeCue, {
          learningProfileId: learningProfile._id,
          cueKey: coachBrief.cueKey,
        });
      }

      event.endTiming("total").success();
      await scheduleWideEvent(ctx, event);

      return {
        userMessage: completedTurn.userMessage,
        assistantMessage: completedTurn.assistantMessage,
        turnCount: completedTurn.turnCount,
      };
    } catch (error) {
      await ctx.runMutation(internal.coachAccess.release, { claimId: reservation.claimId });
      event
        .endTiming("total")
        .failure(error instanceof Error ? error : "Unknown error");
      await scheduleWideEvent(ctx, event);
      throw error;
    }
  },
});

export const openFocusedConversation = action({
  args: { sessionId: v.id("chatSessions") },
  handler: async (ctx, args): Promise<null> => {
    const focusResult = await ctx.runQuery(internal.chat.resolveConversationFocus, { sessionId: args.sessionId });
    if (!focusResult || !focusResult.available) throw new Error("The conversation focus is no longer available.");
    if (focusResult.openingStatus === "complete" || focusResult.openingStatus === "not_requested") return null;
    const focus = focusResult as ResolvedConversationFocus & { openingStatus: "pending" | "failed" };
    const openingClaimedAt: number | null = await ctx.runMutation(internal.chat.claimFocusedOpening, {
      sessionId: args.sessionId,
      expectedAttachedAt: focus.attachedAt,
    });
    if (!openingClaimedAt) return null;
    let reservation: CoachReservation;
    try {
      const learningProfile = await ctx.runQuery(internal.chat.getSessionLearningProfile, {
        sessionId: args.sessionId,
      });
      reservation = await ctx.runMutation(internal.coachAccess.reserve, {
        learningProfileId: learningProfile._id,
        capability: "conversation_focus",
        accessKey: `focus:${args.sessionId}:${focus.attachedAt}`,
      });
    } catch (error) {
      await ctx.runMutation(internal.chat.setFocusedOpeningFailed, {
        sessionId: args.sessionId,
        expectedAttachedAt: focus.attachedAt,
        expectedOpeningClaimedAt: openingClaimedAt,
      });
      throw error;
    }
    const profile = reservation.profile;
    const event = createConvexWideEvent("chat_focus_opening")
      .setUser(String(profile._id), { proficiency: profile.proficiency ?? 1, persona: profile.persona ?? 1 })
      .set("chat.session_id", String(args.sessionId))
      .set("focus.kind", focus.kind)
      .set("focus.source", focus.source)
      .set("focus.language", focus.language)
      .set("focus.item_count", focus.kind === "terms" ? focus.terms.length : 1)
      .set("focus.has_passage", focus.kind === "reading" && Boolean(focus.selectedText))
      .startTiming("total");
    try {
      const response = await withL2AiTrace({
        actorId: String(profile._id),
        feature: "general_chat_focus_opening",
        sessionId: String(args.sessionId),
        contentPolicy: "metadata_only",
        properties: { "focus.kind": focus.kind, "focus.source": focus.source },
      }, async () => await generateCoachReply({
        profile,
        targetLanguage: focus.language,
        userMessage: "Begin the focused conversation.",
        history: [],
        flow: { kind: "general" },
        conversationFocus: focus,
        openingInstruction: focusedOpeningInstruction(focus),
      }));
      await ctx.runMutation(internal.chat.appendFocusedOpening, {
        sessionId: args.sessionId,
        expectedAttachedAt: focus.attachedAt,
        expectedOpeningClaimedAt: openingClaimedAt,
        content: response.content,
        expression: response.expression,
        coachAccessClaimId: reservation.claimId,
      });
      await ctx.runMutation(internal.coachAccess.consume, { claimId: reservation.claimId });
      event.endTiming("total").success();
      await scheduleWideEvent(ctx, event);
      return null;
    } catch (error) {
      await ctx.runMutation(internal.coachAccess.release, { claimId: reservation.claimId });
      await ctx.runMutation(internal.chat.setFocusedOpeningFailed, {
        sessionId: args.sessionId,
        expectedAttachedAt: focus.attachedAt,
        expectedOpeningClaimedAt: openingClaimedAt,
      });
      event.endTiming("total").failure(error instanceof Error ? error : "Unknown error");
      await scheduleWideEvent(ctx, event);
      throw error;
    }
  },
});
