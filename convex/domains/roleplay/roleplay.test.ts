import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api, internal } from "../../_generated/api";
import type { Id } from "../../_generated/dataModel";
import schema from "../../schema";
import { calculateRoleplayReviewScore, canTransitionRoleplay } from "../../../src/domains/roleplay/policy";
import { roleplayScenarioSchema } from "../../platform/ai/roleplay_scenario";

const modules = import.meta.glob("/convex/**/*.*s");

const validScenario = {
  title: "A real scene",
  setting: "A shop at noon",
  participantRole: "Customer",
  worldContext: "The shop is closing soon.",
  participantContext: "You need one item.",
  relationshipContext: "You are strangers.",
  stakes: "You leave without it.",
  objective: "Buy the item",
  pressure: "realistic" as const,
  castMode: "one" as const,
  characters: [{
    id: "clerk",
    name: "Marta",
    role: "Clerk",
    personality: "Direct",
    privateContext: "Busy",
    motivation: "Close the sale",
    relationshipToParticipant: "Customer",
    conversationalHabits: "Short replies",
    bigFive: { openness: 3, conscientiousness: 4, extraversion: 3, agreeableness: 4, neuroticism: 2 },
    speakingStyle: "Brief",
  }],
  scenes: [0, 1].map((index) => ({
    index,
    title: `Scene ${index}`,
    objective: "Continue",
    setup: "At the counter",
    setupTranslation: "At the counter",
    successCriteria: ["Respond"],
  })),
  keyPhrases: ["Buongiorno", "Vorrei questo", "Grazie"],
  opener: { speakerName: "Marta", content: "Buongiorno", translation: "Hello" },
  maxTurns: 8,
  turnTimeLimitSeconds: 45,
};

