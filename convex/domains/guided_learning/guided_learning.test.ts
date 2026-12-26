import { describe, expect, it, vi } from "vitest";

vi.mock("./lesson_notes", async (original) => ({
  ...await original<typeof import("./lesson_notes")>(),
  generateGuidedLearningLessonNotes: vi.fn(async () => ({
    title: "Articoli", summary: "You matched articles to nouns.", takeaways: [], corrections: [], reminder: [],
    remainingRequirementIds: [], remainingDifficulties: [], unsupportedRequirementIds: [],
  })),
}));
import { api, internal } from "../../_generated/api";
import type { Id } from "../../_generated/dataModel";
import { createTestAccount, seedTestAccount } from "../../platform/testing/account.fixture";
import {
  GUIDED_LEARNING_HARD_TURN_LIMIT,
  GUIDED_LEARNING_MINIMUM_TURNS,
  advanceIndependentEvidence,
  applyGuidedLearningMemoryAdjustment,
  clampChallengeLevel,
  shouldCompleteGuidedLearning,
} from "./policy";
import { findLanguageEssentialTopic } from "./essentials_catalog";
import { computePracticeReviewDecision } from "./scoped_review";
import type { GuidedLearningRequest } from "../../../shared/guided-learning/model";
import { guidedLearningTopicRequiresAudio, resolveGuidedLearningTopicEvidence } from "../../../shared/guided-learning/topic";

const customRequest: GuidedLearningRequest = {
  target: {
    id: "custom",
    categoryId: "custom",
    label: "tell time naturally",
    outcome: "Use tell time naturally across more than one real context.",
    strategy: "communication",
  },
  difficulty: "adaptive",
  language: "Italian",
};

function lessonRequest(topicId = "it.a1.nouns-and-articles"): GuidedLearningRequest {
  const topic = findLanguageEssentialTopic(topicId)!;
  return {
    target: { id: topic.id, categoryId: "language_essentials", label: topic.title, outcome: topic.outcome, strategy: "systems" },
    difficulty: "adaptive",
    language: "Italian",
    mode: "lesson",
    topic,
    practiceSlotId: null,
    attemptNumber: 1,
  };
}

async function activeSession(request: GuidedLearningRequest = customRequest) {
  const primary = await createTestAccount({ subject: "guided-learning", seedEntitlement: false });
  const other = await seedTestAccount(primary.t, { subject: "other-guided-learning", seedEntitlement: false });
  const base = await primary.learner.mutation(api.domains.coaching.interface.createGeneral, {
    learningProfileId: primary.learningProfileId,
  });
  const created = await primary.learner.mutation(internal.domains.guided_learning.interface.create, {
    coachSessionId: base.id,
    request,
    clientRequestId: "guided-request",
  });
  const session = await primary.learner.mutation(internal.domains.guided_learning.interface.activate, {
    sessionId: created.session!._id,
    message: "Che ore sono?",
    lines: [{ text: "Che ore sono?", translation: "What time is it?" }],
    phase: "check",
    support: "medium",
    challengeLevel: 2,
    nextGoal: "Check comprehension",
  });
  return { ...primary, other: other.learner, baseCoachSessionId: base.id, session: session!, coachSessionId: created.session!.coachSessionId! };
}

function turnPayload(sessionId: Id<"guidedLearningSessions">, clientTurnId: string, expectedTurnCount: number) {
  return {
    sessionId,
    clientTurnId,
    expectedTurnCount,
    userContent: "Sono le tre.",
    assistantContent: "Esatto. E adesso?",
    phase: "use" as const,
    support: "medium" as const,
    challengeLevel: 5,
    evidence: "independent" as const,
    evidenceObservation: "Produced independently",
    evidenceContextKey: "train departure",
    evidenceContextFamily: "travel" as const,
    nextGoal: "Use a second context",
    modelCompleted: false,
  };
}

