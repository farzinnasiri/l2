import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "../../_generated/dataModel";
import { internalMutation, internalQuery, mutation, query, type MutationCtx } from "../../_generated/server";
import { maybeUserId } from "../identity/interface";
import {
  guidedLearningEvidenceValidator,
  guidedLearningRequirementAssessmentValidator,
  guidedLearningTaskValidator,
  guidedLearningAssistanceValidator,
  guidedLearningAudioEvidenceValidator,
  guidedLearningCompletedTurnValidator,
  guidedLearningMessageValidator,
  guidedLearningLessonNotesValidator,
  guidedLearningMemoryUpdateValidator,
  guidedLearningMemoryValidator,
  guidedLearningPhaseValidator,
  guidedLearningRequestValidator,
  guidedLearningReviewCoreValidator,
  guidedLearningSessionValidator,
  guidedLearningSupportValidator,
  learningContextFamilyValidator,
} from "../../schemaValidators";
import {
  GUIDED_LEARNING_HARD_TURN_LIMIT,
  GUIDED_LEARNING_SOFT_TURN_TARGET,
  clampChallengeLevel,
  initialChallengeLevel,
  advanceIndependentEvidence,
  normalizePhase,
  shouldCompleteGuidedLearning,
  supportForEvidence,
  guidedLearningTurnBudget,
} from "../../../src/domains/guided-learning/policy";
import { markCoachResultPersisted } from "../coach_access/claims";
import { recordLearnerOutcome } from "../learner_state/outcomes";
import { completeLearningActivity } from "../learning_plan/evidence";
import { requireOwnedGuidedLearningSession } from "./sessions";
import { requireOwnedCoachSession } from "../coaching/sessions";
import { applyGuidedLearningReview, guidedLearningTargetKey } from "./memory";
import { emitSuccess } from "../../platform/observability/wide_events";

const sessionResult = v.union(guidedLearningSessionValidator, v.null());
const messagesResult = v.array(guidedLearningMessageValidator);

async function completeReviewedGuidedLearning(
  ctx: MutationCtx,
  input: {
    session: Doc<"guidedLearningSessions">;
    userId: Id<"users">;
    review: Doc<"guidedLearningSessions">["review"];
    now: number;
  },
) {
  if (
    input.session.endedEarly
    || (input.session.request.mode && !input.review?.passed)
  ) return;
  const linkedActivity = input.session.masteryMissionId
    ? await ctx.db.get(input.session.masteryMissionId)
    : null;
  const semanticFamily = input.session.request.mode === "lesson"
    ? "input" as const
    : input.session.request.mode === "practice"
      ? "production" as const
      : "repair" as const;
  const family = linkedActivity
    && linkedActivity.learningProfileId === input.session.learningProfileId
    && linkedActivity.launch.kind === "guided_learning"
      ? linkedActivity.family
      : semanticFamily;
  await completeLearningActivity(ctx, {
    userId: input.userId,
    learningProfileId: input.session.learningProfileId,
    activityId: input.session.masteryMissionId,
    family,
    launchKind: "guided_learning",
    sourceKind: "guided_learning_session",
    sourceId: String(input.session._id),
    credits: input.session.request.mode === "lesson" ? 3 : 4,
    occurredAt: input.now,
  });
}

const getSetupContext = query({
  args: { coachSessionId: v.id("coachSessions") },
  returns: v.object({
    languageCode: v.union(v.literal("it"), v.literal("es"), v.literal("fr"), v.literal("de")),
    proficiencyLevel: v.number(),
    progress: v.array(v.object({
      topicId: v.string(),
      topicVersion: v.string(),
      lessonCompletedAt: v.optional(v.number()),
      passedPracticeSlotIds: v.array(v.string()),
    })),
  }),
  handler: async (ctx, args) => {
    const { learningProfile } = await requireOwnedCoachSession(ctx, args.coachSessionId);
    const progress = await ctx.db
      .query("guidedLearningChapterProgress")
      .withIndex("by_learningProfileId_and_topicId", (q) => q.eq("learningProfileId", learningProfile._id))
      .take(240);
    return {
      languageCode: learningProfile.language,
      proficiencyLevel: learningProfile.proficiency ?? 1,
      progress: progress.map((item) => ({
        topicId: item.topicId,
        topicVersion: item.topicVersion,
        lessonCompletedAt: item.lessonCompletedAt,
        passedPracticeSlotIds: item.passedPracticeSlotIds,
      })),
    };
  },
});

const getStartState = internalQuery({
  args: { coachSessionId: v.id("coachSessions"), topicId: v.string() },
  returns: v.object({
    languageCode: v.union(v.literal("it"), v.literal("es"), v.literal("fr"), v.literal("de")),
    proficiencyLevel: v.number(),
    progress: v.union(v.null(), v.object({
      _id: v.id("guidedLearningChapterProgress"),
      _creationTime: v.number(),
      learningProfileId: v.id("learningProfiles"),
      topicId: v.string(),
      topicVersion: v.string(),
      lessonCompletedAt: v.optional(v.number()),
      lessonSessionId: v.optional(v.id("guidedLearningSessions")),
      passedPracticeSlotIds: v.array(v.string()),
      attemptCounts: v.optional(v.array(v.object({
        sessionKey: v.string(),
        count: v.number(),
      }))),
      latestLessonPassed: v.optional(v.boolean()),
      lastLessonReviewedAt: v.optional(v.number()),
      latestPracticePassed: v.optional(v.boolean()),
      latestPracticeScore: v.optional(v.union(v.number(), v.null())),
      latestPracticeSlotId: v.optional(v.union(v.string(), v.null())),
      lastPracticedAt: v.optional(v.number()),
      lastPassedAt: v.optional(v.number()),
      repairRequirementIds: v.optional(v.array(v.string())),
      updatedAt: v.number(),
    })),
  }),
  handler: async (ctx, args) => {
    const { learningProfile } = await requireOwnedCoachSession(ctx, args.coachSessionId);
    const progress = await ctx.db.query("guidedLearningChapterProgress")
      .withIndex("by_learningProfileId_and_topicId", (q) => q.eq("learningProfileId", learningProfile._id).eq("topicId", args.topicId))
      .unique();
    return { languageCode: learningProfile.language, proficiencyLevel: learningProfile.proficiency ?? 1, progress };
  },
});

