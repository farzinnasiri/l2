import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api, internal } from "../../_generated/api";
import schema from "../../schema";
import {
  GUIDED_LEARNING_HARD_TURN_LIMIT,
  GUIDED_LEARNING_MINIMUM_TURNS,
  applyGuidedLearningMemoryAdjustment,
  advanceIndependentEvidence,
  clampChallengeLevel,
  shouldCompleteGuidedLearning,
  guidedLearningTurnBudget,
} from "./policy";
import type { CoachProfile } from "../coaching/model_runtime";
import { buildGuidedLearningPrompt } from "../../platform/ai/guided_learning";
import type { LearningTarget } from "../../../shared/guided-learning/learning_target";

function customLearningTarget(label: string): LearningTarget {
  return {
    id: "custom",
    categoryId: "custom",
    label,
    outcome: `Use ${label} accurately and naturally across more than one real context.`,
    strategy: "communication",
  };
}
import { buildGuidedLearningReviewInstructions } from "./prompts/review.prompt";
import { findLanguageEssentialTopic, LANGUAGE_ESSENTIAL_TOPICS } from "./essentials_catalog";
import type { GuidedLearningRequest } from "../../../shared/guided-learning/model";
import {
  assertValidGuidedLearningTopic,
  guidedLearningTopicRequiresAudio,
  resolveGuidedLearningTopicEvidence,
} from "../../../shared/guided-learning/topic";
import { computePracticeReviewDecision } from "./scoped_review";

const modules = import.meta.glob("/convex/**/*.*s");

