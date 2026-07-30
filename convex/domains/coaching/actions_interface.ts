"use node";

import { v } from "convex/values";
import { action } from "../../_generated/server";
import { api, internal } from "../../_generated/api";
import { generateCoachReply } from "./reply";
import { createConvexWideEvent, scheduleWideEvent } from "../../platform/observability/wide_events";
import type { CoachMessage } from "../../../src/domains/coaching/model";
import type { CoachQuickAction } from "../../../src/domains/coaching/model-runtime";
import type { ResolvedConversationFocus } from "../../../src/domains/coaching/model-runtime";
import { focusedOpeningInstruction } from "../../../src/domains/coaching/prompts/conversation-focus.prompt";
import { CONVERSATION_FOCUS_LIMITS } from "../../../src/domains/coaching/policy";
import type { Doc, Id } from "../../_generated/dataModel";
import {
  boundedText,
  MAX_CHAT_MESSAGE_CHARACTERS,
} from "../../platform/ai/access";
import { withL2AiTrace } from "../../platform/observability/ai_telemetry";
import type { CoachProfile } from "../../../src/domains/coaching/model-runtime";

type CoachReservation = {
  claimId: Id<"coachAccessClaims">;
  acquired: boolean;
  accessMode: "limited" | "available" | "unrestricted";
  appointmentId?: Id<"coachAppointmentOccurrences">;
  leaseExpiresAt?: number;
  profile: CoachProfile;
  policyVersion: number;
};

type CoachTurnResult = {
  userMessage: Doc<"chatMessages">;
  assistantMessage: Doc<"chatMessages"> | null;
  turnCount: number;
};

const sendTurn = action({
  args: {
    coachSessionId: v.id("coachSessions"),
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
  handler: async (ctx, args): Promise<CoachTurnResult> => {
    const generalConversationId = await ctx.runQuery(internal.domains.coaching.interface.getGeneralConversationId, {
      coachSessionId: args.coachSessionId,
    });
    const persisted = await ctx.runQuery(internal.domains.coaching.interface.getTurnByClientId, {
      coachSessionId: args.coachSessionId,
      clientTurnId: args.clientTurnId,
    });
    if (persisted?.assistantMessage) {
      await ctx.runMutation(internal.domains.coach_access.interface.settleByAccessKey, {
        accessKey: `chat:${generalConversationId}:${args.clientTurnId}`,
      });
      return persisted as CoachTurnResult;
    }
    const learningProfile = await ctx.runQuery(internal.domains.coaching.general_conversations_interface.getLearningProfile, {
      generalConversationId,
    });
    const content = boundedText(
      args.content,
      "Message",
      MAX_CHAT_MESSAGE_CHARACTERS,
    );
    const resolvedFocus = await ctx.runQuery(internal.domains.coaching.general_conversations_interface.resolveConversationFocus, {
      generalConversationId,
    });
    if (resolvedFocus && !resolvedFocus.available) {
      throw new Error("The conversation focus is no longer available. Remove or replace it to continue.");
    }
    const conversationFocus = resolvedFocus as ResolvedConversationFocus | null;
    const readingLabSession = await ctx.runQuery(api.domains.reading.lab_interface.getForConversation, {
      generalConversationId,
    }) as Doc<"readingLabPieces"> | null;
    const capability = readingLabSession?.status === "ready"
      ? "reading_lab_discuss" as const
      : conversationFocus
        ? "conversation_focus" as const
        : "general_conversation" as const;
    const coachBrief = capability === "general_conversation"
      ? await ctx.runMutation(internal.domains.coaching.briefs_interface.getFresh, { learningProfileId: learningProfile._id })
      : null;
    const recentLearningFocuses = coachBrief?.recentLearningActions ?? [];
    const reservation = await ctx.runMutation(internal.domains.coach_access.interface.reserve, {
      learningProfileId: learningProfile._id,
      capability,
      accessKey: `chat:${generalConversationId}:${args.clientTurnId}`,
      coachSessionId: readingLabSession?.coachSessionId,
      generalConversationId: capability === "general_conversation" ? generalConversationId : undefined,
    });
    const profile = reservation.profile;
    const proficiencyLevel = profile.proficiencyLevel ?? 1;
    const coachStyle = profile.coachStyle ?? 1;
    const readingPromptTruncated = conversationFocus?.kind === "reading"
      ? conversationFocus.reading.paragraphs.reduce((total, paragraph) => total + paragraph.text.length + 2, 0) > CONVERSATION_FOCUS_LIMITS.maxReadingPromptChars
      : false;

    const event = createConvexWideEvent("chat_message_send")
      .setUser(String(profile._id), { proficiencyLevel, coachStyle })
      .set("chat.session_id", String(generalConversationId))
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
      const historyDocs = await ctx.runQuery(internal.domains.coaching.general_conversations_interface.listMessages, {
        generalConversationId,
      }) as Doc<"chatMessages">[];

      const history: CoachMessage[] = historyDocs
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
        sessionId: String(generalConversationId),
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
          learningLanguage: learningProfile.language,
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
            `Current learning focuses: ${recentLearningFocuses.map((item) => `${item.title} (${item.count})`).join("; ") || "none"}.`,
            coachBrief.cueKey && coachBrief.cueKey !== coachBrief.consumedCueKey
              ? `Relationship cue: ${coachBrief.relationshipStance}. Acknowledge the pattern once with curiosity and care. Do not guilt, punish, moralize, or fabricate disappointment.`
              : "Do not raise attendance proactively on this turn.",
          ].join("\n") : undefined,
        });
      });
      event.endTiming("ai_call").set("ai_response.length", aiResponse.content.length);

      const completedTurn = await ctx.runMutation(internal.domains.coaching.interface.appendTurn, {
        coachSessionId: args.coachSessionId,
        clientTurnId: args.clientTurnId,
        expectedTurnCount: args.expectedTurnCount,
        learnerContent: content,
        coachContent: aiResponse.content,
        coachExpression: aiResponse.expression,
        accessClaimId: reservation.claimId,
      }) as {
        userMessage: Doc<"chatMessages"> | null;
        assistantMessage: Doc<"chatMessages"> | null;
        turnCount: number;
      };

      if (!completedTurn.userMessage || !completedTurn.assistantMessage) {
        throw new Error("Failed to save chat turn");
      }

      await ctx.runMutation(internal.domains.coach_access.interface.consume, { claimId: reservation.claimId });
      if (coachBrief?.cueKey && coachBrief.cueKey !== coachBrief.consumedCueKey) {
        await ctx.runMutation(internal.domains.coaching.briefs_interface.consumeCue, {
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
      await ctx.runMutation(internal.domains.coach_access.interface.release, { claimId: reservation.claimId });
      event
        .endTiming("total")
        .failure(error instanceof Error ? error : "Unknown error");
      await scheduleWideEvent(ctx, event);
      throw error;
    }
  },
});