const get = query({
  args: { sessionId: v.id("guidedLearningSessions") },
  returns: sessionResult,
  handler: async (ctx, args) => {
    const userId = await maybeUserId(ctx);
    if (!userId) return null;
    const session = await ctx.db.get(args.sessionId);
    if (!session) return null;
    const profile = await ctx.db.get(session.learningProfileId);
    return profile?.userId === userId ? session : null;
  },
});

const getForCoachSession = query({
  args: { coachSessionId: v.id("coachSessions") },
  returns: sessionResult,
  handler: async (ctx, args) => {
    const userId = await maybeUserId(ctx);
    if (!userId) return null;
    const coachSession = await ctx.db.get(args.coachSessionId);
    if (!coachSession) return null;
    const profile = await ctx.db.get(coachSession.learningProfileId);
    if (!profile || profile.userId !== userId) return null;
    return await ctx.db
      .query("guidedLearningSessions")
      .withIndex("by_coachSessionId", (q) => q.eq("coachSessionId", args.coachSessionId))
      .unique();
  },
});

const getLessonNotes = query({
  args: { sessionId: v.id("guidedLearningSessions") },
  returns: v.union(v.null(), guidedLearningLessonNotesValidator),
  handler: async (ctx, args) => {
    const { session } = await requireOwnedGuidedLearningSession(ctx, args.sessionId);
    return await ctx.db.query("guidedLearningLessonNotes")
      .withIndex("by_guidedLearningSessionId", (q) => q.eq("guidedLearningSessionId", session._id))
      .unique();
  },
});

const listMessages = query({
  args: { sessionId: v.id("guidedLearningSessions") },
  returns: messagesResult,
  handler: async (ctx, args) => {
    await requireOwnedGuidedLearningSession(ctx, args.sessionId);
    return await ctx.db
      .query("guidedLearningMessages")
      .withIndex("by_guidedLearningSessionId_and_sequence", (q) => q.eq("guidedLearningSessionId", args.sessionId))
      .order("asc")
      .take(400);
  },
});

const finish = mutation({
  args: { sessionId: v.id("guidedLearningSessions") },
  returns: sessionResult,
  handler: async (ctx, args) => {
    const { session, userId } = await requireOwnedGuidedLearningSession(ctx, args.sessionId);
    if (session.status === "completed" || session.status === "ended_incomplete") return session;
    if (session.status !== "active") throw new ConvexError("Learning session is not active");
    const now = Date.now();
    const status = session.request.mode ? "ended_incomplete" as const : "completed" as const;
    await ctx.db.patch(session._id, {
      status,
      phase: "takeaway",
      completedAt: now,
      endedEarly: true,
      completionReason: "learner_ended",
      updatedAt: now,
    });
    if (session.coachSessionId) {
      await ctx.db.patch(session.coachSessionId, {
        status: "completed",
        completedAt: now,
        updatedAt: now,
      });
    }
    await ctx.db.patch(session.chatSessionId, { updatedAt: now });
    await emitSuccess(ctx, "guided_learning_lifecycle", String(userId), {
      "session.id": String(session._id),
      "lifecycle.action": "end",
      "lifecycle.status": status,
      "curriculum.mode": session.request.mode ?? "legacy",
    });
    return await ctx.db.get(session._id);
  },
});

const pause = mutation({
  args: { sessionId: v.id("guidedLearningSessions") },
  returns: sessionResult,
  handler: async (ctx, args) => {
    const { session, userId } = await requireOwnedGuidedLearningSession(ctx, args.sessionId);
    if (session.status === "paused") return session;
    if (session.status !== "active") throw new ConvexError("Learning session is not active");
    const now = Date.now();
    await ctx.db.patch(session._id, { status: "paused", updatedAt: now });
    if (session.coachSessionId) {
      await ctx.db.patch(session.coachSessionId, { updatedAt: now });
    }
    await emitSuccess(ctx, "guided_learning_lifecycle", String(userId), {
      "session.id": String(session._id),
      "lifecycle.action": "pause",
      "lifecycle.status": "paused",
      "curriculum.mode": session.request.mode ?? "legacy",
    });
    return await ctx.db.get(session._id);
  },
});

const resume = mutation({
  args: { sessionId: v.id("guidedLearningSessions") },
  returns: sessionResult,
  handler: async (ctx, args) => {
    const { session, userId } = await requireOwnedGuidedLearningSession(ctx, args.sessionId);
    if (session.status === "active") return session;
    if (session.status !== "paused") throw new ConvexError("Learning session cannot be resumed");
    const now = Date.now();
    await ctx.db.patch(session._id, {
      status: "active",
      segmentTurnCount: 0,
      segmentNumber: (session.segmentNumber ?? 1) + 1,
      completionReason: undefined,
      updatedAt: now,
    });
    if (session.coachSessionId) {
      await ctx.db.patch(session.coachSessionId, { status: "active", completedAt: undefined, updatedAt: now });
    }
    await emitSuccess(ctx, "guided_learning_lifecycle", String(userId), {
      "session.id": String(session._id),
      "lifecycle.action": "resume",
      "lifecycle.status": "active",
      "curriculum.mode": session.request.mode ?? "legacy",
      "segment.number": (session.segmentNumber ?? 1) + 1,
    });
    return await ctx.db.get(session._id);
  },
});

const startOver = mutation({
  args: { sessionId: v.id("guidedLearningSessions") },
  returns: sessionResult,
  handler: async (ctx, args) => {
    const { session, userId } = await requireOwnedGuidedLearningSession(ctx, args.sessionId);
    if (!["active", "paused"].includes(session.status)) {
      throw new ConvexError("Learning session cannot be restarted");
    }
    const now = Date.now();
    await ctx.db.patch(session._id, {
      status: "ended_incomplete",
      endedEarly: true,
      completionReason: "learner_ended",
      completedAt: now,
      updatedAt: now,
    });
    if (session.coachSessionId) {
      await ctx.db.patch(session.coachSessionId, {
        status: "completed",
        completedAt: now,
        updatedAt: now,
      });
    }
    await emitSuccess(ctx, "guided_learning_lifecycle", String(userId), {
      "session.id": String(session._id),
      "lifecycle.action": "start_over",
      "lifecycle.status": "ended_incomplete",
      "curriculum.mode": session.request.mode ?? "legacy",
    });
    return await ctx.db.get(session._id);
  },
});

