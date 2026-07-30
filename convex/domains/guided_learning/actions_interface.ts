"use node";

import { v } from "convex/values";
import { action } from "../../_generated/server";
import { internal } from "../../_generated/api";
import {
  guidedLearningDifficultyValidator,
  guidedLearningCompletedTurnValidator,
  guidedLearningSessionValidator,
  learningTargetValidator,
} from "../../schemaValidators";
import {
  boundedText,
  MAX_CHAT_MESSAGE_CHARACTERS,
} from "../../platform/ai/access";
import { createConvexWideEvent, scheduleWideEvent } from "../../platform/observability/wide_events";
import { generateGuidedLearningTurn } from "../../platform/ai/guided_learning";
import type { GuidedLearningRequest } from "../../../src/domains/guided-learning/model";
import type { Doc, Id } from "../../_generated/dataModel";
import { withL2AiTrace } from "../../platform/observability/ai_telemetry";
import { LANGUAGES } from "../../../src/domains/learning-profile/languages";

type GuidedLearningCompletedTurn = {
  session: Doc<"guidedLearningSessions"> | null;
  userMessage: Doc<"guidedLearningMessages"> | null;
  assistantMessage: Doc<"guidedLearningMessages"> | null;
};

const start = action({
  args: {
    coachSessionId: v.id("coachSessions"),
    target: learningTargetValidator,
    difficulty: guidedLearningDifficultyValidator,
    learningActivityId: v.optional(v.id("masteryMissions")),
    clientRequestId: v.string(),
  },
  returns: v.union(guidedLearningSessionValidator, v.null()),
  handler: async (ctx, args): Promise<Doc<"guidedLearningSessions"> | null> => {
    const launchContext = await ctx.runQuery(internal.domains.coaching.interface.getLaunchContext, {
      coachSessionId: args.coachSessionId,
    });
    const generalConversationId = launchContext.generalConversationId;
    const learningProfile = await ctx.runQuery(internal.domains.coaching.general_conversations_interface.getLearningProfile, {
      generalConversationId,
    });
    const reservation = await ctx.runMutation(internal.domains.coach_access.interface.reserve, {
      learningProfileId: learningProfile._id,
      capability: "guided_learning_start",
      accessKey: `guided:start:${generalConversationId}:${args.clientRequestId}`,
    });
    const profile = reservation.profile;
    const event = createConvexWideEvent("guided_learning_start")
      .setUser(String(profile._id), { proficiencyLevel: profile.proficiencyLevel })
      .set("target.id", args.target.id)
      .set("target.strategy", args.target.strategy)
      .set("difficulty", args.difficulty)
      .startTiming("total");
    let pending: Doc<"guidedLearningSessions"> | null = null;
    try {
      const request: GuidedLearningRequest = {
        target: {
          ...args.target,
          label: boundedText(args.target.label, "Learning target", 120),
          outcome: boundedText(args.target.outcome, "Learning outcome", 500),
        },
        difficulty: args.difficulty,
        language: LANGUAGES[learningProfile.language].label,
      };
      const pendingResult = await ctx.runMutation(internal.domains.guided_learning.interface.create, {
        coachSessionId: args.coachSessionId,
        clientRequestId: args.clientRequestId,
        request,
        learningActivityId: args.learningActivityId,
        appointmentOccurrenceId: reservation.appointmentId,
        accessLeaseExpiresAt: reservation.leaseExpiresAt,
        retryIncomplete: reservation.acquired,
      });
      pending = pendingResult.session as Doc<"guidedLearningSessions"> | null;
      if (!pending) throw new Error("Could not create the learning session.");
      if (!pendingResult.created) {
        if (pending.status === "active" || pending.status === "completed") {
          await ctx.runMutation(internal.domains.coach_access.interface.settleByAccessKey, {
            accessKey: `guided:start:${generalConversationId}:${args.clientRequestId}`,
          });
        }
        return pending;
      }
      const activePending = pending;
      const opening = await withL2AiTrace({
        actorId: String(profile._id),
        feature: "guided_learning",
        sessionId: String(activePending._id),
        correlationId: "opening",
      }, async (trace) => {
        event.set("ai.trace_id", trace.traceId);
        return await generateGuidedLearningTurn({
          profile,
          request,
          phase: activePending.phase,
          support: activePending.support,
          challengeLevel: activePending.challengeLevel,
          turnCount: 0,
          independentSuccesses: 0,
          history: [],
          userMessage: "Begin this learning session with the smallest useful diagnostic.",
          opening: true,
        });
      });
      const active = await ctx.runMutation(internal.domains.guided_learning.interface.activate, {
        sessionId: activePending._id,
        message: opening.message,
        phase: opening.phase,
        support: opening.support,
        challengeLevel: opening.challengeLevel,
        nextGoal: opening.nextGoal,
        coachAccessClaimId: reservation.claimId,
      }) as Doc<"guidedLearningSessions"> | null;
      event.endTiming("total").set("session.id", String(activePending._id)).success();
      await scheduleWideEvent(ctx, event);
      await ctx.runMutation(internal.domains.coach_access.interface.consume, { claimId: reservation.claimId });
      return active;
    } catch (error) {
      if (pending) {
        await ctx.runMutation(internal.domains.guided_learning.interface.fail, {
          sessionId: pending._id,
          error: error instanceof Error ? error.message : "Learning session failed to start.",
        });
      }
      event.endTiming("total").failure(error instanceof Error ? error : "Unknown error");
      await scheduleWideEvent(ctx, event);
      await ctx.runMutation(internal.domains.coach_access.interface.release, { claimId: reservation.claimId });
      throw error;
    }
  },
});

