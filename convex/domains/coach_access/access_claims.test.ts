import { convexTest } from "convex-test";
import { describe, expect, it, vi } from "vitest";
import { api, internal } from "../../_generated/api";
import type { Id } from "../../_generated/dataModel";
import { convexTestModules, createTestAccount } from "../../platform/testing/account.fixture";
import { installDeterministicTestClock } from "../../platform/testing/test_clock.fixture";
import schema from "../../schema";
import { validateCoachPolicy } from "./policy";
import { SAFE_COACH_POLICY } from "./coach_policy";

installDeterministicTestClock();

const access = internal.domains.coach_access.interface;
const appendTurn = internal.domains.coaching.interface.appendTurn;

async function coachFixture(
  role: "learner" | "admin" = "learner",
  accessMode: "standard" | "unrestricted" = role === "admin" ? "unrestricted" : "standard",
) {
  const account = await createTestAccount({ subject: `coach-${role}`, role, accessMode });
  const { firstSessionId, secondSessionId, firstCoachSessionId, secondCoachSessionId } = await account.t.run(async (ctx) => {
    const now = Date.now();
    const base = { learningProfileId: account.learningProfileId, turnCount: 0, createdAt: now, updatedAt: now };
    const firstSessionId = await ctx.db.insert("chatSessions", base);
    const secondSessionId = await ctx.db.insert("chatSessions", base);
    const [firstCoachSessionId, secondCoachSessionId] = await Promise.all([firstSessionId, secondSessionId].map(async (generalConversationId) => {
      const coachSessionId = await ctx.db.insert("coachSessions", {
        learningProfileId: account.learningProfileId, mode: "general", origin: "chat", historyVisible: true,
        generalConversationId, status: "active", turnCount: 0, createdAt: now, updatedAt: now,
      });
      await ctx.db.patch(generalConversationId, { coachSessionId });
      return coachSessionId;
    }));
    return { firstSessionId, secondSessionId, firstCoachSessionId, secondCoachSessionId };
  });
  const t = account.learner;
  return {
    t,
    userId: account.userId,
    learningProfileId: account.learningProfileId,
    firstSessionId,
    secondSessionId,
    firstCoachSessionId,
    secondCoachSessionId,
    reserveGeneralTurn: (accessKey: string, generalConversationId = firstSessionId) =>
      t.mutation(access.reserve, { learningProfileId: account.learningProfileId, capability: "general_conversation", accessKey, generalConversationId }),
    expireClaim: (claimId: Id<"coachAccessClaims">) => t.run((ctx) => ctx.db.patch(claimId, { expiresAt: Date.now() - 1 })),
    claimState: (claimId: Id<"coachAccessClaims">, sessionId = firstSessionId) => t.run(async (ctx) => ({
      claim: await ctx.db.get(claimId),
      usage: await ctx.db.query("coachUsageDays").unique(),
      aiUsage: await ctx.db.query("aiUsage").unique(),
      session: await ctx.db.get(sessionId),
    })),
  };
}