const create = internalMutation({
  args: {
    coachSessionId: v.id("coachSessions"),
    request: guidedLearningRequestValidator,
    learningActivityId: v.optional(v.id("masteryMissions")),
    appointmentOccurrenceId: v.optional(v.id("coachAppointmentOccurrences")),
    accessLeaseExpiresAt: v.optional(v.number()),
    clientRequestId: v.string(),
    retryIncomplete: v.optional(v.boolean()),
  },
  returns: v.object({ session: sessionResult, created: v.boolean() }),
  handler: async (ctx, args) => {
    const { generalConversation } = await requireOwnedCoachSession(ctx, args.coachSessionId);
    if (!generalConversation) throw new ConvexError("General conversation not found");
    const existing = await ctx.db.query("guidedLearningSessions")
      .withIndex("by_chatSessionId_and_clientRequestId", (q) => q.eq("chatSessionId", generalConversation._id).eq("clientRequestId", args.clientRequestId))
      .unique();
    if (existing) {
      if (
        args.retryIncomplete
        && (existing.status === "starting" || existing.status === "failed")
      ) {
        await ctx.db.patch(existing._id, {
          status: "starting",
          error: undefined,
          updatedAt: Date.now(),
        });
        return { session: await ctx.db.get(existing._id), created: true };
      }
      return { session: existing, created: false };
    }
    const now = Date.now();
    let request = args.request;
    if (request.mode && request.topic) {
      const topic = request.topic;
      const progress = await ctx.db.query("guidedLearningChapterProgress")
        .withIndex("by_learningProfileId_and_topicId", (q) => q
          .eq("learningProfileId", generalConversation.learningProfileId)
          .eq("topicId", topic.id))
        .unique();
      const sessionKey = request.mode === "lesson"
        ? "lesson"
        : request.practiceSlotId ?? "communication-practice";
      const attemptCounts = [...(progress?.attemptCounts ?? [])];
      const countIndex = attemptCounts.findIndex((item) => item.sessionKey === sessionKey);
      const attemptNumber = (countIndex >= 0 ? attemptCounts[countIndex].count : 0) + 1;
      if (countIndex >= 0) attemptCounts[countIndex] = { sessionKey, count: attemptNumber };
      else attemptCounts.push({ sessionKey, count: attemptNumber });
      request = { ...request, attemptNumber };
      if (progress) {
        await ctx.db.patch(progress._id, {
          topicVersion: topic.version,
          attemptCounts,
          updatedAt: now,
        });
      } else {
        await ctx.db.insert("guidedLearningChapterProgress", {
          learningProfileId: generalConversation.learningProfileId,
          topicId: topic.id,
          topicVersion: topic.version,
          passedPracticeSlotIds: [],
          attemptCounts,
          updatedAt: now,
        });
      }
    }
    const selectedRequirementCount = request.topic
      ? request.mode === "practice"
        ? request.topic.practices.find((slot) => slot.id === request.practiceSlotId)?.requirementIds.length
          ?? request.topic.requirements.length
        : request.topic.requirements.length
      : 0;
    const scopedBudget = request.mode
      ? guidedLearningTurnBudget(request.mode, selectedRequirementCount)
      : null;
    const sessionId = await ctx.db.insert("guidedLearningSessions", {
      learningProfileId: generalConversation.learningProfileId,
      topicId: request.topic?.id,
      chatSessionId: generalConversation._id,
      clientRequestId: args.clientRequestId,
      masteryMissionId: args.learningActivityId,
      status: "starting",
      request,
      phase: "check",
      support: request.difficulty === "simple" ? "high" : "medium",
      challengeLevel: initialChallengeLevel(request.difficulty),
      turnCount: 0,
      substantiveAttemptCount: 0,
      segmentTurnCount: 0,
      segmentNumber: 1,
      softTurnTarget: scopedBudget?.softTarget ?? GUIDED_LEARNING_SOFT_TURN_TARGET,
      hardTurnLimit: scopedBudget?.initialSegmentAllowance ?? GUIDED_LEARNING_HARD_TURN_LIMIT,
      independentSuccesses: 0,
      independentContextFamilies: [],
      independentContextKeys: [],
      nextGoal: "Find the learner's current starting point.",
      createdAt: now,
      updatedAt: now,
      completedAt: null,
    });
    const coachSessionId = await ctx.db.insert("coachSessions", {
      learningProfileId: generalConversation.learningProfileId,
      mode: "guided_learning",
      historyVisible: false,
      generalConversationId: generalConversation._id,
      guidedLearningSessionId: sessionId,
      appointmentOccurrenceId: args.appointmentOccurrenceId,
      accessLeaseExpiresAt: args.accessLeaseExpiresAt,
      status: "active",
      turnCount: 0,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.patch(sessionId, { coachSessionId });
    return { session: await ctx.db.get(sessionId), created: true };
  },
});

const activate = internalMutation({
  args: {
    sessionId: v.id("guidedLearningSessions"),
    message: v.string(),
    phase: guidedLearningPhaseValidator,
    support: guidedLearningSupportValidator,
    challengeLevel: v.number(),
    nextGoal: v.string(),
    nextTask: v.optional(v.union(guidedLearningTaskValidator, v.null())),
    coachAccessClaimId: v.optional(v.id("coachAccessClaims")),
  },
  returns: sessionResult,
  handler: async (ctx, args) => {
    const { session } = await requireOwnedGuidedLearningSession(ctx, args.sessionId);
    if (session.status !== "starting") throw new ConvexError("Learning session has already started");
    const now = Date.now();
    await ctx.db.insert("guidedLearningMessages", {
      guidedLearningSessionId: session._id,
      role: "assistant",
      content: args.message,
      sequence: 0,
      evidence: "not_assessed",
      nextTask: args.nextTask,
      createdAt: now,
    });
    await ctx.db.patch(session._id, {
      status: "active",
      phase: args.phase === "takeaway" ? "check" : args.phase,
      support: args.support,
      challengeLevel: clampChallengeLevel(session.challengeLevel, args.challengeLevel),
      nextGoal: args.nextGoal,
      updatedAt: now,
    });
    if (session.coachSessionId) {
      await ctx.db.patch(session.coachSessionId, { historyVisible: true, updatedAt: now });
    }
    await ctx.db.patch(session.chatSessionId, { updatedAt: now });
    await markCoachResultPersisted(ctx, args.coachAccessClaimId, {
      learningProfileId: session.learningProfileId,
      capabilities: ["guided_learning_start"],
      accessKey: `guided:start:${session.chatSessionId}:${session.clientRequestId}`,
    });
    return await ctx.db.get(session._id);
  },
});

const getRuntime = internalQuery({
  args: { sessionId: v.id("guidedLearningSessions") },
  returns: v.object({
    session: guidedLearningSessionValidator,
    messages: messagesResult,
    memory: v.union(guidedLearningMemoryValidator, v.null()),
    lessonNotes: v.union(v.null(), v.object({
      summary: v.optional(v.string()),
      keyPoints: v.optional(v.array(v.object({
        rule: v.string(),
        example: v.string(),
        english: v.string(),
      }))),
      remainingDifficulties: v.optional(v.array(v.string())),
    })),
    practiceReminder: v.union(v.null(), v.object({
      score: v.union(v.number(), v.null()),
      passed: v.boolean(),
      repairRequirementIds: v.array(v.string()),
      nextStep: v.string(),
    })),
    usedContextKeys: v.array(v.string()),
  }),
  handler: async (ctx, args) => {
    const { session } = await requireOwnedGuidedLearningSession(ctx, args.sessionId);
    const messages = await ctx.db
      .query("guidedLearningMessages")
      .withIndex("by_guidedLearningSessionId_and_sequence", (q) => q.eq("guidedLearningSessionId", args.sessionId))
      .order("desc")
      .take(400);
    messages.reverse();
    const memory = await ctx.db.query("guidedLearningMemories")
      .withIndex("by_learningProfileId_and_targetKey", (q) => q
        .eq("learningProfileId", session.learningProfileId)
        .eq("targetKey", guidedLearningTargetKey(session.request.target)))
      .unique();
    const topic = session.request.topic;
    const lessonNotes = topic ? await ctx.db.query("guidedLearningLessonNotes")
      .withIndex("by_learningProfileId_and_topicId_and_status_and_lessonStatus", (q) => q
        .eq("learningProfileId", session.learningProfileId)
        .eq("topicId", topic.id)
        .eq("status", "ready")
        .eq("lessonStatus", "completed"))
      .order("desc")
      .first() : null;
    const recentTopicSessions = topic ? await ctx.db
      .query("guidedLearningSessions")
      .withIndex("by_learningProfileId_and_topicId_and_updatedAt", (q) => q
        .eq("learningProfileId", session.learningProfileId)
        .eq("topicId", topic.id))
      .order("desc")
      .take(8) : [];
    const previousPractice = recentTopicSessions.find((candidate) =>
      candidate._id !== session._id
      && candidate.request.mode === "practice"
      && candidate.request.topic?.id === topic?.id
      && candidate.review,
    );
    const previousLesson = recentTopicSessions.find((candidate) =>
      candidate._id !== session._id
      && candidate.request.mode === "lesson"
      && candidate.request.topic?.id === topic?.id
      && candidate.review?.passed,
    );
    const coveredRequirements = previousLesson?.review?.coverage
      ?.filter((item) => item.taught && item.understoodWithSupport)
      .map((item) => topic?.requirements.find((requirement) => requirement.id === item.requirementId)?.outcome)
      .filter((item): item is string => Boolean(item))
      ?? [];
    const fallbackLessonNotes = topic && !lessonNotes && previousLesson
      ? {
          summary: coveredRequirements.length > 0
            ? `The completed lesson covered ${coveredRequirements.slice(0, 4).join(", ")}.`
            : `The completed lesson covered ${topic.title}; its detailed notes are not ready yet.`,
          keyPoints: topic.requirements.slice(0, 3).flatMap((requirement) => {
            const example = requirement.examples[0];
            return example ? [{
              rule: requirement.outcome,
              example: example.target,
              english: example.english,
            }] : [];
          }),
          remainingDifficulties: previousLesson.review?.repairRequirementIds
            ?.map((id) => topic.requirements.find((requirement) => requirement.id === id)?.outcome)
            .filter((item): item is string => Boolean(item))
            .slice(0, 4) ?? [],
        }
      : null;
    const reminder = lessonNotes ?? fallbackLessonNotes;
    const usedContextKeys = Array.from(new Set([
      ...(previousPractice?.independentContextKeys ?? []),
      ...(session.independentContextKeys ?? []),
    ])).slice(-8);
    return {
      session,
      messages,
      memory,
      lessonNotes: reminder ? {
        summary: reminder.summary,
        keyPoints: reminder.keyPoints,
        remainingDifficulties: reminder.remainingDifficulties,
      } : null,
      practiceReminder: previousPractice?.review ? {
        score: previousPractice.review.score,
        passed: previousPractice.review.passed ?? false,
        repairRequirementIds: previousPractice.review.repairRequirementIds ?? [],
        nextStep: previousPractice.review.nextStep,
      } : null,
      usedContextKeys,
    };
  },
});

const getReviewContext = internalQuery({
  args: { sessionId: v.id("guidedLearningSessions") },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedGuidedLearningSession(ctx, args.sessionId);
    const messages = await ctx.db
      .query("guidedLearningMessages")
      .withIndex("by_guidedLearningSessionId_and_sequence", (q) => q.eq("guidedLearningSessionId", args.sessionId))
      .order("desc")
      .take(400);
    messages.reverse();
    const memory = await ctx.db.query("guidedLearningMemories")
      .withIndex("by_learningProfileId_and_targetKey", (q) => q
        .eq("learningProfileId", session.learningProfileId)
        .eq("targetKey", guidedLearningTargetKey(session.request.target)))
      .unique();
    return { session, messages, memory };
  },
});

const getTurnByClientId = internalQuery({
  args: { sessionId: v.id("guidedLearningSessions"), clientTurnId: v.string() },
  returns: v.union(v.null(), v.object({
    session: guidedLearningSessionValidator,
    userMessage: guidedLearningMessageValidator,
    assistantMessage: v.union(guidedLearningMessageValidator, v.null()),
  })),
  handler: async (ctx, args) => {
    const { session } = await requireOwnedGuidedLearningSession(ctx, args.sessionId);
    const userMessage = await ctx.db
      .query("guidedLearningMessages")
      .withIndex("by_guidedLearningSessionId_and_clientTurnId", (q) =>
        q.eq("guidedLearningSessionId", args.sessionId).eq("clientTurnId", args.clientTurnId),
      )
      .unique();
    if (!userMessage) return null;
    const assistantMessage = await ctx.db
      .query("guidedLearningMessages")
      .withIndex("by_guidedLearningSessionId_and_sequence", (q) =>
        q.eq("guidedLearningSessionId", args.sessionId).gt("sequence", userMessage.sequence),
      )
      .first();
    return { session, userMessage, assistantMessage };
  },
});

const appendTurn = internalMutation({
  args: {
    sessionId: v.id("guidedLearningSessions"),
    clientTurnId: v.string(),
    expectedTurnCount: v.number(),
    userContent: v.string(),
    assistantContent: v.string(),
    phase: guidedLearningPhaseValidator,
    support: guidedLearningSupportValidator,
    challengeLevel: v.number(),
    evidence: guidedLearningEvidenceValidator,
    evidenceObservation: v.string(),
    evidenceContextKey: v.string(),
    evidenceContextFamily: learningContextFamilyValidator,
    nextGoal: v.string(),
    modelCompleted: v.boolean(),
    completionProposal: v.optional(v.union(
      v.literal("continue"),
      v.literal("completion_check"),
      v.literal("pause"),
      v.literal("end_incomplete"),
    )),
    assessments: v.optional(v.array(guidedLearningRequirementAssessmentValidator)),
    nextTask: v.optional(v.union(guidedLearningTaskValidator, v.null())),
    inputMode: v.optional(v.union(v.literal("text"), v.literal("audio"), v.literal("mixed"))),
    assistance: v.optional(v.array(guidedLearningAssistanceValidator)),
    audioEvidence: v.optional(v.array(guidedLearningAudioEvidenceValidator)),
    coachAccessClaimId: v.optional(v.id("coachAccessClaims")),
  },
  returns: guidedLearningCompletedTurnValidator,
  handler: async (ctx, args) => {
    const { session } = await requireOwnedGuidedLearningSession(ctx, args.sessionId);
    const existing = await ctx.db
      .query("guidedLearningMessages")
      .withIndex("by_guidedLearningSessionId_and_clientTurnId", (q) =>
        q.eq("guidedLearningSessionId", args.sessionId).eq("clientTurnId", args.clientTurnId),
      )
      .unique();
    if (existing) {
      const assistantMessage = await ctx.db
        .query("guidedLearningMessages")
        .withIndex("by_guidedLearningSessionId_and_sequence", (q) => q
          .eq("guidedLearningSessionId", args.sessionId)
          .gt("sequence", existing.sequence))
        .first();
      await markCoachResultPersisted(ctx, args.coachAccessClaimId, {
        learningProfileId: session.learningProfileId,
        capabilities: ["guided_learning_turn"],
        accessKey: `guided:turn:${session._id}:${args.clientTurnId}`,
      });
      return { session, userMessage: existing, assistantMessage };
    }
    if (session.status !== "active") throw new ConvexError("Learning session is not active");
    if (session.turnCount !== args.expectedTurnCount) throw new ConvexError("GUIDED_LEARNING_TURN_CONFLICT");
    if (!session.request.mode && session.turnCount >= session.hardTurnLimit) {
      throw new ConvexError("Learning session is complete");
    }

    const scopedRequirementIds = session.request.topic
      ? new Set(
          (session.request.mode === "practice"
            ? session.request.topic.practices.find(
                (slot) => slot.id === session.request.practiceSlotId,
              )?.requirementIds
            : undefined)
            ?? session.request.topic.requirements.map((item) => item.id),
        )
      : null;
    if (
      scopedRequirementIds
      && args.assessments?.some((item) => !scopedRequirementIds.has(item.requirementId))
    ) {
      throw new ConvexError("Assessment referenced a requirement outside the selected scope");
    }
    if (
      scopedRequirementIds
      && args.nextTask?.requirementIds.some((id) => !scopedRequirementIds.has(id))
    ) {
      throw new ConvexError("Task referenced a requirement outside the selected scope");
    }

    const recentMessages = await ctx.db
      .query("guidedLearningMessages")
      .withIndex("by_guidedLearningSessionId_and_sequence", (q) => q
        .eq("guidedLearningSessionId", session._id))
      .order("desc")
      .take(400);
    const priorTaskMessage = recentMessages[0] ?? null;
    const now = Date.now();
    const nextTurnCount = session.turnCount + 1;
    const assistance = args.assistance ?? [];
    const answerWasRevealed = assistance.length > 0 || priorTaskMessage?.nextTask?.answerRevealing === true;
    const assessments = args.assessments?.map((assessment) =>
      answerWasRevealed && assessment.result === "independent"
        ? { ...assessment, result: "supported" as const }
        : assessment,
    );
    const evidence = answerWasRevealed && args.evidence === "independent"
      ? "supported" as const
      : args.evidence;
    const substantiveAttempt = session.request.mode
      ? Boolean(priorTaskMessage?.nextTask)
        && Boolean(assessments?.some((assessment) => assessment.result !== "not_assessed"))
      : true;
    const substantiveAttemptCount = (session.substantiveAttemptCount ?? session.turnCount)
      + (substantiveAttempt ? 1 : 0);
    const segmentTurnCount = (session.segmentTurnCount ?? 0) + 1;
    const priorContextFamilies = (session.independentContextFamilies ?? []) as Parameters<
      typeof advanceIndependentEvidence
    >[0]["contextFamilies"];
    const priorContextKeys = session.independentContextKeys ?? [];
    const scopedContextKeys = evidence === "independent"
      ? Array.from(new Set([...priorContextKeys, args.evidenceContextKey])).slice(-12)
      : priorContextKeys;
    const evidenceProgress = session.request.mode
      ? evidence === "independent"
        ? {
            independentContextFamilies: Array.from(new Set([
              ...priorContextFamilies,
              args.evidenceContextFamily,
            ])).slice(-6),
            independentSuccesses: scopedContextKeys.length,
          }
        : {
            independentContextFamilies: priorContextFamilies,
            independentSuccesses: scopedContextKeys.length,
          }
      : advanceIndependentEvidence({
          contextFamilies: priorContextFamilies,
          evidence,
          contextFamily: args.evidenceContextFamily,
        });
    const independentSuccesses = evidenceProgress.independentSuccesses;
    const attemptedRequirementIds = new Set([
      ...recentMessages.flatMap((message) => message.assessments ?? [])
        .filter((assessment) => assessment.result !== "not_assessed")
        .map((assessment) => assessment.requirementId),
      ...(assessments ?? [])
        .filter((assessment) => assessment.result !== "not_assessed")
        .map((assessment) => assessment.requirementId),
    ]);
    const scopeAttempted = !scopedRequirementIds
      || [...scopedRequirementIds].every((id) => attemptedRequirementIds.has(id));
    const scopedBudget = session.request.mode && scopedRequirementIds
      ? guidedLearningTurnBudget(session.request.mode, scopedRequirementIds.size)
      : null;
    const minimumAttemptsMet = !scopedBudget
      || substantiveAttemptCount >= scopedBudget.minimumAttempts;
    const evidenceReady = (!session.request.mode
      || (args.completionProposal === "completion_check" && scopeAttempted && minimumAttemptsMet))
      && shouldCompleteGuidedLearning({
      difficulty: session.request.difficulty,
      nextTurnCount: session.request.mode ? substantiveAttemptCount : nextTurnCount,
      independentSuccesses,
      modelCompleted: args.modelCompleted,
      minimumTurns: scopedBudget?.minimumAttempts,
      hardTurnLimit: session.hardTurnLimit,
      autoCompleteAtHardLimit: !session.request.mode,
      });
    const endedIncomplete = args.completionProposal === "end_incomplete";
    const checkpointed = Boolean(session.request.mode && !evidenceReady && !endedIncomplete && segmentTurnCount >= 96);
    const completed = evidenceReady || endedIncomplete;
    const phase = normalizePhase({ current: session.phase, proposed: args.phase, completed });
    const support = supportForEvidence(args.support, evidence);
    const challengeLevel = clampChallengeLevel(session.challengeLevel, args.challengeLevel);
    const userSequence = session.turnCount * 2 + 1;
    const userMessageId = await ctx.db.insert("guidedLearningMessages", {
      guidedLearningSessionId: session._id,
      role: "user",
      content: args.userContent,
      sequence: userSequence,
      clientTurnId: args.clientTurnId,
      substantiveAttempt,
      respondingToTaskMessageId: priorTaskMessage?.nextTask ? priorTaskMessage._id : undefined,
      inputMode: args.inputMode ?? "text",
      assistance,
      audioEvidence: args.audioEvidence ?? [],
      createdAt: now,
    });
    const assistantMessageId = await ctx.db.insert("guidedLearningMessages", {
      guidedLearningSessionId: session._id,
      role: "assistant",
      content: args.assistantContent,
      sequence: userSequence + 1,
      evidence,
      evidenceObservation: args.evidenceObservation,
      evidenceContextKey: args.evidenceContextKey,
      evidenceContextFamily: args.evidenceContextFamily,
      assessments,
      nextTask: args.nextTask,
      createdAt: now,
    });
    await ctx.db.patch(session._id, {
      status: endedIncomplete
        ? "ended_incomplete"
        : evidenceReady
          ? session.request.mode ? "reviewing" : "completed"
          : checkpointed ? "paused" : "active",
      phase,
      support,
      challengeLevel,
      turnCount: nextTurnCount,
      substantiveAttemptCount,
      segmentTurnCount,
      independentSuccesses,
      independentContextFamilies: evidenceProgress.independentContextFamilies,
      independentContextKeys: session.request.mode ? scopedContextKeys : session.independentContextKeys,
      nextGoal: args.nextGoal,
      updatedAt: now,
      completedAt: completed ? now : null,
      endedEarly: endedIncomplete ? true : session.endedEarly,
      completionReason: endedIncomplete
        ? "learner_ended"
        : evidenceReady
          ? "evidence_ready"
          : checkpointed ? "segment_checkpoint" : session.completionReason,
    });
    if (session.coachSessionId) {
      await ctx.db.patch(session.coachSessionId, {
        turnCount: nextTurnCount,
        status: completed || checkpointed ? "completed" : "active",
        completedAt: completed ? now : undefined,
        updatedAt: now,
      });
    }
    await ctx.db.patch(session.chatSessionId, { updatedAt: now });
    await markCoachResultPersisted(ctx, args.coachAccessClaimId, {
      learningProfileId: session.learningProfileId,
      capabilities: ["guided_learning_turn"],
      accessKey: `guided:turn:${session._id}:${args.clientTurnId}`,
    });
    return {
      session: await ctx.db.get(session._id),
      userMessage: await ctx.db.get(userMessageId),
      assistantMessage: await ctx.db.get(assistantMessageId),
    };
  },
});

const beginReview = internalMutation({
  args: { sessionId: v.id("guidedLearningSessions") },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedGuidedLearningSession(ctx, args.sessionId);
    if (!["reviewing", "completed", "ended_incomplete"].includes(session.status)) {
      throw new ConvexError("Learning session is not ready for review");
    }
    if (session.review) return { shouldGenerate: false, session };
    const now = Date.now();
    const leaseIsFresh = session.reviewStatus === "generating"
      && session.reviewGenerationStartedAt !== undefined
      && now - session.reviewGenerationStartedAt < 5 * 60_000;
    if (leaseIsFresh) return { shouldGenerate: false, session };
    await ctx.db.patch(session._id, {
      status: "reviewing",
      reviewStatus: "generating",
      reviewGenerationStartedAt: now,
      reviewError: undefined,
      updatedAt: now,
    });
    return { shouldGenerate: true, session: await ctx.db.get(session._id) };
  },
});

