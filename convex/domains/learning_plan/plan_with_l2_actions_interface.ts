"use node";

import { randomUUID } from "node:crypto";
import { ConvexError, v } from "convex/values";
import { api, internal } from "../../_generated/api";
import { action } from "../../_generated/server";
import { boundedText, requireAiAccess } from "../../platform/ai/access";
import { structuredOutput } from "../../platform/ai/service";
import { planningReplyValidator } from "./planning_validators";
import {
  captureSelectedPlanningGoals,
  planningReplySchema,
  preserveCapturedPlanningGoals,
  reconcilePlannedGoalIdentities,
  validatePlanningReply,
  type PlanningReply,
} from "../../../src/domains/learning-plan/planning-draft";
import { withL2AiTrace } from "../../platform/observability/ai_telemetry";
import {
  createConvexWideEvent,
  scheduleWideEvent,
} from "../../platform/observability/wide_events";
import {
  logCoachPromptStack,
  type CoachPromptMessage,
} from "../../../src/domains/coaching/prompts/stack";
import { BASE_COACH_SYSTEM_PROMPT } from "../../../src/domains/coaching/prompts/base.prompt";
import { languageArchetypePrompt } from "../../../src/domains/coaching/prompts/language-archetype.prompt";
import { buildCoachProfileBlock } from "../../../src/domains/coaching/prompts/profile-block.prompt";
import {
  buildPlanWithL2Prompt,
  buildPlanWithL2SavedContext,
  PLAN_WITH_L2_DAILY_TURN_LIMIT,
} from "./prompts/plan-with-l2.prompt";

const MAX_PLAN_MESSAGE_CHARACTERS = 4_000;