describe("coach access enforcement", () => {
  it("rejects a per-session allowance above the daily limit and fractional activity counts", () => {
    expect(() => validateCoachPolicy({
      ...SAFE_COACH_POLICY,
      limitedGeneralTurnsPerSession: SAFE_COACH_POLICY.limitedGeneralTurnsPerLocalDay + 1,
    })).toThrow();
    expect(() => validateCoachPolicy({
      ...SAFE_COACH_POLICY,
      coachActivityCounts: { pulse: 1.5, flow: 1, immersion: 2 },
    })).toThrow();
  });

  it("enforces one standard 30-turn general conversation a day and matches availability queries", async () => {
    const { t, learningProfileId, firstSessionId, secondSessionId, firstCoachSessionId: first, secondCoachSessionId: second, reserveGeneralTurn } = await coachFixture();
    const avail = api.domains.coach_access.availability_interface;
    const turn = (coachSessionId: typeof first) => t.query(avail.getGeneralTurn, { learningProfileId, coachSessionId });
    expect(await turn(first)).toEqual({ allowed: true });
    expect((await t.query(avail.getStatus, { learningProfileId })).capabilities.general_conversation).toEqual({ allowed: true });

    for (let i = 0; i < 30; i += 1) {
      const res = await reserveGeneralTurn(`chat:${firstSessionId}:turn:${i}`, firstSessionId);
      await t.mutation(appendTurn, { coachSessionId: first, clientTurnId: `turn:${i}`, expectedTurnCount: i, learnerContent: `U${i}`, coachContent: `C${i}`, accessClaimId: res.claimId });
      await t.mutation(access.consume, { claimId: res.claimId });
    }
    expect(await turn(first)).toMatchObject({ allowed: false, code: "COACH_SESSION_BUDGET_EXHAUSTED" });
    expect(await turn(second)).toMatchObject({ allowed: false, code: "COACH_DAILY_SESSION_BUDGET_EXHAUSTED" });
    expect((await t.query(avail.getStatus, { learningProfileId })).capabilities.general_conversation).toMatchObject({ allowed: false, code: "COACH_DAILY_SESSION_BUDGET_EXHAUSTED" });
    await expect(reserveGeneralTurn("first:blocked", firstSessionId)).rejects.toThrow("COACH_SESSION_BUDGET_EXHAUSTED");
    await expect(reserveGeneralTurn("second:blocked", secondSessionId)).rejects.toThrow("COACH_DAILY_SESSION_BUDGET_EXHAUSTED");
  });

  it("applies coach override to unrestricted admins and standard limits to admins without it", async () => {
    const unrestricted = await coachFixture("admin", "unrestricted");
    expect((await unrestricted.t.mutation(access.reserve, { learningProfileId: unrestricted.learningProfileId, capability: "roleplay_start", accessKey: "roleplay:admin" })).accessMode).toBe("unrestricted");
    expect(await unrestricted.t.run((ctx) => ctx.db.query("aiUsage").collect())).toMatchObject([{ kind: "roleplay_scenario", count: 1 }]);
    const standard = await coachFixture("admin", "standard");
    expect((await standard.t.mutation(access.reserve, { learningProfileId: standard.learningProfileId, capability: "roleplay_start", accessKey: "roleplay:std-admin" })).accessMode).toBe("available");
  });

  it("renews active and expired structured-session leases across modes and rejects mismatched modes", async () => {
    const { t, learningProfileId, firstSessionId } = await coachFixture();
    const now = Date.now();
    const insertSession = (mode: "reading_lab" | "roleplay" | "guided_learning" | "scene_description", accessLeaseExpiresAt: number) =>
      t.run((ctx) => ctx.db.insert("coachSessions", { learningProfileId, mode, historyVisible: true, generalConversationId: firstSessionId, accessLeaseExpiresAt, status: "active", turnCount: 1, createdAt: now, updatedAt: now }));
    for (const [mode, capability] of [
      ["reading_lab", "reading_lab_discuss"], ["roleplay", "roleplay_turn"],
      ["guided_learning", "guided_learning_turn"], ["scene_description", "scene_description_turn"],
    ] as const) {
      const coachSessionId = await insertSession(mode, now + 5 * 60_000);
      expect((await t.mutation(access.reserve, { learningProfileId, capability, accessKey: `${mode}:ok`, coachSessionId })).accessMode, mode).toBe("available");
      expect((await t.run((ctx) => ctx.db.get(coachSessionId)))?.accessLeaseExpiresAt, mode).toBeGreaterThan(Date.now() + 25 * 60_000);
    }
    const expiredId = await insertSession("roleplay", now - 1);
    const activeId = await insertSession("roleplay", now + 5 * 60_000);
    expect((await t.mutation(access.reserve, { learningProfileId, capability: "roleplay_turn", accessKey: "rp:exp", coachSessionId: expiredId })).leaseExpiresAt).toBeGreaterThan(Date.now());
    await expect(t.mutation(access.reserve, { learningProfileId, capability: "scene_description_turn", accessKey: "scene:bad", coachSessionId: activeId })).rejects.toThrow("Coach session not found");
  });

  it("requires persistence for durable work, skips settling released claims, and allows ephemeral consumes", async () => {
    const learner = await coachFixture();
    const durable = await learner.reserveGeneralTurn("chat:not-persisted");
    await expect(learner.t.mutation(access.consume, { claimId: durable.claimId })).rejects.toThrow("Coach result was not persisted");
    await learner.t.mutation(access.release, { claimId: durable.claimId });
    await learner.t.mutation(access.settleByAccessKey, { accessKey: "chat:not-persisted" });
    const state = await learner.claimState(durable.claimId);
    expect(state.claim?.status).toBe("released");
    expect(state.usage).toMatchObject({ limitedTurnsReserved: 0, limitedTurnsUsed: 0, limitedSessionsUsed: 0 });
    expect(state.session?.limitedTurnsUsed).toBe(0);

    const admin = await coachFixture("admin");
    const ephemeral = await admin.t.mutation(access.reserve, { learningProfileId: admin.learningProfileId, capability: "roleplay_suggestion", accessKey: "roleplay-suggestion:ephemeral" });
    await admin.t.mutation(access.consume, { claimId: ephemeral.claimId });
    expect((await admin.t.run((ctx) => ctx.db.get(ephemeral.claimId)))?.status).toBe("consumed");
  });

  it("reuses one claim for repeated keys and holds a limited session until its final concurrent claim releases", async () => {
    const { t, reserveGeneralTurn, claimState } = await coachFixture();
    const [sameA, sameB] = await Promise.all([reserveGeneralTurn("chat:dup"), reserveGeneralTurn("chat:dup")]);
    expect(sameB.claimId).toBe(sameA.claimId);
    const second = await reserveGeneralTurn("chat:concurrent-two");
    expect(await t.run((ctx) => ctx.db.query("coachAccessClaims").collect())).toHaveLength(2);

    await t.mutation(access.release, { claimId: sameA.claimId });
    const mid = await claimState(sameA.claimId);
    expect(mid.usage?.limitedSessionsUsed).toBe(1);
    expect(mid.session?.limitedAccessLocalDate).toBeTruthy();

    await t.mutation(access.release, { claimId: second.claimId });
    const done = await claimState(second.claimId);
    expect(done.usage).toMatchObject({ limitedTurnsReserved: 0, limitedSessionsUsed: 0 });
    expect(done.session?.limitedAccessLocalDate).toBeUndefined();
    expect(done.aiUsage?.count).toBe(0);
  });

  it("releases abandoned expired claims, reconciles interrupted persisted turns, and protects newer local days", async () => {
    const abandoned = await coachFixture();
    const open = await abandoned.reserveGeneralTurn("chat:abandoned");
    await abandoned.expireClaim(open.claimId);
    await abandoned.t.mutation(access.releaseExpired, { phase: "reserved" });
    const s1 = await abandoned.claimState(open.claimId);
    expect(s1).toMatchObject({ claim: { status: "released" }, usage: { limitedTurnsReserved: 0, limitedTurnsUsed: 0, limitedSessionsUsed: 0 }, aiUsage: { count: 0 } });
    expect(s1.session?.limitedAccessLocalDate).toBeUndefined();

    const recovered = await coachFixture();
    const claim = await recovered.reserveGeneralTurn(`chat:${recovered.firstSessionId}:persisted`);
    await recovered.t.mutation(access.release, { claimId: claim.claimId });
    await recovered.t.mutation(appendTurn, { coachSessionId: recovered.firstCoachSessionId, clientTurnId: "persisted", expectedTurnCount: 0, learnerContent: "Ciao", coachContent: "Ciao!", accessClaimId: claim.claimId });
    expect((await recovered.t.run((ctx) => ctx.db.get(claim.claimId)))?.status).toBe("result_persisted");
    await recovered.expireClaim(claim.claimId);
    await recovered.t.mutation(access.releaseExpired, {});
    const s2 = await recovered.claimState(claim.claimId);
    expect(s2).toMatchObject({ claim: { status: "consumed" }, usage: { limitedTurnsReserved: 0, limitedTurnsUsed: 1, limitedSessionsUsed: 1 }, aiUsage: { count: 1 }, session: { limitedTurnsUsed: 1, limitedAccessLocalDate: s2.claim?.localDate } });

    const late = await coachFixture();
    const lateClaim = await late.reserveGeneralTurn(`chat:${late.firstSessionId}:late`);
    await late.t.mutation(access.release, { claimId: lateClaim.claimId });
    await late.t.run((ctx) => ctx.db.patch(late.firstSessionId, { limitedAccessLocalDate: "9999-12-31", limitedTurnsUsed: 2 }));
    await late.t.mutation(appendTurn, { coachSessionId: late.firstCoachSessionId, clientTurnId: "late", expectedTurnCount: 0, learnerContent: "Late", coachContent: "Recovered", accessClaimId: lateClaim.claimId });
    await late.expireClaim(lateClaim.claimId);
    await late.t.mutation(access.releaseExpired, {});
    expect(await late.t.run((ctx) => ctx.db.get(late.firstSessionId))).toMatchObject({ limitedAccessLocalDate: "9999-12-31", limitedTurnsUsed: 2 });
  });

  it("rejects cross-profile and wrong-capability claims without persisting messages", async () => {
    const { t, userId, learningProfileId, firstSessionId, firstCoachSessionId, reserveGeneralTurn } = await coachFixture("admin");
    const crossClaim = await reserveGeneralTurn("chat:wrong-profile");
    const otherCoachSessionId = await t.run(async (ctx) => {
      const now = Date.now();
      const otherProfileId = await ctx.db.insert("learningProfiles", { userId, language: "fr", setupStatus: "completed", proficiency: 2, desiredLanguageSelf: { contexts: ["independence"], qualities: ["direct"] }, createdAt: now, updatedAt: now });
      const otherSessionId = await ctx.db.insert("chatSessions", { learningProfileId: otherProfileId, turnCount: 0, createdAt: now, updatedAt: now });
      const otherCoachSessionId = await ctx.db.insert("coachSessions", { learningProfileId: otherProfileId, mode: "general", origin: "chat", historyVisible: true, generalConversationId: otherSessionId, status: "active", turnCount: 0, createdAt: now, updatedAt: now });
      await ctx.db.patch(otherSessionId, { coachSessionId: otherCoachSessionId });
      return otherCoachSessionId;
    });
    await expect(t.mutation(appendTurn, { coachSessionId: otherCoachSessionId, clientTurnId: "wrong-profile", expectedTurnCount: 0, learnerContent: "Bonjour", coachContent: "Bonjour!", accessClaimId: crossClaim.claimId })).rejects.toThrow("Coach access claim does not match this result");

    const wrongCap = await t.mutation(access.reserve, { learningProfileId, capability: "roleplay_start", accessKey: `roleplay-start:${firstSessionId}:wrong-cap` });
    await expect(t.mutation(appendTurn, { coachSessionId: firstCoachSessionId, clientTurnId: "wrong-cap", expectedTurnCount: 0, learnerContent: "Ciao", coachContent: "Ciao!", accessClaimId: wrongCap.claimId })).rejects.toThrow("Coach access claim does not match this result");
    expect(await t.run((ctx) => ctx.db.query("chatMessages").collect())).toHaveLength(0);
  });
});