const finalizeReview = internalMutation({
  args: {
    sessionId: v.id("guidedLearningSessions"),
    review: guidedLearningReviewCoreValidator,
    memoryUpdate: guidedLearningMemoryUpdateValidator,
  },
  handler: async (ctx, args) => {
    const { session, userId } = await requireOwnedGuidedLearningSession(ctx, args.sessionId);
    if (!["reviewing", "completed"].includes(session.status)) {
      throw new ConvexError("Learning session is not ready to finalize review");
    }
    if (session.review) return session;
    if (session.request.mode === "lesson" && !session.endedEarly && !args.review.passed) {
      const now = Date.now();
      if (session.request.topic) {
        const progress = await ctx.db.query("guidedLearningChapterProgress")
          .withIndex("by_learningProfileId_and_topicId", (q) => q
            .eq("learningProfileId", session.learningProfileId)
            .eq("topicId", session.request.topic!.id))
          .unique();
        if (progress) await ctx.db.patch(progress._id, {
          latestLessonPassed: false,
          lastLessonReviewedAt: now,
          repairRequirementIds: args.review.repairRequirementIds ?? [],
          updatedAt: now,
        });
      }
      await ctx.db.patch(session._id, {
        status: "active",
        phase: "use",
        nextGoal: args.review.nextStep,
        reviewStatus: undefined,
        reviewGenerationStartedAt: undefined,
        reviewError: undefined,
        completedAt: null,
        updatedAt: now,
      });
      if (session.coachSessionId) {
        await ctx.db.patch(session.coachSessionId, {
          status: "active",
          completedAt: undefined,
          updatedAt: now,
        });
      }
      return await ctx.db.get(session._id);
    }
    if (!session.request.mode) await applyGuidedLearningReview(ctx, session, args.memoryUpdate);
    const now = Date.now();
    const topic = session.request.topic;
    if (topic) {
      const existingProgress = await ctx.db.query("guidedLearningChapterProgress")
        .withIndex("by_learningProfileId_and_topicId", (q) => q
          .eq("learningProfileId", session.learningProfileId)
          .eq("topicId", topic.id))
        .unique();
      const passedSlots = new Set(existingProgress?.passedPracticeSlotIds ?? []);
      if (
        topic.kind === "chapter"
        && session.request.mode === "practice"
        && args.review.passed
        && session.request.practiceSlotId
      ) {
        passedSlots.add(session.request.practiceSlotId);
      }
      const values = {
        topicVersion: topic.version,
        lessonCompletedAt: session.request.mode === "lesson" && args.review.passed ? now : existingProgress?.lessonCompletedAt,
        lessonSessionId: session.request.mode === "lesson" && args.review.passed ? session._id : existingProgress?.lessonSessionId,
        passedPracticeSlotIds: [...passedSlots],
        ...(session.request.mode === "lesson" ? {
          latestLessonPassed: Boolean(args.review.passed),
          lastLessonReviewedAt: now,
        } : {
          latestPracticePassed: Boolean(args.review.passed),
          latestPracticeScore: args.review.score,
          latestPracticeSlotId: session.request.practiceSlotId ?? null,
          lastPracticedAt: now,
          ...(args.review.passed ? { lastPassedAt: now } : {}),
        }),
        repairRequirementIds: args.review.repairRequirementIds ?? [],
        updatedAt: now,
      };
      if (existingProgress) await ctx.db.patch(existingProgress._id, values);
      else await ctx.db.insert("guidedLearningChapterProgress", {
        learningProfileId: session.learningProfileId,
        topicId: topic.id,
        ...values,
      });
    }
    if (topic?.kind === "communication_target" && args.review.coverage?.some((item) => item.evidence.length > 0)) {
      const messages = await ctx.db.query("guidedLearningMessages")
        .withIndex("by_guidedLearningSessionId_and_sequence", (q) => q.eq("guidedLearningSessionId", session._id))
        .order("desc")
        .take(400);
      const messagesById = new Map<string, Doc<"guidedLearningMessages">>(
        messages.map((message) => [message._id, message]),
      );
      const requirementIds = new Set(topic.requirements.map((item) => item.id));
      const [, , familyId, targetId] = topic.id.split(".");
      const outcomeKey = `${topic.languageCode}:${familyId}_${targetId}`.replaceAll("-", "_");
      for (const { requirementId, evidence } of args.review.coverage) {
        if (!requirementIds.has(requirementId)) continue;
        for (const assessment of evidence) {
          const learner = messagesById.get(assessment.learnerMessageId);
          const task = messagesById.get(assessment.taskMessageId);
          if (
            learner?.role !== "user"
            || task?.role !== "assistant"
            || learner.respondingToTaskMessageId !== task._id
            || !task.nextTask?.requirementIds.includes(requirementId)
          ) continue;
          const variantKey = task.nextTask.contextKey.trim().toLowerCase().replace(/\s+/g, " ");
          if (!variantKey) continue;
          const hintObserved = Boolean(learner.assistance?.length || task.nextTask.answerRevealing);
          await recordLearnerOutcome(ctx, {
            learningProfileId: session.learningProfileId,
            outcomeKey,
            rubricVersion: 1,
            source: "guided",
            sourceSessionId: session._id,
            sourceTurnId: learner._id,
            criterionKey: requirementId,
            variantKey,
            attemptedAt: learner.createdAt,
            promptModality: learner.audioEvidence?.some((item) => item.kind === "listening_stimulus") ? "audio" : "written",
            responseModality: learner.audioEvidence?.some((item) => item.kind === "learner_speech") ? "spoken" : "typed",
            support: hintObserved ? "hint" : assessment.result === "supported" || !learner.assistance ? "unknown" : "none",
            result: assessment.result === "struggling" ? "missed" : "met",
            recordedAt: now,
          });
        }
      }
    }
    await ctx.db.patch(session._id, {
      status: session.endedEarly ? "ended_incomplete" : "completed",
      review: args.review,
      reviewStatus: "ready",
      reviewGenerationStartedAt: undefined,
      reviewError: undefined,
      updatedAt: now,
    });
    if (session.coachSessionId) await ctx.db.patch(session.coachSessionId, { updatedAt: now });
    await completeReviewedGuidedLearning(ctx, {
      session,
      userId,
      review: args.review,
      now,
    });
    return await ctx.db.get(session._id);
  },
});