const sendDraftTurn = action({
  args: {
    learningProfileId: v.id("learningProfiles"),
    content: v.string(),
    expectedRevision: v.number(),
    reportedGoalId: v.optional(v.string()),
    reportedCommitmentId: v.optional(v.string()),
    selectedAmbitions: v.optional(v.array(v.string())),
    requestId: v.string(),
  },
  returns: planningReplyValidator,
  handler: async (ctx, args): Promise<PlanningReply> => {
    const event = createConvexWideEvent("plan_with_l2_interaction")
      .set("event.source", "server")
      .set("request.id", args.requestId.slice(0, 128))
      .set("learning_profile.id", String(args.learningProfileId))
      .set("plan.expected_revision", args.expectedRevision)
      .set("plan.persisted", false)
      .startTiming("total");

    const token = randomUUID();
    let claimed = false;
    let phase = "validation";
    try {
      const content = boundedText(
        args.content,
        "Message",
        MAX_PLAN_MESSAGE_CHARACTERS,
      );
      const requestId = boundedText(args.requestId, "Request ID", 128);
      if ((args.selectedAmbitions?.length ?? 0) > 30) {
        throw new ConvexError("Choose no more than 30 starting points");
      }
      const selectedAmbitions = (args.selectedAmbitions ?? []).map((item) =>
        boundedText(item, "Selected ambition", 160),
      );
      phase = "claim";
      const repeated = await ctx.runMutation(
        internal.domains.learning_plan.planning_interface.claimTurn,
        {
          learningProfileId: args.learningProfileId,
          expectedRevision: args.expectedRevision,
          requestId,
          token,
          reportedGoalId: args.reportedGoalId,
          reportedCommitmentId: args.reportedCommitmentId,
        },
      );
      if (repeated) {
        event.set("plan.deduplicated", true).set("plan.persisted", true).success();
        return repeated;
      }
      claimed = true;
      const snapshot = await ctx.runQuery(
        api.domains.learning_plan.planning_interface.get,
        {
          learningProfileId: args.learningProfileId,
          includeConversation: true,
        },
      );
      if ((snapshot.agreement?.revision ?? 0) !== args.expectedRevision) {
        throw new ConvexError("PLANNING_REVISION_CONFLICT");
      }
      const history: CoachPromptMessage[] = snapshot.turns.flatMap((turn) => [
        { role: "user" as const, content: turn.content },
        { role: "assistant" as const, content: turn.reply.content },
      ]);
      const learnerTurnCount = snapshot.turns.length + 1;
      phase = "access";
      const profile = await requireAiAccess(
        ctx,
        "plan_with_l2_turn",
        PLAN_WITH_L2_DAILY_TURN_LIMIT,
        args.learningProfileId,
      );
      event
        .setUser(String(profile._id), {
          proficiencyLevel: profile.proficiencyLevel,
          learningLanguage: profile.learningLanguage,
          coachStyle: profile.coachStyle,
        })
        .set("message.length", content.length)
        .set(
          "conversation.history_characters",
          history.reduce((sum, message) => sum + message.content.length, 0),
        )
        .startTiming("ai_call");

      const expression = languageArchetypePrompt(
        profile.learningLanguage,
        profile.languageArchetype,
      );
      const reportedGoal = args.reportedGoalId
        ? snapshot.agreement?.agreed?.goals.find(
            (goal) => goal.id === args.reportedGoalId,
          )
        : undefined;
      const reportedCommitment = args.reportedCommitmentId
        ? snapshot.agreement?.agreed?.commitments?.find(
            (commitment) => commitment.id === args.reportedCommitmentId,
          )
        : undefined;
      const previousTurn = snapshot.turns.at(-1);
      const followUpGoal =
        !args.reportedGoalId && previousTurn?.reportedGoalId
          ? snapshot.agreement?.agreed?.goals.find(
              (goal) => goal.id === previousTurn.reportedGoalId,
            )
          : undefined;
      const followUpCommitment =
        !args.reportedCommitmentId && previousTurn?.reportedCommitmentId
          ? snapshot.agreement?.agreed?.commitments?.find(
              (commitment) =>
                commitment.id === previousTurn.reportedCommitmentId,
            )
          : undefined;
      const messages: CoachPromptMessage[] = [
        { role: "system", content: BASE_COACH_SYSTEM_PROMPT },
        ...(expression
          ? [{ role: "system" as const, content: expression }]
          : []),
        {
          role: "system",
          content: buildCoachProfileBlock(profile, profile.learningLanguage),
        },
        {
          role: "system",
          content: buildPlanWithL2Prompt({
            profile,
            currentDate: new Date().toISOString().slice(0, 10),
          }),
        },
        {
          role: "system",
          content: buildPlanWithL2SavedContext({
            freshPlanningConversation: Boolean(snapshot.agreement?.conversationId),
            captured: snapshot.agreement?.reply.understanding ?? null,
            agreed: snapshot.agreement?.agreed ?? null,
            proposal: snapshot.agreement?.proposal ?? null,
            recentAttempts: snapshot.attempts,
            reportedGoalId: args.reportedGoalId ?? null,
            reportedCommitmentId: args.reportedCommitmentId ?? null,
            selectedAmbitions,
            activeCheckIn: reportedGoal
              ? {
                  goal: reportedGoal,
                  commitment: reportedCommitment ?? null,
                  learnerReport: content,
                }
              : null,
            checkInFollowUp: followUpGoal
              ? {
                  goal: followUpGoal,
                  commitment: followUpCommitment ?? null,
                  originalReport: previousTurn?.content ?? null,
                  learnerAnswer: content,
                }
              : null,
          }),
        },
        ...history,
        { role: "user", content },
      ];
      logCoachPromptStack("plan_with_l2", messages);

      phase = "provider";
      let response: PlanningReply = await withL2AiTrace(
        {
          actorId: String(profile._id),
          feature: "plan_with_l2",
          correlationId: requestId,
          contentPolicy: "full",
          properties: {
            "plan.persisted": true,
            "conversation.learner_turn": learnerTurnCount,
            "learner.proficiency": profile.proficiencyLevel,
          },
        },
        async (trace) => {
          event.set("ai.trace_id", trace.traceId);
          return structuredOutput(planningReplySchema, messages, {
            name: "plan_with_l2_turn",
            model: "learningPlan",
            temperature: 0.65,
            maxTokens: 9_000,
            accessPlanKey: profile.accessPlanKey,
          });
        },
      );

      event.endTiming("ai_call");
      phase = "validation";
      response = captureSelectedPlanningGoals(response, selectedAmbitions);
      const capturedGoals = snapshot.agreement?.reply.understanding.goals ?? [];
      event.set("plan.identities_reconciled", capturedGoals.some((goal) =>
        !response.understanding.goals.some((item) => item.id === goal.id && item.title === goal.title)));
      response = response.plan
        ? reconcilePlannedGoalIdentities(response, capturedGoals)
        : preserveCapturedPlanningGoals(response, capturedGoals);

      validatePlanningReply(
        response,
        capturedGoals.map((goal) => goal.id),
      );
      phase = "persist";
      const savedResponse = await ctx.runMutation(
        internal.domains.learning_plan.planning_interface.finishTurn,
        {
          learningProfileId: args.learningProfileId,
          expectedRevision: args.expectedRevision,
          requestId,
          token,
          content,
          selectedAmbitions,
          reply: response,
          reportedGoalId: args.reportedGoalId,
          reportedCommitmentId: args.reportedCommitmentId,
        },
      );
      claimed = false;
      event
        .set("plan.persisted", true)
        .endTiming("ai_call")
        .endTiming("total")
        .set("response.length", JSON.stringify(response).length)
        .set("plan.draft_returned", response.plan !== null)
        .set("response.suggestion_count", response.suggestions.length)
        .success();
      return savedResponse;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const category = ["PLANNING_REVISION_CONFLICT", "PLANNING_TURN_IN_PROGRESS",
        "PLANNING_CLAIM_EXPIRED", "PLANNING_UNKNOWN_GOAL", "PLANNING_UNKNOWN_COMMITMENT", "AI_DAILY_LIMIT_REACHED"]
        .find((code) => message.includes(code)) ?? phase;
      event.set("plan.failure_phase", phase).set("plan.failure_category", category);
      event
        .endTiming("ai_call")
        .endTiming("total")
        .failure(
          error instanceof Error ? error : "Plan with L2 failed",
          "plan-with-l2-turn-failed",
        );
      throw error;
    } finally {
      if (claimed) {
        try {
          await ctx.runMutation(internal.domains.learning_plan.planning_interface.releaseTurn, {
            learningProfileId: args.learningProfileId, token,
          });
        } catch {
          // Keep the original failure; the bounded claim still expires.
          event.set("plan.claim_release_failed", true);
        }
      }
      event.endTiming("total");
      await scheduleWideEvent(ctx, event);
    }
  },
});

export { sendDraftTurn };