async function activeRoleplay() {
  const t = convexTest(schema, modules);
  const ids = await t.run(async (ctx) => {
    const now = Date.now();
    const userId = await ctx.db.insert("users", {
      role: "learner",
      tokenIdentifier: "test|roleplay",
      clerkUserId: "roleplay",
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
      role: "learner",
      tokenIdentifier: "test|other-roleplay",
      clerkUserId: "other-roleplay",
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.insert("learningProfiles", {
      userId: otherUserId,
      language: "it",
      setupStatus: "completed",
      createdAt: now,
      updatedAt: now,
    });
    const generalConversationId = await ctx.db.insert("chatSessions", {
      learningProfileId,
      turnCount: 0,
      createdAt: now,
      updatedAt: now,
    });
    const roleplaySessionId = await ctx.db.insert("roleplaySessions", {
      learningProfileId,
      chatSessionId: generalConversationId,
      status: "active",
      request: {
        situation: "Buy a ticket",
        pressure: "realistic",
        castMode: "one",
        language: "Italian",
      },
      scenario: validScenario,
      currentSceneIndex: 0,
      turnCount: 0,
      maxTurns: 8,
      createdAt: now,
      updatedAt: now,
      startedAt: now,
      completedAt: null,
    });
    const coachSessionId = await ctx.db.insert("coachSessions", {
      learningProfileId,
      mode: "roleplay",
      historyVisible: true,
      generalConversationId: generalConversationId,
      roleplaySessionId,
      status: "active",
      turnCount: 0,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.patch(roleplaySessionId, { coachSessionId });
    return { learningProfileId, roleplaySessionId, coachSessionId };
  });
  return {
    t,
    learner: t.withIdentity({ tokenIdentifier: "test|roleplay" }),
    other: t.withIdentity({ tokenIdentifier: "test|other-roleplay" }),
    ...ids,
  };
}

function turn(roleplaySessionId: Id<"roleplaySessions">, clientTurnId: string, expectedTurnCount: number) {
  return {
    id: roleplaySessionId,
    clientTurnId,
    expectedTurnCount,
    userContent: "Un biglietto, per favore.",
    npcMessages: [{ speakerName: "Clerk", content: "Certo.", translation: "Certainly." }],
    nextSceneIndex: 0,
    completed: false,
  };
}

describe("roleplay", () => {
  it("enforces lifecycle, review scoring, and scenario bounds", () => {
    expect(canTransitionRoleplay("draft", "ready")).toBe(true);
    expect(canTransitionRoleplay("active", "completed")).toBe(true);
    expect(canTransitionRoleplay("completed", "active")).toBe(false);
    expect(calculateRoleplayReviewScore([{ score: 6 }, { score: 7 }, { score: 8 }])).toBe(7);
    expect(() => calculateRoleplayReviewScore([{ score: 6 }])).toThrow();
    expect(roleplayScenarioSchema.safeParse(validScenario).success).toBe(true);
    expect(roleplayScenarioSchema.safeParse({ ...validScenario, maxTurns: 40 }).success).toBe(false);
    expect(roleplayScenarioSchema.safeParse({
      ...validScenario,
      scenes: validScenario.scenes.map((scene, index) => ({ ...scene, index: index + 1 })),
    }).success).toBe(false);
  });

  it("deduplicates a client turn and rejects a different stale turn", async () => {
    const { learner, learningProfileId, roleplaySessionId, coachSessionId } = await activeRoleplay();
    const args = turn(roleplaySessionId, "turn-1", 0);
    const first = await learner.mutation(internal.domains.roleplay.interface.appendTurn, args);
    const second = await learner.mutation(internal.domains.roleplay.interface.appendTurn, args);
    const messages = await learner.query(api.domains.roleplay.interface.listMessages, { roleplaySessionId });
    const coachSession = await learner.query(api.domains.coaching.interface.get, { coachSessionId, learningProfileId });

    expect(second.messages[0]?._id).toBe(first.messages[0]?._id);
    expect(messages).toHaveLength(2);
    expect(coachSession).toMatchObject({ mode: "roleplay", turnCount: 1, status: "active" });
    await expect(learner.mutation(internal.domains.roleplay.interface.appendTurn, turn(roleplaySessionId, "turn-2", 0)))
      .rejects.toThrow("ROLEPLAY_TURN_CONFLICT");
  });

  it("completes the parent coach session at the roleplay hard cap", async () => {
    const { t, learner, learningProfileId, roleplaySessionId, coachSessionId } = await activeRoleplay();
    await t.run(async (ctx) => ctx.db.patch(roleplaySessionId, { turnCount: 7 }));
    const completed = await learner.mutation(internal.domains.roleplay.interface.appendTurn, {
      ...turn(roleplaySessionId, "final", 7),
      completed: true,
    });
    const coachSession = await learner.query(api.domains.coaching.interface.get, { coachSessionId, learningProfileId });
    expect(completed.session).toMatchObject({ status: "completed", turnCount: 8 });
    expect(coachSession).toMatchObject({ status: "completed", turnCount: 8 });
  });

  it("enforces ownership and gives review generation one active lease", async () => {
    const { t, learner, other, roleplaySessionId, coachSessionId } = await activeRoleplay();
    const createArgs = {
      coachSessionId,
      request: {
        situation: "Ask for a refund",
        pressure: "realistic" as const,
        castMode: "one" as const,
        language: "Italian",
      },
      clientRequestId: "stable-roleplay-request",
    };
    const created = await learner.mutation(internal.domains.roleplay.interface.createPending, createArgs);
    const repeated = await learner.mutation(internal.domains.roleplay.interface.createPending, createArgs);
    expect(repeated.item?._id).toBe(created.item?._id);
    expect(created.item?.coachSessionId).toBeTruthy();
    await expect(other.query(api.domains.roleplay.interface.get, { roleplaySessionId })).resolves.toBeNull();
    await expect(other.query(api.domains.roleplay.interface.listMessages, { roleplaySessionId })).rejects.toThrow("Roleplay not found");
    await t.run(async (ctx) => ctx.db.patch(roleplaySessionId, { status: "completed", completedAt: Date.now() }));
    const first = await learner.mutation(internal.domains.roleplay.interface.beginReview, { id: roleplaySessionId });
    const second = await learner.mutation(internal.domains.roleplay.interface.beginReview, { id: roleplaySessionId });
    expect(first.shouldGenerate).toBe(true);
    expect(second.shouldGenerate).toBe(false);
  });
});
