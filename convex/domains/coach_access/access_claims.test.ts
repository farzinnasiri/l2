import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { internal } from "../../_generated/api";
import schema from "../../schema";
import { SAFE_COACH_POLICY } from "../../../src/domains/coach-access/policy";

const modules = import.meta.glob("/convex/**/*.*s");

async function account(role: "learner" | "admin" = "learner") {
  const t = convexTest(schema, modules);
  const identity = { subject: `coach-${role}`, tokenIdentifier: `test|coach-${role}` };
  const ids = await t.run(async (ctx) => {
    const now = Date.now();
    const userId = await ctx.db.insert("users", {
      tokenIdentifier: identity.tokenIdentifier,
      clerkUserId: identity.subject,
      role,
      createdAt: now,
      updatedAt: now,
    });
    const learningProfileId = await ctx.db.insert("learningProfiles", { userId, language: "it", setupStatus: "completed", proficiency: 2, createdAt: now, updatedAt: now });
    await ctx.db.patch(userId, { activeLearningProfileId: learningProfileId });
    const definitionId = await ctx.db.insert("coachPolicyDefinitions", { policyKey: "base", version: 1, status: "active", settings: SAFE_COACH_POLICY, activatedAt: now, createdAt: now, updatedAt: now });
    await ctx.db.insert("coachPolicyHeads", { policyKey: "base", activeDefinitionId: definitionId, version: 1, updatedAt: now });
    const planDefinitionId = await ctx.db.insert("accessPlanDefinitions", { planKey: "base", version: 1, status: "active", coachPolicyKey: "base", activatedAt: now, createdAt: now, updatedAt: now });
    await ctx.db.insert("accessPlanHeads", { planKey: "base", activeDefinitionId: planDefinitionId, version: 1, updatedAt: now });
    await ctx.db.insert("userPlanAssignments", { userId, planKey: "base", source: "default", assignedAt: now, updatedAt: now });
    await ctx.db.insert("coachEntitlements", { userId, planKey: "base", planDefinitionId, planVersion: 1, policyKey: "base", source: "default", sourceDefinitionId: definitionId, sourceVersion: 1, effectivePolicy: SAFE_COACH_POLICY, accessMode: role === "admin" ? "unrestricted" : "standard", cacheUpdatedAt: now, updatedAt: now });
    await ctx.db.insert("coachSchedules", { learningProfileId, timeZone: "UTC", weeklySlots: [{ weekday: 1, startMinute: 1080 }, { weekday: 3, startMinute: 1080 }], status: "active", policyVersion: 1, revision: 1, notificationsEnabled: false, reminderOffsetMinutes: 30, recentPatternEdits: [], recentReschedules: [], createdAt: now, updatedAt: now });
    const firstSessionId = await ctx.db.insert("chatSessions", { learningProfileId, turnCount: 0, createdAt: now, updatedAt: now });
    const secondSessionId = await ctx.db.insert("chatSessions", { learningProfileId, turnCount: 0, createdAt: now, updatedAt: now });
    return { learningProfileId, firstSessionId, secondSessionId };
  });
  return { t: t.withIdentity(identity), ...ids };
}

