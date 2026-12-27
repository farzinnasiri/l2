"use node";

import { learningContentLevel } from "../../../shared/learning-profile/proficiency";
import { v } from "convex/values";
import { action, internalAction, type ActionCtx } from "../../_generated/server";
import { internal } from "../../_generated/api";
import {
  guidedLearningDifficultyValidator,
  guidedLearningCompletedTurnValidator,
  guidedLearningAssistanceValidator,
  guidedLearningAudioEvidenceValidator,
  guidedLearningSelectionInputValidator,
  guidedLearningSessionValidator,
  learningTargetValidator,
} from "../../schemaValidators";
import {
  boundedText,
  MAX_CHAT_MESSAGE_CHARACTERS,
  requireAiAccess,
} from "../../platform/ai/access";
import { createConvexWideEvent, scheduleWideEvent } from "../../platform/observability/wide_events";
import {
  generateGuidedLearningTurn,
  GUIDED_LEARNING_TEACHING_PROMPT_VERSION,
} from "../../platform/ai/guided_learning";
import type { GuidedLearningMemoryContext, GuidedLearningRequest } from "../../../shared/guided-learning/model";
import type { Doc, Id } from "../../_generated/dataModel";
import { withL2AiTrace } from "../../platform/observability/ai_telemetry";
import { LANGUAGES } from "../../../shared/learning-profile/languages";
import { buildStableCoachContext } from "../coaching/prompts/stack";
import { generateGuidedLearningReview } from "./prompts/review.prompt";
import {
  generateGuidedLearningLessonNotes,
  GUIDED_LEARNING_NOTES_PROMPT_VERSION,
} from "./lesson_notes";
import {
  generateScopedGuidedLearningReview,
  GUIDED_LEARNING_REVIEW_PROMPT_VERSION,
} from "./scoped_review";
import { findLanguageEssentialTopic } from "./essentials_catalog";
import { communicationTopic } from "./communication_topic";
import { guidedLearningTurnBudget } from "./policy";
import {
  assertValidGuidedLearningTopic,
  guidedLearningTopicRequiresAudio,
  resolveGuidedLearningTopicEvidence,
} from "../../../shared/guided-learning/topic";
import { learnerBand } from "../learning_profile/learner";