const sendTurn = action({
  args: {
    sessionId: v.id("guidedLearningSessions"),
    clientTurnId: v.string(),
    expectedTurnCount: v.number(),
    content: v.string(),
  },
  returns: guidedLearningCompletedTurnValidator,
  handler: async (ctx, args): Promise<GuidedLearningCompletedTurn> => {
    const persisted = await ctx.runQuery(internal.domains.guided_learning.interface.getTurnByClientId, {
      sessionId: args.sessionId,
      clientTurnId: args.clientTurnId,
    });
    if (persisted?.assistantMessage) {
      await ctx.runMutation(internal.domains.coach_access.interface.settleByAccessKey, { accessKey: `guided:turn:${args.sessionId}:${args.clientTurnId}` });
      return persisted;
    }

    const content = boundedText(
      args.content,
      "Response",
      MAX_CHAT_MESSAGE_CHARACTERS,
    );
    const runtime = await ctx.runQuery(internal.domains.guided_learning.interface.getRuntime, {
      sessionId: args.sessionId,
    }) as {
      session: Doc<"guidedLearningSessions">;
      messages: Doc<"guidedLearningMessages">[];
    };
    if (runtime.session.status !== "active") throw new Error("This learning session is no longer active.");
    const reservation = await ctx.runMutation(internal.domains.coach_access.interface.reserve, {
      learningProfileId: runtime.session.learningProfileId,
      capability: "guided_learning_turn",
      accessKey: `guided:turn:${args.sessionId}:${args.clientTurnId}`,
      coachSessionId: runtime.session.coachSessionId,
    });
    const profile = reservation.profile;

    const event = createConvexWideEvent("guided_learning_turn")
      .setUser(String(profile._id), { proficiencyLevel: profile.proficiencyLevel })
      .set("session.id", String(args.sessionId))
      .set("target.id", runtime.session.request.target.id)
      .set("turn.expected", args.expectedTurnCount)
      .startTiming("total");

    try {
      const turn = await withL2AiTrace({
        actorId: String(profile._id),
        feature: "guided_learning",
        sessionId: String(args.sessionId),
        correlationId: args.clientTurnId,
      }, async (trace) => {
        event.set("ai.trace_id", trace.traceId);
        return await generateGuidedLearningTurn({
          profile,
          request: runtime.session.request,
          phase: runtime.session.phase,
          support: runtime.session.support,
          challengeLevel: runtime.session.challengeLevel,
          turnCount: runtime.session.turnCount,
          independentSuccesses: runtime.session.independentSuccesses,
          history: runtime.messages.map((message) => ({ role: message.role, content: message.content })),
          userMessage: content,
        });
      });
      const completed = await ctx.runMutation(internal.domains.guided_learning.interface.appendTurn, {
        sessionId: args.sessionId as Id<"guidedLearningSessions">,
        clientTurnId: args.clientTurnId,
        expectedTurnCount: args.expectedTurnCount,
        userContent: content,
        assistantContent: turn.message,
        phase: turn.phase,
        support: turn.support,
        challengeLevel: turn.challengeLevel,
        evidence: turn.evidence.result,
        evidenceObservation: turn.evidence.observation,
        evidenceContextKey: turn.evidence.contextKey,
        evidenceContextFamily: turn.evidence.contextFamily,
        nextGoal: turn.nextGoal,
        modelCompleted: turn.completed,
        coachAccessClaimId: reservation.claimId,
      });
      event
        .endTiming("total")
        .set("evidence", turn.evidence.result)
        .set("phase", turn.phase)
        .success();
      await scheduleWideEvent(ctx, event);
      await ctx.runMutation(internal.domains.coach_access.interface.consume, { claimId: reservation.claimId });
      return completed;
    } catch (error) {
      event.endTiming("total").failure(error instanceof Error ? error : "Unknown error");
      await scheduleWideEvent(ctx, event);
      await ctx.runMutation(internal.domains.coach_access.interface.release, { claimId: reservation.claimId });
      throw error;
    }
  },
});

export {
  start,
  sendTurn,
};
