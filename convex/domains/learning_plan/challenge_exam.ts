import { ConvexError, v } from "convex/values";
import type { Doc } from "../../_generated/dataModel";
import { internalQuery, mutation, type MutationCtx } from "../../_generated/server";
import { isLanguageCode, LANGUAGES } from "../../../src/domains/learning-profile/languages";
import { orderedChallengeSteps } from "../../../src/domains/challenges/lock-in";
import { requireCompletedLearningProfile } from "../learning_profile/interface";
import { createGeneralCoachSession } from "../coaching/sessions";
import { emitSuccess } from "../../platform/observability/wide_events";
import { challengeEnrollment, enrollmentChallenge, enrollmentStatus, recordStepMet } from "./lock_in";
import { reconcileLearningPlanStatus } from "./plan_status";
import { buildChallengeExamPrompt } from "./prompts/challenge-exam.prompt";

/**
 * The exam that ends a prep Challenge: a chat in which L2 examines the
 * learner and decides. See docs/product/lock-in-challenges.md.
 */

export const examVerdictValidator = v.object({
  decision: v.union(v.literal("continue"), v.literal("passed"), v.literal("not_yet")),
  feedback: v.string(),
});

/** Open today's exam chat, or the one already open for this part of the plan. */
export const startExam = mutation({
  args: { learningProfileId: v.id("learningProfiles"), activityId: v.id("masteryMissions") },
  returns: v.id("coachSessions"),
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const activity = await ctx.db.get(args.activityId);
    if (!activity || activity.learningProfileId !== learningProfile._id || activity.launch.kind !== "challenge_exam") {
      throw new ConvexError("Exam not found");
    }
    if (activity.status === "completed" || activity.status === "replaced") {
      throw new ConvexError("This exam is finished. If you want another try, use Keep going on the Plan tab.");
    }
    const launch = activity.launch;
    const enrollment = await challengeEnrollment(ctx, learningProfile._id, launch.challengeKey);
    if (!enrollment || enrollmentStatus(enrollment) !== "active" || activity.createdAt < enrollment.startedAt) {
      throw new ConvexError("This Challenge isn't running any more");
    }
    const challenge = await enrollmentChallenge(ctx, enrollment);
    const step = challenge?.steps.find((entry) => entry.stepKey === launch.stepKey);
    if (!challenge || step?.kind !== "exam") throw new ConvexError("Exam not found");

    const recent = await ctx.db.query("chatSessions")
      .withIndex("by_learningProfileId_and_updatedAt", (q) => q.eq("learningProfileId", learningProfile._id))
      .order("desc")
      .take(20);
    const open = recent.find((session) =>
      session.challengeExam?.planActivityId === activity._id && session.challengeExam.status === "open" && session.coachSessionId);
    if (open?.coachSessionId) return open.coachSessionId;

    const now = Date.now();
    const { coachSessionId, generalConversationId } = await createGeneralCoachSession(ctx, learningProfile._id);
    await ctx.db.patch(generalConversationId, {
      challengeExam: {
        enrollmentId: enrollment._id,
        challengeKey: challenge.challengeKey,
        edition: challenge.edition,
        stepKey: step.stepKey,
        planActivityId: activity._id,
        status: "open",
        startedAt: now,
      },
    });
    // An authored opening, so the learner isn't waiting on a model to start.
    await ctx.db.insert("chatMessages", {
      sessionId: generalConversationId,
      role: "assistant",
      content: step.exam.opening,
      sequence: 0,
      expression: "happy",
      createdAt: now,
    });
    await ctx.db.patch(coachSessionId, { historyVisible: true });
    if (activity.status === "pending" || activity.status === "blocked") {
      await ctx.db.patch(activity._id, { status: "in_progress", startedAt: now, updatedAt: now });
    }
    await emitSuccess(ctx, "challenge_exam_started", String(userId), {
      "learning_profile.id": String(learningProfile._id),
      "challenge.key": challenge.challengeKey,
    });
    return coachSessionId;
  },
});

/** The exam brief for this chat's prompt, or null when the chat isn't an exam. */
export const forPrompt = internalQuery({
  args: { generalConversationId: v.id("chatSessions") },
  returns: v.union(v.object({ prompt: v.string(), open: v.boolean() }), v.null()),
  handler: async (ctx, args) => {
    const conversation = await ctx.db.get(args.generalConversationId);
    const exam = conversation?.challengeExam;
    if (!conversation || !exam) return null;
    const enrollment = await ctx.db.get(exam.enrollmentId);
    const challenge = enrollment && await enrollmentChallenge(ctx, enrollment);
    const step = challenge?.steps.find((entry) => entry.stepKey === exam.stepKey);
    if (!challenge || step?.kind !== "exam") return null;
    const prep = orderedChallengeSteps(challenge).filter((entry) => entry.stepKey !== step.stepKey);
    return {
      open: exam.status === "open",
      prompt: buildChallengeExamPrompt({
        challengeTitle: challenge.title,
        outcome: challenge.outcome,
        checks: step.exam.checks,
        prepared: prep.map((entry) => `${entry.title}: ${entry.summary}`),
        phrases: prep.flatMap((entry) => entry.phrases.map((phrase) => phrase.term)),
        languageName: isLanguageCode(challenge.language) ? LANGUAGES[challenge.language].label : challenge.language,
        learnerTurns: conversation.turnCount,
        status: exam.status,
        feedback: exam.feedback,
      }),
    };
  },
});

/**
 * L2 decided. The exam's part of today's plan is done either way; a pass
 * meets the exam step, which completes the Challenge.
 */
export async function recordExamVerdict(
  ctx: MutationCtx,
  conversation: Doc<"chatSessions">,
  verdict: { decision: "continue" | "passed" | "not_yet"; feedback: string },
) {
  const exam = conversation.challengeExam;
  if (!exam || exam.status !== "open" || verdict.decision === "continue") return;
  const now = Date.now();
  await ctx.db.patch(conversation._id, {
    challengeExam: { ...exam, status: verdict.decision, feedback: verdict.feedback.trim().slice(0, 600) || undefined, decidedAt: now },
  });
  const activity = await ctx.db.get(exam.planActivityId);
  if (activity && activity.status !== "completed" && activity.status !== "replaced") {
    await ctx.db.patch(activity._id, { status: "completed", completedAt: now, updatedAt: now });
    await reconcileLearningPlanStatus(ctx, activity.planId, now);
  }
  const enrollment = await ctx.db.get(exam.enrollmentId);
  // A pass from an earlier attempt's exam doesn't count toward a restarted one.
  if (verdict.decision !== "passed" || !enrollment || enrollment.startedAt > exam.startedAt) return;
  const challenge = await enrollmentChallenge(ctx, enrollment);
  const step = challenge?.steps.find((entry) => entry.stepKey === exam.stepKey);
  if (!challenge || !step) return;
  await recordStepMet(ctx, {
    enrollment, challenge, step, criterionKey: "exam_passed", sourceAttemptKey: `exam:${conversation._id}`, now,
  });
}