function memoryContext(memory: Doc<"guidedLearningMemories"> | null): GuidedLearningMemoryContext | undefined {
  if (!memory) return undefined;
  return {
    coverage: memory.coverage,
    confidence: memory.confidence,
    evidence: memory.evidence.map((item) => item.text),
  };
}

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
    selection: v.optional(guidedLearningSelectionInputValidator),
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
    const selectionInput = args.selection;
    let selection: { mode: "lesson" | "practice"; topic: NonNullable<GuidedLearningRequest["topic"]>; practiceSlotId: string | null } | undefined;
    if (selectionInput) {
      const canonicalTopic = selectionInput.familyId && selectionInput.targetId
        ? communicationTopic({ languageCode: learningProfile.language, levelId: learningContentLevel(learnerBand(learningProfile)), familyId: selectionInput.familyId, targetId: selectionInput.targetId })
        : findLanguageEssentialTopic(selectionInput.topicId);
      if (!canonicalTopic || canonicalTopic.id !== selectionInput.topicId) throw new Error("This learning topic is unavailable.");
      selection = {
        mode: selectionInput.mode,
        topic: assertValidGuidedLearningTopic(resolveGuidedLearningTopicEvidence(canonicalTopic)),
        practiceSlotId: selectionInput.practiceSlotId,
      };
      if (selection.topic.languageCode !== learningProfile.language) throw new Error("This topic is for a different language.");
      if (guidedLearningTopicRequiresAudio(selection.topic.id)) {
        throw new Error("This chapter needs listening or speaking evidence, which is not available in Learn with L2 yet.");
      }
      if (selection.topic.levelId > learningContentLevel(learnerBand(learningProfile))) throw new Error("This level is not unlocked yet.");
      if (selection.topic.kind === "communication_target") {
        if (selection.mode !== "practice" || selection.practiceSlotId !== null) {
          throw new Error("Communication targets are available as practice sessions.");
        }
      } else if (selection.mode === "lesson" && selection.practiceSlotId !== null) {
        throw new Error("A lesson cannot select a practice slot.");
      }
      if (selection.mode === "practice" && selection.topic.kind === "chapter") {
        const slot = selection.topic.practices.find((item) => item.id === selection!.practiceSlotId);
        if (!slot) throw new Error("This practice is not available.");
        const startState = await ctx.runQuery(internal.domains.guided_learning.interface.getStartState, { coachSessionId: args.coachSessionId, topicId: selection.topic.id });
        if (!startState.progress?.lessonCompletedAt) throw new Error("Complete the lesson before starting practice.");
        const slotIndex = selection.topic.practices.findIndex((item) => item.id === slot.id);
        if (slotIndex > 0 && !startState.progress.passedPracticeSlotIds.includes(selection.topic.practices[slotIndex - 1].id)) throw new Error("Complete the previous practice first.");
      }
    }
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
        target: selection?.topic ? {
          id: selection.topic.id,
          categoryId: selection.topic.familyId ?? "language_essentials",
          label: boundedText(selection.topic.title, "Learning target", 120),
          outcome: boundedText(selection.topic.outcome, "Learning outcome", 500),
          strategy: selection.topic.kind === "chapter" ? "systems" : "communication",
        } : {
          ...args.target,
          label: boundedText(args.target.label, "Learning target", 120),
          outcome: boundedText(args.target.outcome, "Learning outcome", 500),
        },
        difficulty: args.difficulty,
        language: LANGUAGES[learningProfile.language].label,
        mode: selection?.mode,
        topic: selection?.topic,
        practiceSlotId: selection?.practiceSlotId,
        attemptNumber: undefined,
      };
      event
        .set("prompt.version", GUIDED_LEARNING_TEACHING_PROMPT_VERSION)
        .set("curriculum.mode", request.mode ?? "legacy")
        .set("curriculum.topic_version", request.topic?.version ?? "legacy")
        .set("curriculum.practice_slot", request.practiceSlotId ?? "none");
      const pendingResult = await ctx.runMutation(internal.domains.guided_learning.interface.create, {
        coachSessionId: args.coachSessionId,
        clientRequestId: args.clientRequestId,
        request,
        learningActivityId: args.learningActivityId,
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
      const persistedRequest = activePending.request;
      event.set("curriculum.attempt", persistedRequest.attemptNumber ?? 1);
      const runtime = await ctx.runQuery(internal.domains.guided_learning.interface.getRuntime, {
        sessionId: activePending._id,
      }) as {
        session: Doc<"guidedLearningSessions">;
        messages: Doc<"guidedLearningMessages">[];
        memory: Doc<"guidedLearningMemories"> | null;
        lessonNotes: { summary?: string; keyPoints?: Array<{ rule: string; example: string; english: string }>; remainingDifficulties?: string[] } | null;
        practiceReminder: { score: number | null; passed: boolean; repairRequirementIds: string[]; nextStep: string } | null;
        usedContextKeys: string[];
      };
      const opening = await withL2AiTrace(ctx, {
        actorId: String(profile._id),
        feature: "guided_learning",
        sessionId: String(activePending._id),
        correlationId: "opening",
      }, async (trace) => {
        event.set("ai.trace_id", trace.traceId);
        return await generateGuidedLearningTurn({
          profile,
          request: persistedRequest,
          phase: activePending.phase,
          support: activePending.support,
          challengeLevel: activePending.challengeLevel,
          turnCount: 0,
          substantiveAttemptCount: 0,
          segmentTurnCount: 0,
          segmentNumber: 1,
          independentSuccesses: 0,
          history: [],
          userMessage: "Begin this learning session with the smallest useful diagnostic.",
          opening: true,
          memory: memoryContext(runtime.memory),
          lessonReminder: runtime.lessonNotes?.summary ? { summary: runtime.lessonNotes.summary, keyPoints: runtime.lessonNotes.keyPoints ?? [], remainingDifficulties: runtime.lessonNotes.remainingDifficulties ?? [] } : undefined,
          practiceReminder: runtime.practiceReminder ?? undefined,
          usedContextKeys: runtime.usedContextKeys,
        });
      });
      const active = await ctx.runMutation(internal.domains.guided_learning.interface.activate, {
        sessionId: activePending._id,
        message: opening.message,
        lines: opening.lines,
        phase: opening.phase,
        support: opening.support,
        challengeLevel: opening.challengeLevel,
        nextGoal: opening.nextGoal,
        nextTask: opening.nextTask,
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
      if (reservation.acquired) await ctx.runMutation(internal.domains.coach_access.interface.release, { claimId: reservation.claimId });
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
    inputMode: v.optional(v.union(v.literal("text"), v.literal("audio"), v.literal("mixed"))),
    assistance: v.optional(v.array(guidedLearningAssistanceValidator)),
    audioEvidence: v.optional(v.array(guidedLearningAudioEvidenceValidator)),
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
      memory: Doc<"guidedLearningMemories"> | null;
      lessonNotes: { summary?: string; keyPoints?: Array<{ rule: string; example: string; english: string }>; remainingDifficulties?: string[] } | null;
      practiceReminder: { score: number | null; passed: boolean; repairRequirementIds: string[]; nextStep: string } | null;
      usedContextKeys: string[];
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
      .set("prompt.version", GUIDED_LEARNING_TEACHING_PROMPT_VERSION)
      .set("curriculum.mode", runtime.session.request.mode ?? "legacy")
      .set("curriculum.topic_version", runtime.session.request.topic?.version ?? "legacy")
      .set("curriculum.practice_slot", runtime.session.request.practiceSlotId ?? "none")
      .set("curriculum.attempt", runtime.session.request.attemptNumber ?? 1)
      .set("turn.expected", args.expectedTurnCount)
      .startTiming("total");

    try {
      const turn = await withL2AiTrace(ctx, {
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
          substantiveAttemptCount: runtime.session.substantiveAttemptCount ?? runtime.session.turnCount,
          segmentTurnCount: runtime.session.segmentTurnCount ?? runtime.session.turnCount,
          segmentNumber: runtime.session.segmentNumber ?? 1,
          independentSuccesses: runtime.session.independentSuccesses,
          history: runtime.messages.map((message) => ({
            id: String(message._id),
            role: message.role,
            content: message.content,
            substantiveAttempt: message.substantiveAttempt,
            respondingToTaskMessageId: message.respondingToTaskMessageId
              ? String(message.respondingToTaskMessageId)
              : undefined,
            assistance: message.assistance,
            assessments: message.assessments,
            nextTask: message.nextTask,
          })),
          userMessage: content,
          memory: memoryContext(runtime.memory),
          lessonReminder: runtime.lessonNotes?.summary ? { summary: runtime.lessonNotes.summary, keyPoints: runtime.lessonNotes.keyPoints ?? [], remainingDifficulties: runtime.lessonNotes.remainingDifficulties ?? [] } : undefined,
          practiceReminder: runtime.practiceReminder ?? undefined,
          usedContextKeys: runtime.usedContextKeys,
        });
      });
      const completed = await ctx.runMutation(internal.domains.guided_learning.interface.appendTurn, {
        sessionId: args.sessionId as Id<"guidedLearningSessions">,
        clientTurnId: args.clientTurnId,
        expectedTurnCount: args.expectedTurnCount,
        userContent: content,
        assistantContent: turn.message,
        lines: turn.lines,
        phase: turn.phase,
        support: turn.support,
        challengeLevel: turn.challengeLevel,
        evidence: turn.evidence.result,
        evidenceObservation: turn.evidence.observation,
        evidenceContextKey: turn.evidence.contextKey,
        evidenceContextFamily: turn.evidence.contextFamily,
        nextGoal: turn.nextGoal,
        modelCompleted: runtime.session.request.mode
          ? turn.completionProposal === "completion_check"
          : turn.completed,
        completionProposal: turn.completionProposal,
        assessments: turn.assessments,
        nextTask: turn.nextTask,
        inputMode: args.inputMode ?? "text",
        assistance: args.assistance ?? [],
        audioEvidence: args.audioEvidence ?? [],
        coachAccessClaimId: reservation.claimId,
      });
      event
        .endTiming("total")
        .set("evidence", turn.evidence.result)
        .set("phase", turn.phase)
        .set("input.mode", args.inputMode ?? "text")
        .set("assistance.count", args.assistance?.length ?? 0)
        .set("assistance.full_count", args.assistance?.filter((item) => item.depth === "full").length ?? 0)
        .set("audio_evidence.count", args.audioEvidence?.length ?? 0)
        .set("turn.count", completed.session?.turnCount ?? runtime.session.turnCount)
        .set("turn.substantive_count", completed.session?.substantiveAttemptCount ?? 0)
        .set("session.status", completed.session?.status ?? runtime.session.status)
        .set("completion.reason", completed.session?.completionReason ?? "none")
        .success();
      await scheduleWideEvent(ctx, event);
      await ctx.runMutation(internal.domains.coach_access.interface.consume, { claimId: reservation.claimId });
      return completed;
    } catch (error) {
      event.endTiming("total").failure(error instanceof Error ? error : "Unknown error");
      await scheduleWideEvent(ctx, event);
      if (reservation.acquired) await ctx.runMutation(internal.domains.coach_access.interface.release, { claimId: reservation.claimId });
      throw error;
    }
  },
});