describe("coach access enforcement", () => {
  it("allows one standard 30-turn general conversation outside appointments", async () => {
    const { t, learningProfileId, firstSessionId, secondSessionId } = await account();
    for (let index = 0; index < 30; index += 1) {
      const reservation = await t.mutation(internal.domains.coach_access.interface.reserve, { learningProfileId, capability: "general_conversation", accessKey: `chat:${firstSessionId}:first:${index}`, generalConversationId: firstSessionId });
      await t.mutation(internal.domains.coaching.general_conversations_interface.appendTurn, {
        generalConversationId: firstSessionId,
        clientTurnId: `first:${index}`,
        expectedTurnCount: index,
        userContent: `User ${index}`,
        assistantContent: `Coach ${index}`,
        coachAccessClaimId: reservation.claimId,
      });
      await t.mutation(internal.domains.coach_access.interface.consume, { claimId: reservation.claimId });
    }
    await expect(t.mutation(internal.domains.coach_access.interface.reserve, { learningProfileId, capability: "general_conversation", accessKey: "first:blocked", generalConversationId: firstSessionId })).rejects.toThrow("COACH_SESSION_BUDGET_EXHAUSTED");
    await expect(t.mutation(internal.domains.coach_access.interface.reserve, { learningProfileId, capability: "general_conversation", accessKey: "second:blocked", generalConversationId: secondSessionId })).rejects.toThrow("COACH_DAILY_SESSION_BUDGET_EXHAUSTED");
  });

  it("blocks structured starts while away but lets an admin test all capabilities", async () => {
    const learner = await account();
    await expect(learner.t.mutation(internal.domains.coach_access.interface.reserve, { learningProfileId: learner.learningProfileId, capability: "roleplay_start", accessKey: "roleplay:learner" })).rejects.toThrow("COACH_CAPABILITY_UNAVAILABLE");

    const admin = await account("admin");
    const reservation = await admin.t.mutation(internal.domains.coach_access.interface.reserve, { learningProfileId: admin.learningProfileId, capability: "roleplay_start", accessKey: "roleplay:admin" });
    expect(reservation.accessMode).toBe("unrestricted");
    const usage = await admin.t.run(async (ctx) => ctx.db.query("aiUsage").collect());
    expect(usage).toMatchObject([{ kind: "roleplay_scenario", count: 1 }]);
  });

  it.each([
    ["reading_lab", "reading_lab_discuss"],
    ["roleplay", "roleplay_turn"],
    ["guided_learning", "guided_learning_turn"],
    ["scene_description", "scene_description_turn"],
  ] as const)("continues an active %s session under its lease after the appointment ends", async (mode, capability) => {
    const { t, learningProfileId, firstSessionId } = await account();
    const coachSessionId = await t.run(async (ctx) => {
      const now = Date.now();
      return await ctx.db.insert("coachSessions", {
        learningProfileId,
        mode,
        historyVisible: true,
        generalConversationId: firstSessionId,
        accessLeaseExpiresAt: now + 5 * 60_000,
        status: "active",
        turnCount: 1,
        createdAt: now,
        updatedAt: now,
      });
    });

    const reservation = await t.mutation(internal.domains.coach_access.interface.reserve, {
      learningProfileId,
      capability,
      accessKey: `${mode}:continue-after-appointment`,
      coachSessionId,
    });

    expect(reservation.accessMode).toBe("available");
    const renewedSession = await t.run(async (ctx) => ctx.db.get(coachSessionId));
    expect(renewedSession?.accessLeaseExpiresAt).toBeGreaterThan(Date.now() + 25 * 60_000);
  });

  it("rejects an expired or mismatched structured-session lease", async () => {
    const { t, learningProfileId, firstSessionId } = await account();
    const { expiredSessionId, roleplaySessionId } = await t.run(async (ctx) => {
      const now = Date.now();
      const base = {
        learningProfileId,
        historyVisible: true,
        generalConversationId: firstSessionId,
        status: "active" as const,
        turnCount: 1,
        createdAt: now,
        updatedAt: now,
      };
      return {
        expiredSessionId: await ctx.db.insert("coachSessions", {
          ...base,
          mode: "roleplay",
          accessLeaseExpiresAt: now - 1,
        }),
        roleplaySessionId: await ctx.db.insert("coachSessions", {
          ...base,
          mode: "roleplay",
          accessLeaseExpiresAt: now + 5 * 60_000,
        }),
      };
    });

    await expect(t.mutation(internal.domains.coach_access.interface.reserve, {
      learningProfileId,
      capability: "roleplay_turn",
      accessKey: "roleplay:expired-lease",
      coachSessionId: expiredSessionId,
    })).rejects.toThrow("COACH_CAPABILITY_UNAVAILABLE");
    await expect(t.mutation(internal.domains.coach_access.interface.reserve, {
      learningProfileId,
      capability: "scene_description_turn",
      accessKey: "scene:mismatched-lease",
      coachSessionId: roleplaySessionId,
    })).rejects.toThrow("COACH_CAPABILITY_UNAVAILABLE");
  });

  it("does not use a structured-session lease to start another activity while away", async () => {
    const { t, learningProfileId, firstSessionId } = await account();
    const coachSessionId = await t.run(async (ctx) => {
      const now = Date.now();
      return await ctx.db.insert("coachSessions", {
        learningProfileId,
        mode: "roleplay",
        historyVisible: true,
        generalConversationId: firstSessionId,
        accessLeaseExpiresAt: now + 5 * 60_000,
        status: "active",
        turnCount: 1,
        createdAt: now,
        updatedAt: now,
      });
    });

    await expect(t.mutation(internal.domains.coach_access.interface.reserve, {
      learningProfileId,
      capability: "roleplay_start",
      accessKey: "roleplay:new-while-away",
      coachSessionId,
    })).rejects.toThrow("COACH_CAPABILITY_UNAVAILABLE");
  });

  it("does not settle a released claim without a persisted result", async () => {
    const { t, learningProfileId, firstSessionId } = await account();
    const reservation = await t.mutation(internal.domains.coach_access.interface.reserve, {
      learningProfileId,
      capability: "general_conversation",
      accessKey: "chat:recovered-turn",
      generalConversationId: firstSessionId,
    });

    await t.mutation(internal.domains.coach_access.interface.release, { claimId: reservation.claimId });
    await t.mutation(internal.domains.coach_access.interface.settleByAccessKey, { accessKey: "chat:recovered-turn" });

    const state = await t.run(async (ctx) => ({
      claim: await ctx.db.get(reservation.claimId),
      usage: await ctx.db.query("coachUsageDays").unique(),
      session: await ctx.db.get(firstSessionId),
    }));
    expect(state.claim?.status).toBe("released");
    expect(state.usage).toMatchObject({
      limitedTurnsReserved: 0,
      limitedTurnsUsed: 0,
      limitedSessionsUsed: 0,
    });
    expect(state.session?.limitedTurnsUsed).toBe(0);
  });

  it("does not expose structured finalization outside a window or lease", async () => {
    const { t, learningProfileId } = await account();
    await expect(t.mutation(internal.domains.coach_access.interface.reserve, {
      learningProfileId,
      capability: "structured_finalize",
      accessKey: "finalize:away",
    })).rejects.toThrow("COACH_CAPABILITY_UNAVAILABLE");
  });

  it("requires persistence before consuming durable work but allows ephemeral results", async () => {
    const learner = await account();
    const durable = await learner.t.mutation(internal.domains.coach_access.interface.reserve, {
      learningProfileId: learner.learningProfileId,
      capability: "general_conversation",
      accessKey: "chat:durable-not-persisted",
      generalConversationId: learner.firstSessionId,
    });
    await expect(learner.t.mutation(internal.domains.coach_access.interface.consume, {
      claimId: durable.claimId,
    })).rejects.toThrow("Coach result was not persisted");

    const admin = await account("admin");
    const ephemeral = await admin.t.mutation(internal.domains.coach_access.interface.reserve, {
      learningProfileId: admin.learningProfileId,
      capability: "roleplay_suggestion",
      accessKey: "roleplay-suggestion:ephemeral",
    });
    await admin.t.mutation(internal.domains.coach_access.interface.consume, {
      claimId: ephemeral.claimId,
    });
    const consumed = await admin.t.run(async (ctx) => ctx.db.get(ephemeral.claimId));
    expect(consumed?.status).toBe("consumed");
  });

  it("requires the explicit coach override in addition to the admin role", async () => {
    const admin = await account("admin");
    await admin.t.run(async (ctx) => {
      const entitlement = await ctx.db.query("coachEntitlements").unique();
      if (entitlement) await ctx.db.patch(entitlement._id, { accessMode: "standard" });
    });

    await expect(admin.t.mutation(internal.domains.coach_access.interface.reserve, {
      learningProfileId: admin.learningProfileId,
      capability: "roleplay_start",
      accessKey: "roleplay:unscoped-admin",
    })).rejects.toThrow("COACH_CAPABILITY_UNAVAILABLE");
  });

  it("reuses one claim for repeated access keys", async () => {
    const { t, learningProfileId, firstSessionId } = await account();
    const args = {
      learningProfileId,
      capability: "general_conversation" as const,
      accessKey: "chat:one-key",
      generalConversationId: firstSessionId,
    };
    const [first, second] = await Promise.all([
      t.mutation(internal.domains.coach_access.interface.reserve, args),
      t.mutation(internal.domains.coach_access.interface.reserve, args),
    ]);
    const claims = await t.run(async (ctx) => ctx.db.query("coachAccessClaims").collect());

    expect(second.claimId).toBe(first.claimId);
    expect(claims).toHaveLength(1);
  });

  it("holds one limited-session reservation until its final concurrent claim is released", async () => {
    const { t, learningProfileId, firstSessionId } = await account();
    const reserve = (accessKey: string) => t.mutation(internal.domains.coach_access.interface.reserve, {
      learningProfileId,
      capability: "general_conversation",
      accessKey,
      generalConversationId: firstSessionId,
    });
    const [first, second] = await Promise.all([
      reserve("chat:concurrent-one"),
      reserve("chat:concurrent-two"),
    ]);

    await t.mutation(internal.domains.coach_access.interface.release, { claimId: first.claimId });
    const whileOneRemains = await t.run(async (ctx) => ({
      usage: await ctx.db.query("coachUsageDays").unique(),
      session: await ctx.db.get(firstSessionId),
    }));
    expect(whileOneRemains.usage?.limitedSessionsUsed).toBe(1);
    expect(whileOneRemains.session?.limitedAccessLocalDate).toBeTruthy();

    await t.mutation(internal.domains.coach_access.interface.release, { claimId: second.claimId });
    const afterBothRelease = await t.run(async (ctx) => ({
      usage: await ctx.db.query("coachUsageDays").unique(),
      session: await ctx.db.get(firstSessionId),
      aiUsage: await ctx.db.query("aiUsage").unique(),
    }));
    expect(afterBothRelease.usage).toMatchObject({
      limitedTurnsReserved: 0,
      limitedSessionsUsed: 0,
    });
    expect(afterBothRelease.session?.limitedAccessLocalDate).toBeUndefined();
    expect(afterBothRelease.aiUsage?.count).toBe(0);
  });

  it("reconciles a persisted result when settlement is interrupted", async () => {
    const { t, learningProfileId, firstSessionId } = await account();
    const reservation = await t.mutation(internal.domains.coach_access.interface.reserve, {
      learningProfileId,
      capability: "general_conversation",
      accessKey: `chat:${firstSessionId}:persisted-before-settlement`,
      generalConversationId: firstSessionId,
    });

    await t.mutation(internal.domains.coach_access.interface.release, { claimId: reservation.claimId });
    await t.mutation(internal.domains.coaching.general_conversations_interface.appendTurn, {
      generalConversationId: firstSessionId,
      clientTurnId: "persisted-before-settlement",
      expectedTurnCount: 0,
      userContent: "Ciao",
      assistantContent: "Ciao!",
      coachAccessClaimId: reservation.claimId,
    });

    const persisted = await t.run(async (ctx) => ctx.db.get(reservation.claimId));
    expect(persisted?.status).toBe("result_persisted");

    await t.run(async (ctx) => {
      await ctx.db.patch(reservation.claimId, { expiresAt: Date.now() - 1 });
    });
    await t.mutation(internal.domains.coach_access.interface.releaseExpired, {});

    const reconciled = await t.run(async (ctx) => ({
      claim: await ctx.db.get(reservation.claimId),
      usage: await ctx.db.query("coachUsageDays").unique(),
      aiUsage: await ctx.db.query("aiUsage").unique(),
      session: await ctx.db.get(firstSessionId),
    }));
    expect(reconciled.claim?.status).toBe("consumed");
    expect(reconciled.usage).toMatchObject({ limitedTurnsReserved: 0, limitedTurnsUsed: 1 });
    expect(reconciled.usage?.limitedSessionsUsed).toBe(1);
    expect(reconciled.aiUsage?.count).toBe(1);
    expect(reconciled.session?.limitedTurnsUsed).toBe(1);
    expect(reconciled.session?.limitedAccessLocalDate).toBe(reconciled.claim?.localDate);
  });

  it("releases expired reservations that have no persisted result", async () => {
    const { t, learningProfileId, firstSessionId } = await account();
    const reservation = await t.mutation(internal.domains.coach_access.interface.reserve, {
      learningProfileId,
      capability: "general_conversation",
      accessKey: "chat:abandoned",
      generalConversationId: firstSessionId,
    });
    await t.run(async (ctx) => {
      await ctx.db.patch(reservation.claimId, { expiresAt: Date.now() - 1 });
    });

    await t.mutation(internal.domains.coach_access.interface.releaseExpired, { phase: "reserved" });

    const state = await t.run(async (ctx) => ({
      claim: await ctx.db.get(reservation.claimId),
      usage: await ctx.db.query("coachUsageDays").unique(),
      aiUsage: await ctx.db.query("aiUsage").unique(),
      session: await ctx.db.get(firstSessionId),
    }));
    expect(state.claim?.status).toBe("released");
    expect(state.usage).toMatchObject({
      limitedTurnsReserved: 0,
      limitedTurnsUsed: 0,
      limitedSessionsUsed: 0,
    });
    expect(state.aiUsage?.count).toBe(0);
    expect(state.session?.limitedAccessLocalDate).toBeUndefined();
  });

  it("does not charge a recovered older turn to the session's newer local day", async () => {
    const { t, learningProfileId, firstSessionId } = await account();
    const reservation = await t.mutation(internal.domains.coach_access.interface.reserve, {
      learningProfileId,
      capability: "general_conversation",
      accessKey: `chat:${firstSessionId}:late-result`,
      generalConversationId: firstSessionId,
    });
    await t.mutation(internal.domains.coach_access.interface.release, { claimId: reservation.claimId });
    await t.run(async (ctx) => {
      await ctx.db.patch(firstSessionId, {
        limitedAccessLocalDate: "9999-12-31",
        limitedTurnsUsed: 2,
      });
    });
    await t.mutation(internal.domains.coaching.general_conversations_interface.appendTurn, {
      generalConversationId: firstSessionId,
      clientTurnId: "late-result",
      expectedTurnCount: 0,
      userContent: "Late",
      assistantContent: "Recovered",
      coachAccessClaimId: reservation.claimId,
    });
    await t.run(async (ctx) => {
      await ctx.db.patch(reservation.claimId, { expiresAt: Date.now() - 1 });
    });

    await t.mutation(internal.domains.coach_access.interface.releaseExpired, {});

    const state = await t.run(async (ctx) => ({
      usage: await ctx.db.query("coachUsageDays").unique(),
      session: await ctx.db.get(firstSessionId),
    }));
    expect(state.usage).toMatchObject({
      limitedTurnsUsed: 1,
      limitedSessionsUsed: 1,
    });
    expect(state.session).toMatchObject({
      limitedAccessLocalDate: "9999-12-31",
      limitedTurnsUsed: 2,
    });
  });

  it("rejects a claim from another learning profile without persisting the result", async () => {
    const { t, learningProfileId, firstSessionId } = await account();
    const reservation = await t.mutation(internal.domains.coach_access.interface.reserve, {
      learningProfileId,
      capability: "general_conversation",
      accessKey: "chat:wrong-profile",
      generalConversationId: firstSessionId,
    });
    const otherSessionId = await t.run(async (ctx) => {
      const user = await ctx.db.query("users").unique();
      if (!user) throw new Error("Missing test user");
      const now = Date.now();
      const otherProfileId = await ctx.db.insert("learningProfiles", {
        userId: user._id,
        language: "fr",
        setupStatus: "completed",
        proficiency: 2,
        createdAt: now,
        updatedAt: now,
      });
      return await ctx.db.insert("chatSessions", {
        learningProfileId: otherProfileId,
        turnCount: 0,
        createdAt: now,
        updatedAt: now,
      });
    });

    await expect(t.mutation(internal.domains.coaching.general_conversations_interface.appendTurn, {
      generalConversationId: otherSessionId,
      clientTurnId: "wrong-profile",
      expectedTurnCount: 0,
      userContent: "Bonjour",
      assistantContent: "Bonjour!",
      coachAccessClaimId: reservation.claimId,
    })).rejects.toThrow("Coach access claim does not match this result");

    const messages = await t.run(async (ctx) =>
      ctx.db.query("chatMessages")
        .withIndex("by_sessionId_and_sequence", (q) => q.eq("sessionId", otherSessionId))
        .collect(),
    );
    expect(messages).toHaveLength(0);
  });

  it("rejects a same-profile claim for the wrong capability and access key", async () => {
    const { t, learningProfileId, firstSessionId } = await account("admin");
    const reservation = await t.mutation(internal.domains.coach_access.interface.reserve, {
      learningProfileId,
      capability: "roleplay_start",
      accessKey: `roleplay-start:${firstSessionId}:wrong-capability`,
    });

    await expect(t.mutation(internal.domains.coaching.general_conversations_interface.appendTurn, {
      generalConversationId: firstSessionId,
      clientTurnId: "wrong-capability",
      expectedTurnCount: 0,
      userContent: "Ciao",
      assistantContent: "Ciao!",
      coachAccessClaimId: reservation.claimId,
    })).rejects.toThrow("Coach access claim does not match this result");

    const messages = await t.run(async (ctx) =>
      ctx.db.query("chatMessages")
        .withIndex("by_sessionId_and_sequence", (q) => q.eq("sessionId", firstSessionId))
        .collect(),
    );
    expect(messages).toHaveLength(0);
  });
});