describe("access plans and grants", () => {
  const id = (name: string) => ({ subject: name, tokenIdentifier: `test|${name}` });

  it("assigns the Base plan idempotently and preserves a newer activated version", async () => {
    const fresh = convexTest(schema, convexTestModules);
    const learner = fresh.withIdentity(id("base-plan"));
    await learner.mutation(api.domains.identity.interface.ensureCurrentUser, { displayName: "Base" });
    const { firstCache, userId } = await fresh.run(async (ctx) => {
      const user = (await ctx.db.query("users").unique())!;
      await ctx.db.patch(user._id, { updatedAt: 123 });
      return { firstCache: (await ctx.db.query("coachEntitlements").unique())!.cacheUpdatedAt, userId: user._id };
    });
    await learner.mutation(api.domains.identity.interface.ensureCurrentUser, { displayName: "Base" });
    expect(await fresh.run((ctx) => ctx.db.get(userId))).toMatchObject({ updatedAt: 123 });
    expect(await fresh.run((ctx) => ctx.db.query("coachEntitlements").unique())).toMatchObject({ planKey: "base", planVersion: 1, policyKey: "base", accessMode: "standard", cacheUpdatedAt: firstCache });

    const newer = convexTest(schema, convexTestModules);
    const now = Date.now();
    const v2PlanId = await newer.run(async (ctx) => {
      const policyId = await ctx.db.insert("coachPolicyDefinitions", { policyKey: "base", version: 3, status: "active", settings: SAFE_COACH_POLICY, activatedAt: now, createdAt: now, updatedAt: now });
      await ctx.db.insert("coachPolicyHeads", { policyKey: "base", activeDefinitionId: policyId, version: 3, updatedAt: now });
      const planId = await ctx.db.insert("accessPlanDefinitions", { planKey: "base", version: 2, status: "active", coachPolicyKey: "base", activatedAt: now, createdAt: now, updatedAt: now });
      await ctx.db.insert("accessPlanHeads", { planKey: "base", activeDefinitionId: planId, version: 2, updatedAt: now });
      return planId;
    });
    await newer.withIdentity(id("future-base")).mutation(api.domains.identity.interface.ensureCurrentUser, {});
    expect(await newer.run((ctx) => ctx.db.query("accessPlanHeads").unique())).toMatchObject({ activeDefinitionId: v2PlanId, version: 2 });
    expect(await newer.run((ctx) => ctx.db.query("coachEntitlements").unique())).toMatchObject({ planDefinitionId: v2PlanId, planVersion: 2 });
  });

  it("audits bootstrap, scopes coach grants, expires timed grants, and rematerializes on plan assignment", async () => {
    const t = convexTest(schema, convexTestModules);
    const admin = t.withIdentity(id("plan-admin"));
    const learner = t.withIdentity(id("plan-learner"));
    await admin.mutation(api.domains.identity.interface.ensureCurrentUser, {});
    await learner.mutation(api.domains.identity.interface.ensureCurrentUser, {});
    await t.mutation(internal.domains.access.admin_access_interface.bootstrap, { clerkUserId: "plan-admin", reason: "Dev" });
    expect((await t.run((ctx) => ctx.db.query("accessAudits").collect())).map((a) => a.action)).toEqual(["bootstrap", "access_grant"]);
    const learnerId = await t.run(async (ctx) => (await ctx.db.query("users").withIndex("by_tokenIdentifier", (q) => q.eq("tokenIdentifier", "test|plan-learner")).unique())!._id);

    const expiresAt = Date.now() + 3_600_000;
    await admin.mutation(api.domains.access.admin_access_interface.setUnrestrictedAccess, { targetUserId: learnerId, scope: "coach", unrestricted: true, reason: "1h", expiresAt });
    await expect(learner.query(api.domains.access.access_plans_interface.getCurrent, {})).resolves.toMatchObject({ unrestricted: true });
    await expect(learner.query(internal.domains.access.access_plans_interface.getCurrentAccount, {})).resolves.toMatchObject({ unrestrictedAccess: false });
    expect((await t.run((ctx) => ctx.db.system.query("_scheduled_functions").collect())).filter((j) => j.name.includes("expireGrants")).map((j) => j.scheduledTime)).toContain(expiresAt);

    vi.setSystemTime(expiresAt + 1);
    await t.mutation(internal.domains.coach_access.policies_interface.expireGrants, { userId: learnerId });
    const afterExpiry = await t.run((ctx) => ctx.db.query("coachEntitlements").withIndex("by_userId", (q) => q.eq("userId", learnerId)).unique());
    expect(afterExpiry?.accessMode).toBe("standard");
    expect(afterExpiry?.accessGrantExpiresAt).toBeUndefined();

    const coachDefId = await admin.mutation(api.domains.coach_access.policies_interface.createDraft, { policyKey: "plus", version: 1, settings: { ...SAFE_COACH_POLICY, limitedSessionsPerLocalDay: 3 } });
    await admin.mutation(api.domains.coach_access.policies_interface.activate, { definitionId: coachDefId });
    const planDefId = await admin.mutation(api.domains.access.access_plans_interface.createDraft, { planKey: "plus", version: 1, coachPolicyKey: "plus" });
    await admin.mutation(api.domains.access.access_plans_interface.activate, { definitionId: planDefId });
    await admin.mutation(api.domains.access.access_plans_interface.assign, { targetUserId: learnerId, planKey: "plus", reason: "Upgrade" });

    await expect(learner.query(api.domains.access.access_plans_interface.getCurrent, {})).resolves.toMatchObject({ role: "learner", planKey: "plus", planVersion: 1, unrestricted: false });
    expect(await t.run((ctx) => ctx.db.query("coachEntitlements").withIndex("by_userId", (q) => q.eq("userId", learnerId)).unique())).toMatchObject({
      planKey: "plus", planVersion: 1, policyKey: "plus", source: "manual", effectivePolicy: { limitedSessionsPerLocalDay: 3 },
    });
  });
});
