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
} from "../../../src/domains/guided-learning/policy";
import { customLearningTarget } from "../../../src/domains/guided-learning/learning-target-catalog";
import type { CoachProfile } from "../../../src/domains/coaching/model-runtime";
import { buildGuidedLearningPrompt } from "../../platform/ai/guided_learning";
import { buildGuidedLearningReviewInstructions } from "./prompts/review.prompt";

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

async function activeSession() {
  const setup = await fixture();
  const base = await setup.learner.mutation(api.domains.coaching.interface.createGeneral, {
    learningProfileId: setup.learningProfileId,
  });
  if (!base.generalConversationId) throw new Error("Missing compatibility conversation");
  const created = await setup.learner.mutation(internal.domains.guided_learning.interface.create, {
    coachSessionId: base.id,
    request: {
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
});