const beginLessonNotes = internalMutation({
  args: { sessionId: v.id("guidedLearningSessions") },
  returns: v.union(v.null(), guidedLearningLessonNotesValidator),
  handler: async (ctx, args) => {
    const { session } = await requireOwnedGuidedLearningSession(ctx, args.sessionId);
    if (session.request.mode !== "lesson" || !session.request.topic) return null;
    const existing = await ctx.db.query("guidedLearningLessonNotes")
      .withIndex("by_guidedLearningSessionId", (q) => q.eq("guidedLearningSessionId", session._id))
      .unique();
    if (existing) {
      if (existing.status === "failed") {
        await ctx.db.patch(existing._id, {
          status: "generating",
          error: undefined,
          updatedAt: Date.now(),
        });
        return await ctx.db.get(existing._id);
      }
      return existing;
    }
    const topic = session.request.topic;
    const now = Date.now();
    const id = await ctx.db.insert("guidedLearningLessonNotes", {
      learningProfileId: session.learningProfileId,
      guidedLearningSessionId: session._id,
      topicId: topic.id,
      topicVersion: topic.version,
      status: "generating",
      lessonStatus: session.endedEarly ? "ended_incomplete" : "completed",
      createdAt: now,
      updatedAt: now,
    });
    return await ctx.db.get(id);
  },
});

