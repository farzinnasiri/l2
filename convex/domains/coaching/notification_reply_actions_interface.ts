"use node";

import { v } from "convex/values";
import { internal } from "../../_generated/api";
import { internalAction } from "../../_generated/server";
import { createConvexWideEvent, scheduleWideEvent } from "../../platform/observability/wide_events";
import { withL2AiTrace } from "../../platform/observability/ai_telemetry";
import type { CoachMessage } from "./model";
import { NOTIFICATION_REPLY_BRIEF } from "./prompts/notification-reply.prompt";
import { generateCoachReply } from "./reply";
import { turnRunId } from "./runs";

const actor = "learner_with_reply_key" as const;

export const answer = internalAction({
  args: {
    learningProfileId: v.id("learningProfiles"),
    coachSessionId: v.id("coachSessions"),
    clientTurnId: v.string(),
    content: v.string(),
  },
  returns: v.boolean(),
  handler: async (ctx, args): Promise<boolean> => {
    const thread = await ctx.runQuery(internal.domains.coaching.notification_replies_interface.context, {
      learningProfileId: args.learningProfileId,
      coachSessionId: args.coachSessionId,
    });
    if (!thread) return false;
    const event = createConvexWideEvent("chat_message_send")
      .set("chat.session_id", String(thread.generalConversationId))
      .set("chat.expected_turn", thread.turnCount)
      .set("chat.origin", "notification_reply")
      .set("message.length", args.content.length)
      .startTiming("total");
    const reservation = await ctx.runMutation(internal.domains.coach_access.interface.reserve, {
      learningProfileId: args.learningProfileId,
      capability: "general_conversation",
      accessKey: `chat:${thread.generalConversationId}:${args.clientTurnId}`,
      generalConversationId: thread.generalConversationId,
      generalConversationOrigin: "chat",
      actor,
    });
    const runId = turnRunId(thread.generalConversationId, args.clientTurnId);
    await ctx.runMutation(internal.domains.coaching.runs_interface.start, {
      learningProfileId: args.learningProfileId,
      runId,
      trigger: { kind: "learner_message", generalConversationId: thread.generalConversationId, clientTurnId: args.clientTurnId },
      activity: "replying",
    });
    const profile = reservation.profile;
    event.setUser(String(profile._id), { proficiencyLevel: profile.proficiencyLevel ?? 1, coachStyle: profile.coachStyle ?? 1 });
    let traceId: string | undefined;
    try {
      const [learnerPortrait, dailyMood, timeZone] = await Promise.all([
        ctx.runQuery(internal.domains.coaching.portrait.interface.getForPrompt, { learningProfileId: args.learningProfileId }),
        ctx.runQuery(internal.domains.learner_state.mood_interface.getCurrentForPrompt, { learningProfileId: args.learningProfileId }),
        ctx.runQuery(internal.domains.learning_profile.clock_interface.getTimeZone, { learningProfileId: args.learningProfileId }),
      ]);
      const history: CoachMessage[] = thread.history.map((message) => ({ ...message, createdAt: new Date(message.createdAt) }));
      const reply = await withL2AiTrace(ctx, {
        actorId: String(profile._id),
        feature: "notification_reply",
        sessionId: String(thread.generalConversationId),
        correlationId: args.clientTurnId,
        contentPolicy: "metadata_only",
        properties: { "chat.origin": "notification_reply" },
      }, async (trace) => {
        traceId = trace.traceId;
        return await generateCoachReply({
          profile,
          learningLanguage: profile.learningLanguage,
          userMessage: args.content,
          history,
          flow: { kind: "general" },
          coachBrief: NOTIFICATION_REPLY_BRIEF,
          learnerPortrait: learnerPortrait ?? undefined,
          dailyMood: dailyMood?.mood,
          timeZone,
        });
      });
      const bubbles = (reply.bubbles?.length ?? 0) > 1 ? reply.bubbles! : null;
      const saved = await ctx.runMutation(internal.domains.coaching.notification_replies_interface.save, {
        learningProfileId: args.learningProfileId,
        coachSessionId: args.coachSessionId,
        clientTurnId: args.clientTurnId,
        expectedTurnCount: thread.turnCount,
        learnerContent: args.content,
        coachContent: bubbles ? bubbles[0]! : reply.content,
        coachExtraBubbles: bubbles ? bubbles.slice(1) : undefined,
        coachExpression: reply.expression,
        learnerReaction: reply.reaction,
        accessClaimId: reservation.claimId,
      });
      if (!saved) throw new Error("The conversation is no longer available");
      await ctx.runMutation(internal.domains.coach_access.interface.consume, { claimId: reservation.claimId, actor });
      await ctx.runMutation(internal.domains.coaching.runs_interface.finish, {
        runId, status: "done", feature: "notification_reply", traceId,
        decision: { move: reply.move?.kind ?? "reply", reaction: reply.reaction, bubbles: bubbles?.length ?? 1 },
      });
      await scheduleWideEvent(ctx, event.set("ai.trace_id", traceId ?? "none").endTiming("total").success());
      return true;
    } catch (error) {
      await ctx.runMutation(internal.domains.coach_access.interface.release, { claimId: reservation.claimId, actor });
      await ctx.runMutation(internal.domains.coaching.runs_interface.finish, { runId, status: "failed", feature: "notification_reply", traceId });
      await scheduleWideEvent(ctx, event.endTiming("total").failure(error instanceof Error ? error : "Unknown error"));
      throw error;
    }
  },
});
