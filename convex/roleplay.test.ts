import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { internal } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob("./**/*.*s");

async function activeRoleplay() {
  const t = convexTest(schema, modules);
  const identity = {
    subject: "test-user",
    tokenIdentifier: "test|roleplay",
  };
  const ids = await t.run(async (ctx) => {
    const now = Date.now();
    const userId = await ctx.db.insert("users", {
      role: "learner",
      tokenIdentifier: identity.tokenIdentifier,
      clerkUserId: identity.subject,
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
    const chatSessionId = await ctx.db.insert("chatSessions", {
      learningProfileId,
      turnCount: 0,
      createdAt: now,
      updatedAt: now,
    });
    const roleplaySessionId = await ctx.db.insert("roleplaySessions", {
      learningProfileId,
      chatSessionId,
      status: "active",
      request: {
        situation: "Buy a ticket",
        pressure: "realistic",
        castMode: "one",
        language: "Italian",
      },
      currentSceneIndex: 0,
      turnCount: 0,
      maxTurns: 8,
      createdAt: now,
      updatedAt: now,
      startedAt: now,
      completedAt: null,
    });
    return { roleplaySessionId };
  });
  return { t: t.withIdentity(identity), ...ids };
}

describe("roleplay persistence", () => {
  it("deduplicates a client turn and rejects a different stale turn", async () => {
    const { t, roleplaySessionId } = await activeRoleplay();
    const turn = {
      id: roleplaySessionId,
      clientTurnId: "turn-1",
      expectedTurnCount: 0,
      userContent: "Un biglietto, per favore.",
      npcMessages: [{ speakerName: "Clerk", content: "Certo.", translation: "Certainly." }],
      nextSceneIndex: 0,
      completed: false,
    };

    await t.mutation(internal.roleplay.appendTurn, turn);
    await t.mutation(internal.roleplay.appendTurn, turn);

    const messages = await t.run(async (ctx) => ctx.db.query("roleplayMessages").collect());
    expect(messages).toHaveLength(2);
    await expect(t.mutation(internal.roleplay.appendTurn, {
      ...turn,
      clientTurnId: "turn-2",
    })).rejects.toThrow("ROLEPLAY_TURN_CONFLICT");
  });

  it("allows only one review generator to claim a completed session", async () => {
    const { t, roleplaySessionId } = await activeRoleplay();
    await t.run(async (ctx) => {
      await ctx.db.patch(roleplaySessionId, { status: "completed", completedAt: Date.now() });
    });

    const first = await t.mutation(internal.roleplay.beginReview, { id: roleplaySessionId });
    const second = await t.mutation(internal.roleplay.beginReview, { id: roleplaySessionId });
    expect(first.shouldGenerate).toBe(true);
    expect(second.shouldGenerate).toBe(false);
  });
});