async function generateReviewForSession(
  ctx: ActionCtx,
  sessionId: Id<"guidedLearningSessions">,
) {
  const runtime = await ctx.runQuery(internal.domains.guided_learning.interface.getReviewContext, {
    sessionId,
  }) as {
    session: Doc<"guidedLearningSessions">;
    messages: Doc<"guidedLearningMessages">[];
    memory: Doc<"guidedLearningMemories"> | null;
  };
  const profile = await requireAiAccess(ctx, "guided_learning_review", 50, runtime.session.learningProfileId);
  const transcript = runtime.messages.map((message) => {
    if (message.role === "user") return `[learner] ${message.content}`;
    const evidence = message.evidence
      ? ` evidence=${message.evidence} context=${message.evidenceContextKey ?? "unknown"}/${message.evidenceContextFamily ?? "unknown"}`
      : "";
    const observation = message.evidenceObservation ? `\n[observation] ${message.evidenceObservation}` : "";
    return `[L2${evidence}] ${message.content}${observation}`;
  }).join("\n");
  const topic = runtime.session.request.topic;
  const slot = topic?.practices.find((item) => item.id === runtime.session.request.practiceSlotId);
  const requiredRequirementIds = slot?.requirementIds
    ?? topic?.requirements.map((item) => item.id)
    ?? [];
  const requiredRequirements = topic?.requirements.filter((item) =>
    requiredRequirementIds.includes(item.id),
  ) ?? [];
  const scoped = runtime.session.request.mode && topic;
  const extracted = scoped ? await generateScopedGuidedLearningReview({
    mode: runtime.session.request.mode!,
    topic,
    requiredRequirementIds,
    learnerLevelId: profile.proficiencyLevel,
    minimumAttemptsMet: (runtime.session.substantiveAttemptCount ?? runtime.session.turnCount)
      >= guidedLearningTurnBudget(runtime.session.request.mode!, requiredRequirementIds.length).minimumAttempts,
    endedEarly: runtime.session.endedEarly ?? false,
    requiredModalitiesAvailable: requiredRequirements.every((item) =>
      !item.evidenceMode || item.evidenceMode === "text",
    ),
    independentSuccesses: runtime.session.independentSuccesses,
    transcript: runtime.messages.map((message) => ({
      id: String(message._id),
      role: message.role,
      content: message.content,
      evidence: message.evidence,
      assessments: message.assessments,
      nextTask: message.nextTask,
      substantiveAttempt: message.substantiveAttempt,
      respondingToTaskMessageId: message.respondingToTaskMessageId
        ? String(message.respondingToTaskMessageId)
        : undefined,
      inputMode: message.inputMode,
      assistance: message.assistance,
      audioEvidence: message.audioEvidence,
    })),
    accessPlanKey: profile.accessPlanKey,
  }) : await generateGuidedLearningReview({
      promptFoundation: buildStableCoachContext(profile, runtime.session.request.language),
      target: runtime.session.request.target,
      learningLanguageName: runtime.session.request.language,
      proficiencyLevel: profile.proficiencyLevel,
      transcript,
      existingMemory: memoryContext(runtime.memory) ?? { coverage: 0, confidence: 0, evidence: [] },
      accessPlanKey: profile.accessPlanKey,
    });
  const session = await ctx.runMutation(internal.domains.guided_learning.interface.finalizeReview, {
    sessionId,
    review: {
      score: extracted.score,
      verdict: boundedText(extracted.verdict, "Review verdict", 240),
      verdictEnglish: "verdictEnglish" in extracted
        ? boundedText(extracted.verdictEnglish, "Review verdict translation", 240)
        : undefined,
      nextStep: boundedText(extracted.nextStep, "Review next step", 400),
      nextStepEnglish: "nextStepEnglish" in extracted
        ? boundedText(extracted.nextStepEnglish, "Review next step translation", 400)
        : undefined,
      passed: "passed" in extracted ? extracted.passed : runtime.session.request.mode === "lesson" ? true : extracted.score >= 7,
      kind: runtime.session.request.mode,
      assessable: "assessable" in extracted ? extracted.assessable : true,
      coverage: "coverage" in extracted ? extracted.coverage : undefined,
      missingRequirementIds: "missingRequirementIds" in extracted
        ? extracted.missingRequirementIds
        : undefined,
      repairRequirementIds: "repairRequirementIds" in extracted
        ? extracted.repairRequirementIds
        : undefined,
      transferEvidence: "transferEvidence" in extracted
        ? extracted.transferEvidence
        : undefined,
    },
    memoryUpdate: {
      coverageGain: "memoryUpdate" in extracted ? extracted.memoryUpdate.coverageGain : 0,
      confidenceAdjustment: "memoryUpdate" in extracted ? extracted.memoryUpdate.confidenceAdjustment : 0,
      evidence: "memoryUpdate" in extracted ? extracted.memoryUpdate.evidence.map((item) => boundedText(item, "Learning evidence", 300)) : [boundedText(extracted.verdictEnglish, "Learning evidence", 300)],
    },
  }) as Doc<"guidedLearningSessions"> | null;
  if (session?.request.mode === "lesson" && session.request.topic && (session.review?.passed || session.endedEarly)) {
    await ctx.runMutation(internal.domains.guided_learning.interface.beginLessonNotes, { sessionId });
    await ctx.scheduler.runAfter(
      0,
      internal.domains.guided_learning.actions_interface.generateLessonNotesJob,
      { sessionId, accessPlanKey: profile.accessPlanKey },
    );
  }
  return { session, memoryUpdate: "memoryUpdate" in extracted ? extracted.memoryUpdate : { coverageGain: 0, confidenceAdjustment: 0, evidence: [extracted.verdictEnglish] } };
}