const openFocusedGeneral = action({
  args: { coachSessionId: v.id("coachSessions") },
  handler: async (ctx, args): Promise<null> => {
    const generalConversationId = await ctx.runQuery(internal.domains.coaching.interface.getGeneralConversationId, {
      coachSessionId: args.coachSessionId,
    });
    const focusResult = await ctx.runQuery(internal.domains.coaching.general_conversations_interface.resolveConversationFocus, { generalConversationId });
    if (!focusResult || !focusResult.available) throw new Error("The conversation focus is no longer available.");
    if (focusResult.openingStatus === "complete" || focusResult.openingStatus === "not_requested") return null;
    const focus = focusResult as ResolvedConversationFocus & { openingStatus: "pending" | "failed" };
    const openingClaimedAt: number | null = await ctx.runMutation(internal.domains.coaching.general_conversations_interface.claimFocusedOpening, {
      generalConversationId,
      expectedAttachedAt: focus.attachedAt,
    });
    if (!openingClaimedAt) return null;
    let reservation: CoachReservation;
    try {
      const learningProfile = await ctx.runQuery(internal.domains.coaching.general_conversations_interface.getLearningProfile, {
        generalConversationId,
      });
      reservation = await ctx.runMutation(internal.domains.coach_access.interface.reserve, {
        learningProfileId: learningProfile._id,
        capability: "conversation_focus",
        accessKey: `focus:${generalConversationId}:${focus.attachedAt}`,
      });
    } catch (error) {
      await ctx.runMutation(internal.domains.coaching.general_conversations_interface.setFocusedOpeningFailed, {
        generalConversationId,
        expectedAttachedAt: focus.attachedAt,
        expectedOpeningClaimedAt: openingClaimedAt,
      });
      throw error;
    }
    const profile = reservation.profile;
    const event = createConvexWideEvent("chat_focus_opening")
      .setUser(String(profile._id), { proficiencyLevel: profile.proficiencyLevel ?? 1, coachStyle: profile.coachStyle ?? 1 })
      .set("chat.session_id", String(generalConversationId))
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
        sessionId: String(generalConversationId),
        contentPolicy: "metadata_only",
        properties: { "focus.kind": focus.kind, "focus.source": focus.source },
      }, async () => await generateCoachReply({
        profile,
        learningLanguage: focus.language,
        userMessage: "Begin the focused conversation.",
        history: [],
        flow: { kind: "general" },
        conversationFocus: focus,
        openingInstruction: focusedOpeningInstruction(focus),
      }));
      await ctx.runMutation(internal.domains.coaching.general_conversations_interface.appendFocusedOpening, {
        generalConversationId,
        expectedAttachedAt: focus.attachedAt,
        expectedOpeningClaimedAt: openingClaimedAt,
        content: response.content,
        expression: response.expression,
        coachAccessClaimId: reservation.claimId,
      });
      await ctx.runMutation(internal.domains.coach_access.interface.consume, { claimId: reservation.claimId });
      event.endTiming("total").success();
      await scheduleWideEvent(ctx, event);
      return null;
    } catch (error) {
      await ctx.runMutation(internal.domains.coach_access.interface.release, { claimId: reservation.claimId });
      await ctx.runMutation(internal.domains.coaching.general_conversations_interface.setFocusedOpeningFailed, {
        generalConversationId,
        expectedAttachedAt: focus.attachedAt,
        expectedOpeningClaimedAt: openingClaimedAt,
      });
      event.endTiming("total").failure(error instanceof Error ? error : "Unknown error");
      await scheduleWideEvent(ctx, event);
      throw error;
    }
  },
});

export {
  sendTurn,
  openFocusedGeneral,
};
