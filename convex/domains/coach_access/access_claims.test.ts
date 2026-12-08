import { describe, expect, it } from "vitest";
import { anyApi } from "convex/server";
import { internal } from "../../_generated/api";
import { createCoachAccessFixture } from "./access_claims.fixture";
import { installDeterministicTestClock } from "../../platform/testing/test_clock.fixture";

installDeterministicTestClock();

describe("coach access enforcement", () => {
  it("allows one standard 30-turn general conversation a day", async () => {
    const { t, learningProfileId, firstSessionId, secondSessionId } = await createCoachAccessFixture();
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

  it("tells the app a conversation is full, and Home that no new one can start, exactly when reserving would refuse", async () => {
    const { t, learningProfileId, firstSessionId, secondSessionId } = await createCoachAccessFixture();
    const [first, second] = await t.run(async (ctx) => await Promise.all([firstSessionId, secondSessionId].map((generalConversationId) =>
      ctx.db.insert("coachSessions", { learningProfileId, mode: "general", origin: "chat", historyVisible: true, generalConversationId, status: "active", turnCount: 0, createdAt: Date.now(), updatedAt: Date.now() }))));
    const api = anyApi.domains.coach_access.availability_interface;
    const turn = (coachSessionId: typeof first) => t.query(api.getGeneralTurn, { learningProfileId, coachSessionId });
    expect(await turn(first)).toEqual({ allowed: true });
    expect((await t.query(api.getStatus, { learningProfileId })).capabilities.general_conversation).toEqual({ allowed: true });
    for (let index = 0; index < 30; index += 1) {
      const reservation = await t.mutation(internal.domains.coach_access.interface.reserve, { learningProfileId, capability: "general_conversation", accessKey: `chat:${firstSessionId}:full:${index}`, generalConversationId: firstSessionId });
      await t.mutation(internal.domains.coaching.general_conversations_interface.appendTurn, {
        generalConversationId: firstSessionId, clientTurnId: `full:${index}`, expectedTurnCount: index,
        userContent: `User ${index}`, assistantContent: `Coach ${index}`, coachAccessClaimId: reservation.claimId,
      });
      await t.mutation(internal.domains.coach_access.interface.consume, { claimId: reservation.claimId });
    }
    expect(await turn(first)).toMatchObject({ allowed: false, code: "COACH_SESSION_BUDGET_EXHAUSTED" });
    expect(await turn(second)).toMatchObject({ allowed: false, code: "COACH_DAILY_SESSION_BUDGET_EXHAUSTED" });
    expect((await t.query(api.getStatus, { learningProfileId })).capabilities.general_conversation)
      .toMatchObject({ allowed: false, code: "COACH_DAILY_SESSION_BUDGET_EXHAUSTED" });
  });

  it("lets an admin with the coach override start any capability unrestricted", async () => {
    const admin = await createCoachAccessFixture("admin");
    const reservation = await admin.t.mutation(internal.domains.coach_access.interface.reserve, { learningProfileId: admin.learningProfileId, capability: "roleplay_start", accessKey: "roleplay:admin" });
    expect(reservation.accessMode).toBe("unrestricted");
    const usage = await admin.t.run(async (ctx) => ctx.db.query("aiUsage").collect());
    expect(usage).toMatchObject([{ kind: "roleplay_scenario", count: 1 }]);
  });

  it("renews the lease of every active structured session it continues", async () => {
    for (const [mode, capability] of [
      ["reading_lab", "reading_lab_discuss"],
      ["roleplay", "roleplay_turn"],
      ["guided_learning", "guided_learning_turn"],
      ["scene_description", "scene_description_turn"],
    ] as const) {
      const { t, learningProfileId, firstSessionId } = await createCoachAccessFixture();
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
        accessKey: `${mode}:continue`,
        coachSessionId,
      });

      expect(reservation.accessMode, mode).toBe("available");
      const renewedSession = await t.run(async (ctx) => ctx.db.get(coachSessionId));
      expect(renewedSession?.accessLeaseExpiresAt, mode).toBeGreaterThan(Date.now() + 25 * 60_000);
    }
  });

  it("renews an expired structured-session lease and rejects a session of another mode", async () => {
    const { t, learningProfileId, firstSessionId } = await createCoachAccessFixture();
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

    const renewed = await t.mutation(internal.domains.coach_access.interface.reserve, {
      learningProfileId,
      capability: "roleplay_turn",
      accessKey: "roleplay:expired-lease",
      coachSessionId: expiredSessionId,
    });
    expect(renewed.leaseExpiresAt).toBeGreaterThan(Date.now());
    await expect(t.mutation(internal.domains.coach_access.interface.reserve, {
      learningProfileId,
      capability: "scene_description_turn",
      accessKey: "scene:mismatched-lease",
      coachSessionId: roleplaySessionId,
    })).rejects.toThrow("Coach session not found");
  });

  it("does not settle a released claim without a persisted result", async () => {
    const { t, learningProfileId, firstSessionId } = await createCoachAccessFixture();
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

  it("requires persistence before consuming durable work but allows ephemeral results", async () => {
    const learner = await createCoachAccessFixture();
    const durable = await learner.t.mutation(internal.domains.coach_access.interface.reserve, {
      learningProfileId: learner.learningProfileId,
      capability: "general_conversation",
      accessKey: "chat:durable-not-persisted",
      generalConversationId: learner.firstSessionId,
    });
    await expect(learner.t.mutation(internal.domains.coach_access.interface.consume, {
      claimId: durable.claimId,
    })).rejects.toThrow("Coach result was not persisted");

    const admin = await createCoachAccessFixture("admin");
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

  it("gives an admin without the coach override the standard limits", async () => {
    const admin = await createCoachAccessFixture("admin");
    await admin.t.run(async (ctx) => {
      const entitlement = await ctx.db.query("coachEntitlements").unique();
      if (entitlement) await ctx.db.patch(entitlement._id, { accessMode: "standard" });
    });

    const reservation = await admin.t.mutation(internal.domains.coach_access.interface.reserve, {
      learningProfileId: admin.learningProfileId,
      capability: "roleplay_start",
      accessKey: "roleplay:unscoped-admin",
    });
    expect(reservation.accessMode).toBe("available");
  });

  it("reuses one claim for repeated access keys", async () => {
    const { t, learningProfileId, firstSessionId } = await createCoachAccessFixture();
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
    const { t, learningProfileId, firstSessionId } = await createCoachAccessFixture();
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
    const { t, firstSessionId, reserveGeneralTurn, expireClaim } = await createCoachAccessFixture();
    const reservation = await reserveGeneralTurn(`chat:${firstSessionId}:persisted-before-settlement`);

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

    await expireClaim(reservation.claimId);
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
    const { t, firstSessionId, reserveGeneralTurn, expireClaim } = await createCoachAccessFixture();
    const reservation = await reserveGeneralTurn("chat:abandoned");
    await expireClaim(reservation.claimId);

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
    const { t, firstSessionId, reserveGeneralTurn, expireClaim } = await createCoachAccessFixture();
    const reservation = await reserveGeneralTurn(`chat:${firstSessionId}:late-result`);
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
    await expireClaim(reservation.claimId);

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
    const { t, learningProfileId, firstSessionId } = await createCoachAccessFixture();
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
        desiredLanguageSelf: { contexts: ["independence"], qualities: ["direct"] },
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
    const { t, learningProfileId, firstSessionId } = await createCoachAccessFixture("admin");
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