const generateLessonNotesJob = internalAction({
  args: { sessionId: v.id("guidedLearningSessions"), accessPlanKey: v.optional(v.string()) },
  handler: async (ctx, args): Promise<null> => {
    const event = createConvexWideEvent("guided_learning_lesson_notes")
      .set("session.id", String(args.sessionId))
      .set("prompt.version", GUIDED_LEARNING_NOTES_PROMPT_VERSION)
      .set("notes.status", "generating")
      .startTiming("total");
    const runtime = await ctx.runQuery(
      internal.domains.guided_learning.interface.getReviewContext,
      { sessionId: args.sessionId },
    ) as {
      session: Doc<"guidedLearningSessions">;
      messages: Doc<"guidedLearningMessages">[];
    };
    if (runtime.session.request.mode !== "lesson" || !runtime.session.request.topic) {
      event.endTiming("total").set("notes.status", "skipped").success();
      await scheduleWideEvent(ctx, event);
      return null;
    }
    try {
      const notes = await generateGuidedLearningLessonNotes({
        topic: runtime.session.request.topic,
        lessonStatus: runtime.session.endedEarly ? "ended_incomplete" : "completed",
        reviewCoverage: runtime.session.review?.coverage ?? [],
        transcript: runtime.messages.map((message) => ({
          id: String(message._id),
          role: message.role,
          content: message.content,
          assistance: message.assistance ?? [],
        })),
        accessPlanKey: args.accessPlanKey,
      });
      await ctx.runMutation(
        internal.domains.guided_learning.interface.finalizeLessonNotes,
        {
          sessionId: args.sessionId,
          title: boundedText(notes.title, "Lesson notes title", 120),
          summary: boundedText(notes.summary, "Lesson notes summary", 400),
          takeaways: notes.takeaways,
          corrections: notes.corrections,
          reminder: notes.reminder,
          remainingRequirementIds: notes.remainingRequirementIds,
          keyPoints: notes.reminder.map((item) => ({
            rule: boundedText(item.rule, "Lesson note", 240),
            example: boundedText(item.example, "Lesson example", 240),
            english: boundedText(item.english, "Lesson translation", 240),
          })),
          remainingDifficulties: notes.remainingDifficulties.map((item) =>
            boundedText(item, "Remaining difficulty", 240),
          ),
          unsupportedRequirementIds: notes.unsupportedRequirementIds,
        },
      );
      event.endTiming("total").set("notes.status", "ready").success();
      await scheduleWideEvent(ctx, event);
      return null;
    } catch (error) {
      await ctx.runMutation(
        internal.domains.guided_learning.interface.failLessonNotes,
        {
          sessionId: args.sessionId,
          error: error instanceof Error ? error.message : "Lesson notes failed.",
        },
      );
      event.endTiming("total").set("notes.status", "failed")
        .failure(error instanceof Error ? error : "Lesson notes failed");
      await scheduleWideEvent(ctx, event);
      return null;
    }
  },
});