const finalizeLessonNotes = internalMutation({
  args: {
    sessionId: v.id("guidedLearningSessions"),
    title: v.string(),
    summary: v.string(),
    takeaways: v.array(v.object({
      requirementId: v.string(),
      heading: v.string(),
      explanation: v.string(),
      examples: v.array(v.object({
        target: v.string(),
        english: v.string(),
        adapted: v.boolean(),
      })),
      sourceMessageIds: v.array(v.string()),
    })),
    corrections: v.array(v.object({
      learnerAttempt: v.string(),
      corrected: v.string(),
      explanation: v.string(),
      sourceMessageIds: v.array(v.string()),
    })),
    reminder: v.array(v.object({
      requirementId: v.string(),
      rule: v.string(),
      example: v.string(),
      english: v.string(),
    })),
    remainingRequirementIds: v.array(v.string()),
    keyPoints: v.array(v.object({ rule: v.string(), example: v.string(), english: v.string() })),
    remainingDifficulties: v.array(v.string()),
    unsupportedRequirementIds: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedGuidedLearningSession(ctx, args.sessionId);
    const notes = await ctx.db.query("guidedLearningLessonNotes")
      .withIndex("by_guidedLearningSessionId", (q) => q.eq("guidedLearningSessionId", session._id))
      .unique();
    if (!notes) return null;
    await ctx.db.patch(notes._id, {
      status: "ready",
      title: args.title,
      summary: args.summary,
      takeaways: args.takeaways,
      corrections: args.corrections,
      reminder: args.reminder,
      remainingRequirementIds: args.remainingRequirementIds,
      keyPoints: args.keyPoints,
      remainingDifficulties: args.remainingDifficulties,
      unsupportedRequirementIds: args.unsupportedRequirementIds,
      error: undefined,
      updatedAt: Date.now(),
    });
    return await ctx.db.get(notes._id);
  },
});