async function fixture() {
  const t = convexTest(schema, modules);
  const ids = await t.run(async (ctx) => {
    const now = Date.now();
    const userId = await ctx.db.insert("users", {
      tokenIdentifier: "test|guided-learning",
      clerkUserId: "guided-learning",
      role: "learner",
      createdAt: now,
      updatedAt: now,
    });
    const learningProfileId = await ctx.db.insert("learningProfiles", {
      userId,
      language: "it",
      setupStatus: "completed",
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.patch(userId, { activeLearningProfileId: learningProfileId });
    const otherUserId = await ctx.db.insert("users", {
      tokenIdentifier: "test|other-guided-learning",
      clerkUserId: "other-guided-learning",
      role: "learner",
      createdAt: now,
      updatedAt: now,
    });
    const otherLearningProfileId = await ctx.db.insert("learningProfiles", {
      userId: otherUserId,
      language: "it",
      setupStatus: "completed",
      createdAt: now,
      updatedAt: now,
    });
    return { learningProfileId, otherLearningProfileId };
  });
  return {
    t,
    learner: t.withIdentity({ tokenIdentifier: "test|guided-learning" }),
    other: t.withIdentity({ tokenIdentifier: "test|other-guided-learning" }),
    ...ids,
  };
}

async function activeSession(request?: GuidedLearningRequest) {
  const setup = await fixture();
  const base = await setup.learner.mutation(api.domains.coaching.interface.createGeneral, {
    learningProfileId: setup.learningProfileId,
  });
  if (!base.generalConversationId) throw new Error("Missing compatibility conversation");
  const created = await setup.learner.mutation(internal.domains.guided_learning.interface.create, {
    coachSessionId: base.id,
    request: request ?? {
      target: customLearningTarget("tell time naturally"),
      difficulty: "adaptive",
      language: "Italian",
    },
    clientRequestId: "guided-request",
  });
  if (!created.session?.coachSessionId) throw new Error("Missing guided learning session");
  const active = await setup.learner.mutation(internal.domains.guided_learning.interface.activate, {
    sessionId: created.session._id,
    message: "Che ore sono?",
    phase: "check",
    support: "medium",
    challengeLevel: 2,
    nextGoal: "Check time comprehension",
  });
  if (!active) throw new Error("Guided learning did not activate");
  return { ...setup, session: active, coachSessionId: created.session.coachSessionId };
}

describe("guided learning", () => {
  it("keeps the complete essentials catalog structurally valid", () => {
    expect(LANGUAGE_ESSENTIAL_TOPICS).toHaveLength(240);
    const topicIds = new Set<string>();
    const nestedIds = new Set<string>();
    for (const topic of LANGUAGE_ESSENTIAL_TOPICS) {
      expect(() => assertValidGuidedLearningTopic(topic)).not.toThrow();
      expect(topicIds.has(topic.id)).toBe(false);
      topicIds.add(topic.id);
      for (const id of [
        ...topic.requirements.map((item) => item.id),
        ...topic.practices.map((item) => item.id),
      ]) {
        expect(nestedIds.has(id)).toBe(false);
        nestedIds.add(id);
      }
    }
  });

  it("keeps challenge, evidence, and completion within deterministic bounds", () => {
    expect(clampChallengeLevel(2, 5)).toBe(3);
    expect(advanceIndependentEvidence({
      contextFamilies: ["transaction"],
      evidence: "independent",
      contextFamily: "travel",
    })).toEqual({ independentSuccesses: 2, independentContextFamilies: ["transaction", "travel"] });
    expect(shouldCompleteGuidedLearning({
      difficulty: "adaptive",
      nextTurnCount: GUIDED_LEARNING_MINIMUM_TURNS - 1,
      independentSuccesses: 2,
      modelCompleted: true,
    })).toBe(false);
    expect(shouldCompleteGuidedLearning({
      difficulty: "adaptive",
      nextTurnCount: GUIDED_LEARNING_MINIMUM_TURNS,
      independentSuccesses: 2,
      modelCompleted: true,
    })).toBe(true);
    expect(shouldCompleteGuidedLearning({
      difficulty: "challenge",
      nextTurnCount: GUIDED_LEARNING_HARD_TURN_LIMIT,
      independentSuccesses: 0,
      modelCompleted: false,
    })).toBe(true);
  });

  it("derives scoped turn budgets from requirement count without auto-completing", () => {
    expect(guidedLearningTurnBudget("lesson", 4)).toEqual({
      minimumAttempts: 12,
      softTarget: 24,
      initialSegmentAllowance: 48,
    });
    expect(guidedLearningTurnBudget("practice", 8)).toEqual({
      minimumAttempts: 10,
      softTarget: 20,
      initialSegmentAllowance: 40,
    });
  });

  it("marks sound chapters as requiring real audio evidence", () => {
    const topic = findLanguageEssentialTopic("it.a1.sounds-and-spelling");
    if (!topic) throw new Error("Missing sound chapter seed");
    expect(guidedLearningTopicRequiresAudio(topic.id)).toBe(true);
    expect(resolveGuidedLearningTopicEvidence(topic).requirements.every(
      (requirement) => requirement.evidenceMode === "speech",
    )).toBe(true);
  });

  it("applies the practice pass boundary and caps scores without required evidence", () => {
    const base = {
      assessable: true,
      minimumAttemptsMet: true,
      scopeAttempted: true,
      endedEarly: false,
      evidenceSufficient: true,
      everyRequirementIndependent: true,
      distinctTransferTurns: true,
      requiredModalitiesAvailable: true,
    } as const;
    const components = (score: number) => ({
      targetControl: Math.min(4, score),
      communicativeOutcome: Math.min(3, Math.max(0, score - 4)),
      independentUse: Math.min(2, Math.max(0, score - 7)),
      transfer: Math.min(1, Math.max(0, score - 9)),
    });
    expect(computePracticeReviewDecision({ ...base, components: components(6) }))
      .toEqual({ score: 6, passed: false });
    for (const score of [7, 8, 9, 10]) {
      expect(computePracticeReviewDecision({ ...base, components: components(score) }))
        .toEqual({ score, passed: true });
    }
    expect(computePracticeReviewDecision({
      ...base,
      evidenceSufficient: false,
      components: components(10),
    })).toEqual({ score: 6, passed: false });
    expect(computePracticeReviewDecision({ ...base, assessable: false, components: null }))
      .toEqual({ score: null, passed: false });
  });

  it("keeps coverage monotonic while allowing confidence to move both ways", () => {
    expect(applyGuidedLearningMemoryAdjustment({
      previousCoverage: 0,
      previousConfidence: 0,
      coverageGain: 0.3,
      confidenceAdjustment: 1,
    })).toMatchObject({ coverage: 0.3, confidence: 0.99, confidenceAdjustment: 0.99 });
    expect(applyGuidedLearningMemoryAdjustment({
      previousCoverage: 0.3,
      previousConfidence: 0.99,
      coverageGain: 0.25,
      confidenceAdjustment: -0.1,
    })).toMatchObject({ coverage: 0.55, confidence: 0.89 });
    expect(applyGuidedLearningMemoryAdjustment({
      previousCoverage: 0.9,
      previousConfidence: 0.2,
      coverageGain: 0.4,
      confidenceAdjustment: 1,
    })).toMatchObject({ coverage: 1, confidence: 1, confidenceAdjustment: 0.99 });
  });

  it("gives the reviewer whole-target memory and gives the next session prior evidence", () => {
    const target = customLearningTarget("Say two-digit numbers");
    const memory = {
      coverage: 0.3,
      confidence: 1,
      evidence: ["Independently said 27, 73, and 91 in Italian."],
    };
    const reviewInstructions = buildGuidedLearningReviewInstructions({
      target,
      learningLanguageName: "Italian",
      proficiencyLevel: 3,
      existingMemory: memory,
    });
    expect(reviewInstructions).toContain("Coverage estimate: 30%");
    expect(reviewInstructions).toContain("Confidence estimate: 100%");
    expect(reviewInstructions).toContain("portion of the ENTIRE selected target");
    expect(reviewInstructions).toContain("Bayesian-style update");
    expect(reviewInstructions).toContain("strictly greater than -1 and strictly less than 1");
    expect(reviewInstructions).toContain("verdict is one short, warm sentence in Italian");
    expect(reviewInstructions).toContain("nextStep is one short practical sentence in Italian");
    expect(reviewInstructions).toContain("The interface provides translation separately");

    const teachingPrompt = buildGuidedLearningPrompt({
      profile: {} as CoachProfile,
      request: { target, difficulty: "adaptive", language: "Italian" },
      phase: "check",
      support: "medium",
      challengeLevel: 2,
      turnCount: 0,
      independentSuccesses: 0,
      history: [],
      userMessage: "Begin.",
      memory,
    });
    expect(teachingPrompt).toContain("Estimated accumulated coverage: 30%");
    expect(teachingPrompt).toContain("Independently said 27, 73, and 91 in Italian.");
    expect(teachingPrompt).toContain("make the session additive");
  });

  it("owns a specialized coach session and hides it from another learner", async () => {
    const { learner, other, session, coachSessionId } = await activeSession();
    await expect(learner.query(api.domains.guided_learning.interface.getForCoachSession, { coachSessionId }))
      .resolves.toMatchObject({ _id: session._id, status: "active" });
    await expect(other.query(api.domains.guided_learning.interface.get, { sessionId: session._id })).resolves.toBeNull();
    await expect(other.query(api.domains.guided_learning.interface.listMessages, { sessionId: session._id }))
      .rejects.toThrow("Learning session not found");
  });

  it("persists an idempotent turn and advances independent evidence", async () => {
    const { learner, session, coachSessionId } = await activeSession();
    const args = {
      sessionId: session._id,
      clientTurnId: "guided-turn",
      expectedTurnCount: 0,
      userContent: "Sono le tre.",
      assistantContent: "Esatto. E adesso: 4:30?",
      phase: "use" as const,
      support: "medium" as const,
      challengeLevel: 5,
      evidence: "independent" as const,
      evidenceObservation: "Produced the time independently",
      evidenceContextKey: "train departure",
      evidenceContextFamily: "travel" as const,
      nextGoal: "Use a second context",
      modelCompleted: false,
    };
    const first = await learner.mutation(internal.domains.guided_learning.interface.appendTurn, args);
    const second = await learner.mutation(internal.domains.guided_learning.interface.appendTurn, args);
    const messages = await learner.query(api.domains.guided_learning.interface.listMessages, { sessionId: session._id });
    const coachSession = await learner.query(api.domains.coaching.interface.get, {
      coachSessionId,
      learningProfileId: session.learningProfileId,
    });

    expect(second.userMessage?._id).toBe(first.userMessage?._id);
    expect(messages).toHaveLength(3);
    expect(first.session).toMatchObject({ turnCount: 1, challengeLevel: 3, independentSuccesses: 1 });
    expect(coachSession).toMatchObject({ mode: "guided_learning", turnCount: 1, status: "active" });
  });

  it("persists Production Dock provenance and does not count assisted work as independent", async () => {
    const topic = findLanguageEssentialTopic("it.a1.nouns-and-articles");
    if (!topic) throw new Error("Missing chapter seed");
    const { t, learner, session } = await activeSession({
      target: { id: topic.id, categoryId: "language_essentials", label: topic.title, outcome: topic.outcome, strategy: "systems" },
      difficulty: "adaptive", language: "Italian", mode: "lesson", topic, practiceSlotId: null, attemptNumber: 1,
    });
    await t.run(async (ctx) => {
      const opening = await ctx.db.query("guidedLearningMessages")
        .withIndex("by_guidedLearningSessionId_and_sequence", (q) => q.eq("guidedLearningSessionId", session._id))
        .first();
      if (!opening) throw new Error("Missing opening task");
      await ctx.db.patch(opening._id, {
        nextTask: {
          id: "opening-nouns",
          instruction: "Choose the correct articles.",
          requirementIds: ["it.a1.nouns-and-articles.r1"],
          contextKey: "identify objects",
          contextFamily: "other",
          answerRevealing: false,
        },
      });
    });
    const result = await learner.mutation(internal.domains.guided_learning.interface.appendTurn, {
      sessionId: session._id,
      clientTurnId: "assisted-turn",
      expectedTurnCount: 0,
      userContent: "La mano e il problema.",
      assistantContent: "Now try two different nouns.",
      phase: "try",
      support: "low",
      challengeLevel: 2,
      evidence: "independent",
      evidenceObservation: "Used two article and noun pairs.",
      evidenceContextKey: "identify objects",
      evidenceContextFamily: "other",
      nextGoal: "Test the same distinction without a model.",
      modelCompleted: false,
      completionProposal: "continue",
      inputMode: "text",
      assistance: [{ kind: "generated_answer", depth: "full", source: "production_dock" }],
      audioEvidence: [],
      assessments: [{
        requirementId: "it.a1.nouns-and-articles.r1",
        result: "independent",
        observation: "Used the pairs correctly.",
      }],
      nextTask: {
        id: "fresh-nouns",
        instruction: "Choose articles for two new nouns.",
        requirementIds: ["it.a1.nouns-and-articles.r1"],
        contextKey: "identify new objects",
        contextFamily: "other",
        answerRevealing: false,
      },
    });
    expect(result.userMessage).toMatchObject({
      substantiveAttempt: true,
      assistance: [{ kind: "generated_answer", depth: "full", source: "production_dock" }],
    });
    expect(result.assistantMessage).toMatchObject({
      evidence: "supported",
      assessments: [{ requirementId: "it.a1.nouns-and-articles.r1", result: "supported" }],
    });
    expect(result.session).toMatchObject({ independentSuccesses: 0, substantiveAttemptCount: 1 });
  });

  it("pauses, resumes, and explicitly ends the old attempt when starting over", async () => {
    const topic = findLanguageEssentialTopic("it.a1.nouns-and-articles");
    if (!topic) throw new Error("Missing chapter seed");
    const { learner, session } = await activeSession({
      target: { id: topic.id, categoryId: "language_essentials", label: topic.title, outcome: topic.outcome, strategy: "systems" },
      difficulty: "adaptive", language: "Italian", mode: "lesson", topic, practiceSlotId: null, attemptNumber: 1,
    });
    const paused = await learner.mutation(api.domains.guided_learning.interface.pause, { sessionId: session._id });
    expect(paused).toMatchObject({ status: "paused", segmentNumber: 1 });
    const resumed = await learner.mutation(api.domains.guided_learning.interface.resume, { sessionId: session._id });
    expect(resumed).toMatchObject({ status: "active", segmentNumber: 2, segmentTurnCount: 0 });
    const ended = await learner.mutation(api.domains.guided_learning.interface.startOver, { sessionId: session._id });
    expect(ended).toMatchObject({
      status: "ended_incomplete",
      endedEarly: true,
      completionReason: "learner_ended",
    });
  });

  it("completes both the guided workflow and coach session at the hard limit", async () => {
    const { t, learner, session, coachSessionId } = await activeSession();
    await t.run(async (ctx) => ctx.db.patch(session._id, { turnCount: GUIDED_LEARNING_HARD_TURN_LIMIT - 1 }));
    const completed = await learner.mutation(internal.domains.guided_learning.interface.appendTurn, {
      sessionId: session._id,
      clientTurnId: "final-turn",
      expectedTurnCount: GUIDED_LEARNING_HARD_TURN_LIMIT - 1,
      userContent: "Sono le cinque.",
      assistantContent: "Ora sai comunicare l'ora in contesti diversi.",
      phase: "use",
      support: "low",
      challengeLevel: 2,
      evidence: "supported",
      evidenceObservation: "Completed with support",
      evidenceContextKey: "appointment",
      evidenceContextFamily: "schedule",
      nextGoal: "Reuse later",
      modelCompleted: false,
    });
    const coachSession = await learner.query(api.domains.coaching.interface.get, {
      coachSessionId,
      learningProfileId: session.learningProfileId,
    });
    expect(completed.session).toMatchObject({ status: "completed", phase: "takeaway" });
    expect(coachSession).toMatchObject({ status: "completed", turnCount: GUIDED_LEARNING_HARD_TURN_LIMIT });
  });

  it("can finish an active session early without adding a synthetic final turn", async () => {
    const { learner, session, coachSessionId } = await activeSession();
    const finished = await learner.mutation(api.domains.guided_learning.interface.finish, {
      sessionId: session._id,
    });
    const coachSession = await learner.query(api.domains.coaching.interface.get, {
      coachSessionId,
      learningProfileId: session.learningProfileId,
    });
    const messages = await learner.query(api.domains.guided_learning.interface.listMessages, {
      sessionId: session._id,
    });
    expect(finished).toMatchObject({ status: "completed", phase: "takeaway", turnCount: 0 });
    expect(coachSession).toMatchObject({ status: "completed", turnCount: 0 });
    expect(messages).toHaveLength(1);
  });

  it("finalizes one compact review and atomically creates cumulative target memory", async () => {
    const { t, learner, session } = await activeSession();
    await t.run(async (ctx) => ctx.db.patch(session._id, {
      status: "completed",
      independentSuccesses: 2,
      independentContextFamilies: ["transaction", "travel"],
      completedAt: Date.now(),
    }));
    const firstClaim = await learner.mutation(internal.domains.guided_learning.interface.beginReview, {
      sessionId: session._id,
    });
    const secondClaim = await learner.mutation(internal.domains.guided_learning.interface.beginReview, {
      sessionId: session._id,
    });
    expect(firstClaim.shouldGenerate).toBe(true);
    expect(secondClaim.shouldGenerate).toBe(false);

    const review = {
        score: 9,
        verdict: "You used several time forms independently.",
        nextStep: "Test less familiar evening times next.",
      } as const;
    const memoryUpdate: {
      coverageGain: number;
      confidenceAdjustment: number;
      evidence: string[];
    } = {
      coverageGain: 0.3,
      confidenceAdjustment: 0.9,
      evidence: ["Independently produced whole and half-hour times."],
    };
    const finalized = await learner.mutation(internal.domains.guided_learning.interface.finalizeReview, {
      sessionId: session._id,
      review,
      memoryUpdate,
    });
    await learner.mutation(internal.domains.guided_learning.interface.finalizeReview, {
      sessionId: session._id,
      review,
      memoryUpdate,
    });
    const memory = await t.run(async (ctx) => ctx.db.query("guidedLearningMemories").collect());
    expect(finalized?.review).toMatchObject({
      score: 9,
      verdict: "You used several time forms independently.",
    });
    expect(memory).toHaveLength(1);
    expect(memory[0]).toMatchObject({
      targetKey: "custom:tell-time-naturally",
      sessionCount: 1,
      coverage: 0.3,
      confidence: 0.9,
      latestCoverageGain: 0.3,
      latestConfidenceAdjustment: 0.9,
    });
    expect(memory[0].evidence).toMatchObject([
      { text: "Independently produced whole and half-hour times.", sourceSessionId: session._id },
    ]);
  });

  it("records lesson completion and unlocks one chapter practice slot only after a passing review", async () => {
    const topic = findLanguageEssentialTopic("it.a1.nouns-and-articles");
    if (!topic) throw new Error("Missing chapter seed");
    const request: GuidedLearningRequest = {
      target: { id: topic.id, categoryId: "language_essentials", label: topic.title, outcome: topic.outcome, strategy: "systems" },
      difficulty: "adaptive",
      language: "Italian",
      mode: "lesson",
      topic,
      practiceSlotId: null,
      attemptNumber: 1,
    };
    const { t, learner, session, learningProfileId } = await activeSession(request);
    await t.run(async (ctx) => ctx.db.patch(session._id, { status: "completed", completedAt: Date.now() }));
    await learner.mutation(internal.domains.guided_learning.interface.finalizeReview, {
      sessionId: session._id,
      review: { score: null, verdict: "Lezione completata.", nextStep: "Prova il primo esercizio.", passed: true, kind: "lesson" },
      memoryUpdate: { coverageGain: 0, confidenceAdjustment: 0, evidence: ["Lesson readiness reviewed."] },
    });
    const progress = await t.run(async (ctx) => ctx.db.query("guidedLearningChapterProgress")
      .withIndex("by_learningProfileId_and_topicId", (q) => q.eq("learningProfileId", learningProfileId).eq("topicId", topic.id))
      .unique());
    expect(progress).toMatchObject({ lessonSessionId: session._id, passedPracticeSlotIds: [] });
    expect(progress?.lessonCompletedAt).toBeTypeOf("number");
    expect(await t.run(async (ctx) => ctx.db.query("guidedLearningMemories").collect())).toHaveLength(0);
  });

  it("assigns attempt numbers from durable chapter progress", async () => {
    const topic = findLanguageEssentialTopic("it.a1.nouns-and-articles");
    if (!topic) throw new Error("Missing chapter seed");
    const setup = await fixture();
    const base = await setup.learner.mutation(api.domains.coaching.interface.createGeneral, {
      learningProfileId: setup.learningProfileId,
    });
    const request: GuidedLearningRequest = {
      target: { id: topic.id, categoryId: "language_essentials", label: topic.title, outcome: topic.outcome, strategy: "systems" },
      difficulty: "adaptive",
      language: "Italian",
      mode: "lesson",
      topic,
      practiceSlotId: null,
    };
    const first = await setup.learner.mutation(internal.domains.guided_learning.interface.create, {
      coachSessionId: base.id,
      request,
      clientRequestId: "lesson-attempt-1",
    });
    const second = await setup.learner.mutation(internal.domains.guided_learning.interface.create, {
      coachSessionId: base.id,
      request,
      clientRequestId: "lesson-attempt-2",
    });
    expect(first.session?.request.attemptNumber).toBe(1);
    expect(second.session?.request.attemptNumber).toBe(2);
    const progress = await setup.t.run(async (ctx) => ctx.db
      .query("guidedLearningChapterProgress")
      .withIndex("by_learningProfileId_and_topicId", (q) => q
        .eq("learningProfileId", setup.learningProfileId)
        .eq("topicId", topic.id))
      .unique());
    expect(progress?.attemptCounts).toContainEqual({ sessionKey: "lesson", count: 2 });
  });

  it("keeps a lesson open when the independent reviewer finds missing evidence", async () => {
    const topic = findLanguageEssentialTopic("it.a1.nouns-and-articles");
    if (!topic) throw new Error("Missing chapter seed");
    const { t, learner, session } = await activeSession({
      target: { id: topic.id, categoryId: "language_essentials", label: topic.title, outcome: topic.outcome, strategy: "systems" },
      difficulty: "adaptive", language: "Italian", mode: "lesson", topic, practiceSlotId: null, attemptNumber: 1,
    });
    await t.run(async (ctx) => ctx.db.patch(session._id, { status: "completed", completedAt: Date.now() }));
    const reopened = await learner.mutation(internal.domains.guided_learning.interface.finalizeReview, {
      sessionId: session._id,
      review: { score: null, verdict: "Serve ancora un esempio.", nextStep: "Prova con un oggetto nuovo.", passed: false, kind: "lesson" },
      memoryUpdate: { coverageGain: 0, confidenceAdjustment: 0, evidence: ["One requirement remains."] },
    });
    expect(reopened).toMatchObject({ status: "active", phase: "use", nextGoal: "Prova con un oggetto nuovo.", completedAt: null });
    expect(reopened?.review).toBeUndefined();
  });

  it("does not complete the daily activity until the independent review passes", async () => {
    const topic = findLanguageEssentialTopic("it.a1.nouns-and-articles");
    if (!topic) throw new Error("Missing chapter seed");
    const { t, learner, session, learningProfileId } = await activeSession({
      target: { id: topic.id, categoryId: "language_essentials", label: topic.title, outcome: topic.outcome, strategy: "systems" },
      difficulty: "adaptive", language: "Italian", mode: "lesson", topic, practiceSlotId: null, attemptNumber: 1,
    });
    const activityId = await t.run(async (ctx) => {
      const profile = await ctx.db.get(learningProfileId);
      if (!profile) throw new Error("Missing learning profile");
      const now = Date.now();
      const planId = await ctx.db.insert("masteryPlans", {
        learningProfileId,
        language: profile.language,
        localDate: "2026-09-18",
        timeZone: "UTC",
        status: "active",
        policyVersion: "guided-learning-review-test",
        cycle: 0,
        swapUsed: false,
        supplementalAdded: false,
        createdAt: now,
        updatedAt: now,
      });
      const id = await ctx.db.insert("masteryMissions", {
        planId,
        learningProfileId,
        language: profile.language,
        ordinal: 0,
        cycle: 0,
        activityId: `guided:${topic.id}:lesson`,
        family: "input",
        title: `Learn ${topic.title}`,
        detail: topic.outcome,
        reasonCode: "guided_learning_next_essential",
        status: "in_progress",
        launch: {
          kind: "guided_learning",
          target: { id: topic.id, categoryId: "language_essentials", label: topic.title, outcome: topic.outcome, strategy: "systems" },
          difficulty: "adaptive",
          selection: { mode: "lesson", topicId: topic.id, practiceSlotId: null },
        },
        availability: "coach_window",
        selectionScore: 1,
        createdAt: now,
        updatedAt: now,
      });
      await ctx.db.patch(session._id, {
        masteryMissionId: id,
        status: "reviewing",
        completedAt: now,
      });
      return id;
    });

    await learner.mutation(internal.domains.guided_learning.interface.finalizeReview, {
      sessionId: session._id,
      review: { score: null, verdict: "Serve ancora un esempio.", nextStep: "Prova ancora.", passed: false, kind: "lesson" },
      memoryUpdate: { coverageGain: 0, confidenceAdjustment: 0, evidence: [] },
    });
    expect(await t.run(async (ctx) => ctx.db.get(activityId))).toMatchObject({
      status: "in_progress",
    });
    expect(await t.run(async (ctx) => ctx.db.query("activityEvidence").collect())).toHaveLength(0);

    await t.run(async (ctx) => ctx.db.patch(session._id, {
      status: "reviewing",
      completedAt: Date.now(),
    }));
    await learner.mutation(internal.domains.guided_learning.interface.finalizeReview, {
      sessionId: session._id,
      review: { score: null, verdict: "Lezione completata.", nextStep: "Passa alla pratica.", passed: true, kind: "lesson" },
      memoryUpdate: { coverageGain: 0, confidenceAdjustment: 0, evidence: [] },
    });
    expect(await t.run(async (ctx) => ctx.db.get(activityId))).toMatchObject({
      status: "completed",
    });
    expect(await t.run(async (ctx) => ctx.db.query("activityEvidence").collect())).toMatchObject([
      { family: "input", launchKind: "guided_learning", sourceId: String(session._id) },
    ]);
  });

  it("does not turn a scoped lesson segment limit into false completion", async () => {
    const topic = findLanguageEssentialTopic("it.a1.nouns-and-articles");
    if (!topic) throw new Error("Missing chapter seed");
    const { t, learner, session } = await activeSession({
      target: { id: topic.id, categoryId: "language_essentials", label: topic.title, outcome: topic.outcome, strategy: "systems" },
      difficulty: "adaptive", language: "Italian", mode: "lesson", topic, practiceSlotId: null, attemptNumber: 1,
    });
    await t.run(async (ctx) => ctx.db.patch(session._id, {
      turnCount: session.hardTurnLimit - 1,
    }));
    const result = await learner.mutation(internal.domains.guided_learning.interface.appendTurn, {
      sessionId: session._id,
      clientTurnId: "segment-edge",
      expectedTurnCount: session.hardTurnLimit - 1,
      userContent: "La mano, il problema.",
      assistantContent: "Bene. Continuiamo con gli articoli davanti a vocale.",
      phase: "use",
      support: "medium",
      challengeLevel: 2,
      evidence: "supported",
      evidenceObservation: "One part remains supported.",
      evidenceContextKey: "identify objects",
      evidenceContextFamily: "other",
      nextGoal: "Test articles before vowels.",
      modelCompleted: false,
      completionProposal: "continue",
      assessments: [{
        requirementId: "it.a1.nouns-and-articles.r1",
        result: "supported",
        observation: "Used two noun and article pairs after a model.",
      }],
      nextTask: {
        id: "articles-vowels",
        instruction: "Name two things that begin with a vowel.",
        requirementIds: ["it.a1.nouns-and-articles.r3"],
        contextKey: "identify vowel objects",
        contextFamily: "other",
        answerRevealing: false,
      },
    });
    expect(result.session).toMatchObject({
      status: "active",
      turnCount: session.hardTurnLimit,
      completedAt: null,
    });
  });
});