const retryLessonNotes = action({
  args: { sessionId: v.id("guidedLearningSessions") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const notes = await ctx.runMutation(
      internal.domains.guided_learning.interface.beginLessonNotes,
      { sessionId: args.sessionId },
    );
    if (notes?.status === "generating") {
      const profile = await requireAiAccess(ctx, "guided_learning_review", 50, notes.learningProfileId);
      await ctx.scheduler.runAfter(
        0,
        internal.domains.guided_learning.actions_interface.generateLessonNotesJob,
        { sessionId: args.sessionId, accessPlanKey: profile.accessPlanKey },
      );
    }
    return null;
  },
});

const generateReview = action({
  args: { sessionId: v.id("guidedLearningSessions") },
  returns: v.union(guidedLearningSessionValidator, v.null()),
  handler: async (ctx, args): Promise<Doc<"guidedLearningSessions"> | null> => {
    const claim = await ctx.runMutation(internal.domains.guided_learning.interface.beginReview, {
      sessionId: args.sessionId,
    });
    if (!claim.shouldGenerate) return claim.session;
    const event = createConvexWideEvent("guided_learning_review_generate")
      .set("session.id", String(args.sessionId))
      .set("target.id", claim.session?.request.target.id ?? "unknown")
      .set("prompt.version", GUIDED_LEARNING_REVIEW_PROMPT_VERSION)
      .set("curriculum.mode", claim.session?.request.mode ?? "legacy")
      .set("curriculum.topic_version", claim.session?.request.topic?.version ?? "legacy")
      .set("curriculum.practice_slot", claim.session?.request.practiceSlotId ?? "none")
      .set("curriculum.attempt", claim.session?.request.attemptNumber ?? 1)
      .startTiming("total");
    try {
      const result = await withL2AiTrace(ctx, {
        actorId: String(claim.session?.learningProfileId ?? "unknown"),
        feature: "guided_learning_review",
        sessionId: String(args.sessionId),
      }, async (trace) => {
        event.set("ai.trace_id", trace.traceId);
        return await generateReviewForSession(ctx, args.sessionId);
      });
      if (result.session?.review) {
        event
          .set("memory.coverage_gain", result.memoryUpdate.coverageGain)
          .set("memory.confidence_adjustment", result.memoryUpdate.confidenceAdjustment)
          .set("memory.evidence_count", result.memoryUpdate.evidence.length);
        event
          .set("review.passed", result.session.review.passed ?? false)
          .set("review.assessable", result.session.review.assessable ?? true)
          .set("review.status", result.session.reviewStatus ?? "ready")
          .set("session.status", result.session.status)
          .set("completion.reason", result.session.completionReason ?? "none")
          .set("review.repair_requirement_count", result.session.review.repairRequirementIds?.length ?? 0);
        if (result.session.review.score !== null) {
          event.set("review.score", result.session.review.score);
        }
      }
      event.endTiming("total").success();
      await scheduleWideEvent(ctx, event);
      return result.session;
    } catch (error) {
      await ctx.runMutation(internal.domains.guided_learning.interface.failReview, {
        sessionId: args.sessionId,
        error: error instanceof Error ? error.message : "Review generation failed.",
      });
      event.endTiming("total").failure(error instanceof Error ? error : "Unknown error");
      await scheduleWideEvent(ctx, event);
      throw error;
    }
  },
});

export {
  start,
  sendTurn,
  generateReview,
  generateLessonNotesJob,
  retryLessonNotes,
};