const failLessonNotes = internalMutation({
  args: { sessionId: v.id("guidedLearningSessions"), error: v.string() },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedGuidedLearningSession(ctx, args.sessionId);
    const notes = await ctx.db.query("guidedLearningLessonNotes")
      .withIndex("by_guidedLearningSessionId", (q) => q.eq("guidedLearningSessionId", session._id))
      .unique();
    if (!notes) return null;
    await ctx.db.patch(notes._id, { status: "failed", error: args.error, updatedAt: Date.now() });
    return await ctx.db.get(notes._id);
  },
});

const failReview = internalMutation({
  args: { sessionId: v.id("guidedLearningSessions"), error: v.string() },
  handler: async (ctx, args) => {
    const { session } = await requireOwnedGuidedLearningSession(ctx, args.sessionId);
    if (session.review) return session;
    await ctx.db.patch(session._id, {
      reviewStatus: "failed",
      reviewGenerationStartedAt: undefined,
      reviewError: args.error,
      updatedAt: Date.now(),
    });
    return await ctx.db.get(session._id);
  },
});

const fail = internalMutation({
  args: { sessionId: v.id("guidedLearningSessions"), error: v.string() },
  returns: sessionResult,
  handler: async (ctx, args) => {
    const { session } = await requireOwnedGuidedLearningSession(ctx, args.sessionId);
    if (session.status !== "starting") return session;
    const now = Date.now();
    await ctx.db.patch(session._id, { status: "failed", error: args.error, updatedAt: now });
    if (session.coachSessionId) {
      await ctx.db.patch(session.coachSessionId, { status: "completed", completedAt: now, updatedAt: now });
    }
    return await ctx.db.get(session._id);
  },
});

export {
  getSetupContext,
  getStartState,
  get,
  getForCoachSession,
  getLessonNotes,
  listMessages,
  finish,
  pause,
  resume,
  startOver,
  create,
  activate,
  getRuntime,
  getReviewContext,
  getTurnByClientId,
  appendTurn,
  beginReview,
  finalizeReview,
  beginLessonNotes,
  finalizeLessonNotes,
  failLessonNotes,
  failReview,
  fail,
};