describe("guided learning", () => {
  it("enforces policy bounds, audio evidence, practice pass threshold, and memory updates", () => {
    expect(clampChallengeLevel(2, 5)).toBe(3);
    expect(advanceIndependentEvidence({ contextFamilies: ["transaction"], evidence: "independent", contextFamily: "travel" }))
      .toEqual({ independentSuccesses: 2, independentContextFamilies: ["transaction", "travel"] });
    expect(shouldCompleteGuidedLearning({ difficulty: "adaptive", nextTurnCount: GUIDED_LEARNING_MINIMUM_TURNS - 1, independentSuccesses: 2, modelCompleted: true })).toBe(false);
    expect(shouldCompleteGuidedLearning({ difficulty: "adaptive", nextTurnCount: GUIDED_LEARNING_MINIMUM_TURNS, independentSuccesses: 2, modelCompleted: true })).toBe(true);
    expect(shouldCompleteGuidedLearning({ difficulty: "challenge", nextTurnCount: GUIDED_LEARNING_HARD_TURN_LIMIT, independentSuccesses: 0, modelCompleted: false })).toBe(true);

    const soundTopic = findLanguageEssentialTopic("it.a1.sounds-and-spelling")!;
    expect(guidedLearningTopicRequiresAudio(soundTopic.id)).toBe(true);
    expect(resolveGuidedLearningTopicEvidence(soundTopic).requirements.every((r) => r.evidenceMode === "speech")).toBe(true);

    const base = {
      assessable: true, minimumAttemptsMet: true, scopeAttempted: true, endedEarly: false,
      evidenceSufficient: true, everyRequirementIndependent: true, distinctTransferTurns: true, requiredModalitiesAvailable: true,
    } as const;
    const score = (n: number) => ({
      targetControl: Math.min(4, n),
      communicativeOutcome: Math.min(3, Math.max(0, n - 4)),
      independentUse: Math.min(2, Math.max(0, n - 7)),
      transfer: Math.min(1, Math.max(0, n - 9)),
    });
    expect(computePracticeReviewDecision({ ...base, components: score(6) })).toEqual({ score: 6, passed: false });
    expect(computePracticeReviewDecision({ ...base, components: score(7) })).toEqual({ score: 7, passed: true });
    expect(computePracticeReviewDecision({ ...base, evidenceSufficient: false, components: score(10) })).toEqual({ score: 6, passed: false });
    expect(computePracticeReviewDecision({ ...base, assessable: false, components: null })).toEqual({ score: null, passed: false });

    expect(applyGuidedLearningMemoryAdjustment({ previousCoverage: 0, previousConfidence: 0, coverageGain: 0.3, confidenceAdjustment: 1 }))
      .toMatchObject({ coverage: 0.3, confidence: 0.99, confidenceAdjustment: 0.99 });
    expect(applyGuidedLearningMemoryAdjustment({ previousCoverage: 0.3, previousConfidence: 0.99, coverageGain: 0.25, confidenceAdjustment: -0.1 }))
      .toMatchObject({ coverage: 0.55, confidence: 0.89 });
    expect(applyGuidedLearningMemoryAdjustment({ previousCoverage: 0.9, previousConfidence: 0.2, coverageGain: 0.4, confidenceAdjustment: 1 }))
      .toMatchObject({ coverage: 1, confidence: 1, confidenceAdjustment: 0.99 });
  });

  it("isolates sessions, deduplicates turns, completes at hard limit, and records target memory once", async () => {
    const { t, learner, other, session, coachSessionId } = await activeSession();
    const gl = api.domains.guided_learning.interface;
    const glInternal = internal.domains.guided_learning.interface;
    await expect(other.query(gl.get, { sessionId: session._id })).resolves.toBeNull();
    await expect(other.query(gl.listMessages, { sessionId: session._id })).rejects.toThrow("Learning session not found");

    const turn = turnPayload(session._id, "guided-turn", 0);
    const first = await learner.mutation(glInternal.appendTurn, turn);
    const replay = await learner.mutation(glInternal.appendTurn, turn);
    expect(replay.userMessage?._id).toBe(first.userMessage?._id);
    expect(await learner.query(gl.listMessages, { sessionId: session._id })).toHaveLength(3);
    expect(first.session).toMatchObject({ turnCount: 1, challengeLevel: 3, independentSuccesses: 1 });

    await t.run((ctx) => ctx.db.patch(session._id, { turnCount: GUIDED_LEARNING_HARD_TURN_LIMIT - 1 }));
    const completed = await learner.mutation(glInternal.appendTurn, {
      ...turnPayload(session._id, "final-turn", GUIDED_LEARNING_HARD_TURN_LIMIT - 1),
      evidence: "supported",
      evidenceContextFamily: "schedule",
    });
    expect(completed.session).toMatchObject({ status: "completed", phase: "takeaway" });
    expect(await learner.query(api.domains.coaching.interface.get, { coachSessionId, learningProfileId: session.learningProfileId }))
      .toMatchObject({ mode: "guided_learning", status: "completed", turnCount: GUIDED_LEARNING_HARD_TURN_LIMIT });

    const claim1 = await learner.mutation(glInternal.beginReview, { sessionId: session._id });
    const claim2 = await learner.mutation(glInternal.beginReview, { sessionId: session._id });
    expect([claim1.shouldGenerate, claim2.shouldGenerate]).toEqual([true, false]);

    const review = { score: 9, verdict: "You used time forms independently.", nextStep: "Try evening times." } as const;
    const memoryUpdate = { coverageGain: 0.3, confidenceAdjustment: 0.9, evidence: ["Produced whole and half-hour times."] };
    const finalized = await learner.mutation(glInternal.finalizeReview, { sessionId: session._id, review, memoryUpdate });
    await learner.mutation(glInternal.finalizeReview, { sessionId: session._id, review, memoryUpdate });
    const memories = await t.run((ctx) => ctx.db.query("guidedLearningMemories").collect());
    expect(finalized?.review).toMatchObject({ score: 9, verdict: review.verdict });
    expect(memories).toHaveLength(1);
    expect(memories[0]).toMatchObject({
      targetKey: "custom:tell-time-naturally",
      sessionCount: 1,
      coverage: 0.3,
      confidence: 0.9,
      evidence: [{ text: memoryUpdate.evidence[0], sourceSessionId: session._id }],
    });
  });

  it("handles pause, resume, startOver, and early finish without synthetic turns", async () => {
    const gl = api.domains.guided_learning.interface;
    const custom = await activeSession();
    expect(await custom.learner.mutation(gl.finish, { sessionId: custom.session._id }))
      .toMatchObject({ status: "completed", phase: "takeaway", turnCount: 0 });
    expect(await custom.learner.query(api.domains.coaching.interface.get, {
      coachSessionId: custom.coachSessionId,
      learningProfileId: custom.learningProfileId,
    })).toMatchObject({ status: "completed", turnCount: 0 });
    expect(await custom.learner.query(gl.listMessages, { sessionId: custom.session._id })).toHaveLength(1);

    const scoped = await activeSession(lessonRequest());
    expect(await scoped.learner.mutation(gl.pause, { sessionId: scoped.session._id })).toMatchObject({ status: "paused", segmentNumber: 1 });
    expect(await scoped.learner.mutation(gl.resume, { sessionId: scoped.session._id })).toMatchObject({ status: "active", segmentNumber: 2, segmentTurnCount: 0 });
    expect(await scoped.learner.mutation(gl.startOver, { sessionId: scoped.session._id }))
      .toMatchObject({ status: "ended_incomplete", endedEarly: true, completionReason: "learner_ended" });
  });

  it("tracks lesson attempts, downgrades assisted evidence, and does not auto-complete at segment limit", async () => {
    const req = lessonRequest();
    const { t, learner, learningProfileId, baseCoachSessionId, session } = await activeSession(req);
    const glInternal = internal.domains.guided_learning.interface;
    const secondAttempt = await learner.mutation(glInternal.create, {
      coachSessionId: baseCoachSessionId,
      request: { ...req, attemptNumber: undefined },
      clientRequestId: "lesson-attempt-2",
    });
    expect([session.request.attemptNumber, secondAttempt.session?.request.attemptNumber]).toEqual([1, 2]);
    const progress = await t.run((ctx) => ctx.db.query("guidedLearningChapterProgress")
      .withIndex("by_learningProfileId_and_topicId", (q) => q.eq("learningProfileId", learningProfileId).eq("topicId", req.target.id))
      .unique());
    expect(progress?.attemptCounts).toContainEqual({ sessionKey: "lesson", count: 2 });

    const reqId = "it.a1.nouns-and-articles.r1";
    const task = { id: "t1", instruction: "Choose articles.", requirementIds: [reqId], contextKey: "objects", contextFamily: "other" as const, answerRevealing: false };
    await t.run(async (ctx) => {
      const opening = await ctx.db.query("guidedLearningMessages")
        .withIndex("by_guidedLearningSessionId_and_sequence", (q) => q.eq("guidedLearningSessionId", session._id)).first();
      await ctx.db.patch(opening!._id, { nextTask: task });
    });

    const assisted = await learner.mutation(glInternal.appendTurn, {
      ...turnPayload(session._id, "assisted-turn", 0),
      phase: "try", support: "low", challengeLevel: 2, completionProposal: "continue", inputMode: "text",
      assistance: [{ kind: "generated_answer", depth: "full", source: "production_dock" }],
      audioEvidence: [],
      assessments: [{ requirementId: reqId, result: "independent", observation: "Correct." }],
      nextTask: { ...task, id: "t2", contextKey: "new objects" },
    });
    expect(assisted.userMessage).toMatchObject({
      substantiveAttempt: true,
      assistance: [{ kind: "generated_answer", depth: "full", source: "production_dock" }],
    });
    expect(assisted.assistantMessage).toMatchObject({ evidence: "supported", assessments: [{ requirementId: reqId, result: "supported" }] });
    expect(assisted.session).toMatchObject({ independentSuccesses: 0, substantiveAttemptCount: 1 });

    await t.run((ctx) => ctx.db.patch(session._id, { turnCount: session.hardTurnLimit - 1 }));
    const atLimit = await learner.mutation(glInternal.appendTurn, {
      ...turnPayload(session._id, "segment-edge", session.hardTurnLimit - 1),
      challengeLevel: 2, evidence: "supported", completionProposal: "continue",
      assessments: [{ requirementId: reqId, result: "supported", observation: "After model." }],
      nextTask: { ...task, id: "t3", requirementIds: ["it.a1.nouns-and-articles.r3"], contextKey: "vowel objects" },
    });
    expect(atLimit.session).toMatchObject({ status: "active", turnCount: session.hardTurnLimit, completedAt: null });
  });

  it("gates lesson chapter progress and daily activity completion on a passing independent review", async () => {
    const req = lessonRequest();
    const { t, learner, session, learningProfileId } = await activeSession(req);
    const glInternal = internal.domains.guided_learning.interface;
    const activityId = await t.run(async (ctx) => {
      const now = Date.now();
      const planId = await ctx.db.insert("masteryPlans", {
        learningProfileId, language: "it", localDate: "2026-09-18", timeZone: "UTC", status: "active",
        policyVersion: "guided-learning-review-test", cycle: 0, swapUsed: false, supplementalAdded: false, createdAt: now, updatedAt: now,
      });
      const id = await ctx.db.insert("masteryMissions", {
        planId, learningProfileId, language: "it", ordinal: 0, cycle: 0, activityId: `guided:${req.target.id}:lesson`,
        family: "input", title: `Learn ${req.target.label}`, detail: req.target.outcome, reasonCode: "guided_learning_next_essential",
        status: "in_progress", availability: "coach_window", selectionScore: 1, createdAt: now, updatedAt: now,
        launch: { kind: "guided_learning", target: req.target, difficulty: "adaptive", selection: { mode: "lesson", topicId: req.target.id, practiceSlotId: null } },
      });
      await ctx.db.patch(session._id, { masteryMissionId: id, status: "reviewing", completedAt: now });
      return id;
    });

    const reopened = await learner.mutation(glInternal.finalizeReview, {
      sessionId: session._id,
      review: { score: null, verdict: "Serve ancora un esempio.", nextStep: "Prova ancora.", passed: false, kind: "lesson" },
      memoryUpdate: { coverageGain: 0, confidenceAdjustment: 0, evidence: [] },
    });
    expect(reopened).toMatchObject({ status: "active", phase: "use", nextGoal: "Prova ancora.", completedAt: null });
    expect(reopened?.review).toBeUndefined();
    expect(await t.run((ctx) => ctx.db.get(activityId))).toMatchObject({ status: "in_progress" });
    expect(await t.run((ctx) => ctx.db.query("activityEvidence").collect())).toHaveLength(0);

    await t.run((ctx) => ctx.db.patch(session._id, { status: "reviewing", completedAt: Date.now() }));
    await learner.mutation(glInternal.finalizeReview, {
      sessionId: session._id,
      review: { score: null, verdict: "Lezione completata.", nextStep: "Passa alla pratica.", passed: true, kind: "lesson" },
      memoryUpdate: { coverageGain: 0, confidenceAdjustment: 0, evidence: [] },
    });
    const progress = await t.run((ctx) => ctx.db.query("guidedLearningChapterProgress")
      .withIndex("by_learningProfileId_and_topicId", (q) => q.eq("learningProfileId", learningProfileId).eq("topicId", req.target.id))
      .unique());
    expect(progress).toMatchObject({ lessonSessionId: session._id, passedPracticeSlotIds: [] });
    expect(progress?.lessonCompletedAt).toBeTypeOf("number");
    expect(await t.run((ctx) => ctx.db.query("guidedLearningMemories").collect())).toHaveLength(0);
    expect(await t.run((ctx) => ctx.db.get(activityId))).toMatchObject({ status: "completed" });
    expect(await t.run((ctx) => ctx.db.query("activityEvidence").collect())).toMatchObject([
      { family: "input", launchKind: "guided_learning", sourceId: String(session._id) },
    ]);
  });

  it("writes lesson notes from the scheduled job, which has no signed-in learner", async () => {
    const { t, learner, session } = await activeSession(lessonRequest());
    await t.run((ctx) => ctx.db.patch(session._id, { status: "completed", completedAt: Date.now() }));
    await learner.mutation(internal.domains.guided_learning.interface.beginLessonNotes, { sessionId: session._id });
    await t.action(internal.domains.guided_learning.actions_interface.generateLessonNotesJob, { sessionId: session._id });
    expect(await learner.query(api.domains.guided_learning.interface.getLessonNotes, { sessionId: session._id }))
      .toMatchObject({ status: "ready", summary: "You matched articles to nouns." });
  });
});
