import { convexTest } from "convex-test";
import { describe, expect, it, vi } from "vitest";
import { api, internal } from "../../_generated/api";
import schema from "../../schema";
import { SAFE_COACH_POLICY } from "./coach_policy";
import { installDeterministicTestClock } from "../../platform/testing/test_clock.fixture";

const modules = import.meta.glob("/convex/**/*.*s");

installDeterministicTestClock();

function identity(name: string) {
  return { subject: name, tokenIdentifier: `test|${name}` };
}

describe("access plans", () => {
  it("adds late-night access to existing entitlements without changing their other allowances", async () => {
    const t = convexTest(schema, modules);
    const learner = t.withIdentity(identity("late-night-policy"));
    await learner.mutation(api.domains.identity.interface.ensureCurrentUser, {});
    const previousId = await t.run(async (ctx) => {
      const head = (await ctx.db.query("coachPolicyHeads").unique())!;
      const previous = (await ctx.db.get(head.activeDefinitionId))!;
      const settings = {
        ...previous.settings,
        offeredStartMinutes: SAFE_COACH_POLICY.offeredStartMinutes!.slice(0, 5),
        recurringEditsPerRollingWeek: 2,
      };
      await ctx.db.patch(previous._id, { version: 4, settings });
      await ctx.db.patch(head._id, { version: 4 });
      const entitlement = (await ctx.db.query("coachEntitlements").unique())!;
      await ctx.db.patch(entitlement._id, { sourceVersion: 4, effectivePolicy: settings });
      return previous._id;
    });
    const definitionId = await t.mutation(internal.domains.coach_access.policies_interface.addLateNightToBasePolicy, {});
    expect(await t.mutation(internal.domains.coach_access.policies_interface.addLateNightToBasePolicy, {})).toBe(definitionId);
    await t.mutation(internal.domains.coach_access.policies_interface.refreshEntitlements, { policyKey: "base" });
    expect(await t.run(async (ctx) => ctx.db.query("coachEntitlements").unique())).toMatchObject({
      sourceVersion: 5,
      effectivePolicy: {
        recurringEditsPerRollingWeek: 2,
        offeredStartMinutes: [480, 660, 840, 1020, 1200, 1380],
        maxSlotsPerDay: 2,
        allowAllDay: false,
      },
    });
    expect(await t.run(async (ctx) => ctx.db.get(previousId))).toMatchObject({ status: "retired" });
  });

  it("preserves a newer database-activated Base plan while synchronizing a user", async () => {
    const t = convexTest(schema, modules);
    const now = Date.now();
    const planDefinitionId = await t.run(async (ctx) => {
      const coachDefinitionId = await ctx.db.insert("coachPolicyDefinitions", {
        policyKey: "base",
        version: 3,
        status: "active",
        settings: SAFE_COACH_POLICY,
        activatedAt: now,
        createdAt: now,
        updatedAt: now,
      });
      await ctx.db.insert("coachPolicyHeads", {
        policyKey: "base",
        activeDefinitionId: coachDefinitionId,
        version: 3,
        updatedAt: now,
      });
      const id = await ctx.db.insert("accessPlanDefinitions", {
        planKey: "base",
        version: 2,
        status: "active",
        coachPolicyKey: "base",
        activatedAt: now,
        createdAt: now,
        updatedAt: now,
      });
      await ctx.db.insert("accessPlanHeads", {
        planKey: "base",
        activeDefinitionId: id,
        version: 2,
        updatedAt: now,
      });
      return id;
    });

    await t.withIdentity(identity("future-base-plan"))
      .mutation(api.domains.identity.interface.ensureCurrentUser, {});

    const state = await t.run(async (ctx) => ({
      plans: await ctx.db.query("accessPlanDefinitions").collect(),
      head: await ctx.db.query("accessPlanHeads").unique(),
      entitlement: await ctx.db.query("coachEntitlements").unique(),
    }));
    expect(state.plans).toHaveLength(1);
    expect(state.head).toMatchObject({ activeDefinitionId: planDefinitionId, version: 2 });
    expect(state.entitlement).toMatchObject({ planDefinitionId, planVersion: 2 });
  });

  it("assigns every new user to the active Base plan and caches its coach policy", async () => {
    const t = convexTest(schema, modules);
    const user = t.withIdentity(identity("base-plan"));

    await user.mutation(api.domains.identity.interface.ensureCurrentUser, { displayName: "Base learner" });
    const firstCacheUpdatedAt = await t.run(async (ctx) => (
      await ctx.db.query("coachEntitlements").unique()
    )!.cacheUpdatedAt);
    const stableUserUpdatedAt = await t.run(async (ctx) => {
      const row = await ctx.db.query("users").unique();
      await ctx.db.patch(row!._id, { updatedAt: 123 });
      return 123;
    });
    await user.mutation(api.domains.identity.interface.ensureCurrentUser, { displayName: "Base learner" });
    const state = await t.run(async (ctx) => ({
      user: await ctx.db.query("users").unique(),
      plan: await ctx.db.query("accessPlanDefinitions").unique(),
      assignment: await ctx.db.query("userPlanAssignments").unique(),
      entitlement: await ctx.db.query("coachEntitlements").unique(),
    }));
    expect(state.plan).toMatchObject({
      planKey: "base",
      version: 1,
      status: "active",
      coachPolicyKey: "base",
    });
    expect(state.assignment).toMatchObject({ planKey: "base", source: "default" });
    expect(state.entitlement).toMatchObject({
      planKey: "base",
      planVersion: 1,
      policyKey: "base",
      accessMode: "standard",
    });
    expect(state.entitlement?.cacheUpdatedAt).toBe(firstCacheUpdatedAt);
    expect(state.user?.updatedAt).toBe(stableUserUpdatedAt);
  });

  it("keeps the admin role separate while an audited grant unlocks test access", async () => {
    const t = convexTest(schema, modules);
    const accountIdentity = identity("staff-admin");
    const user = t.withIdentity(accountIdentity);
    await user.mutation(api.domains.identity.interface.ensureCurrentUser, {});

    await t.mutation(internal.domains.access.admin_access_interface.bootstrap, {
      clerkUserId: accountIdentity.subject,
      reason: "Development testing",
    });

    const state = await t.run(async (ctx) => ({
      user: await ctx.db.query("users").unique(),
      assignment: await ctx.db.query("userPlanAssignments").unique(),
      grant: await ctx.db.query("accessGrants").unique(),
      entitlement: await ctx.db.query("coachEntitlements").unique(),
      audits: await ctx.db.query("accessAudits").collect(),
    }));
    expect(state.user?.role).toBe("admin");
    expect(state.assignment).toMatchObject({ planKey: "base" });
    expect(state.grant).toMatchObject({ scope: "all", mode: "unrestricted" });
    expect(state.entitlement).toMatchObject({
      planKey: "base",
      accessMode: "unrestricted",
      allAccessMode: "unrestricted",
    });
    expect(state.audits.map((audit) => audit.action)).toEqual(["bootstrap", "access_grant"]);
  });

  it("keeps a coach-scoped grant from bypassing unrelated AI limits", async () => {
    const t = convexTest(schema, modules);
    const adminIdentity = identity("scope-admin");
    const learnerIdentity = identity("scope-learner");
    const admin = t.withIdentity(adminIdentity);
    const learner = t.withIdentity(learnerIdentity);
    await admin.mutation(api.domains.identity.interface.ensureCurrentUser, {});
    await learner.mutation(api.domains.identity.interface.ensureCurrentUser, {});
    await t.mutation(internal.domains.access.admin_access_interface.bootstrap, {
      clerkUserId: adminIdentity.subject,
      reason: "Manage scoped access",
    });
    const learnerId = await t.run(async (ctx) => (
      await ctx.db.query("users")
        .withIndex("by_tokenIdentifier", (q) => q.eq("tokenIdentifier", learnerIdentity.tokenIdentifier))
        .unique()
    )!._id);

    await admin.mutation(api.domains.access.admin_access_interface.setUnrestrictedAccess, {
      targetUserId: learnerId,
      scope: "coach",
      unrestricted: true,
      reason: "Test coach features",
    });

    await expect(learner.query(api.domains.access.access_plans_interface.getCurrent, {})).resolves.toMatchObject({
      unrestricted: true,
    });
    await expect(learner.query(internal.domains.access.access_plans_interface.getCurrentAccount, {})).resolves.toMatchObject({
      unrestrictedAccess: false,
    });
  });

  it("rewrites the entitlement when a timed grant runs out so subscribed queries refresh", async () => {
    const t = convexTest(schema, modules);
    const adminIdentity = identity("expiry-admin");
    const learnerIdentity = identity("expiry-learner");
    const admin = t.withIdentity(adminIdentity);
    const learner = t.withIdentity(learnerIdentity);
    await admin.mutation(api.domains.identity.interface.ensureCurrentUser, {});
    await learner.mutation(api.domains.identity.interface.ensureCurrentUser, {});
    await t.mutation(internal.domains.access.admin_access_interface.bootstrap, {
      clerkUserId: adminIdentity.subject,
      reason: "Manage timed access",
    });
    const learnerId = await t.run(async (ctx) => (
      await ctx.db.query("users")
        .withIndex("by_tokenIdentifier", (q) => q.eq("tokenIdentifier", learnerIdentity.tokenIdentifier))
        .unique()
    )!._id);
    const expiresAt = Date.now() + 3_600_000;
    await admin.mutation(api.domains.access.admin_access_interface.setUnrestrictedAccess, {
      targetUserId: learnerId, scope: "coach", unrestricted: true, reason: "One hour", expiresAt,
    });
    const scheduled = await t.run(async (ctx) => ctx.db.system.query("_scheduled_functions").collect());
    expect(scheduled.filter((job) => job.name.includes("expireGrants")).map((job) => job.scheduledTime)).toContain(expiresAt);

    vi.setSystemTime(expiresAt + 1);
    await t.mutation(internal.domains.coach_access.policies_interface.expireGrants, { userId: learnerId });
    const entitlement = await t.run(async (ctx) => ctx.db.query("coachEntitlements")
      .withIndex("by_userId", (q) => q.eq("userId", learnerId)).unique());
    expect(entitlement?.accessMode).toBe("standard");
    expect(entitlement?.accessGrantExpiresAt).toBeUndefined();
  });

  it("rematerializes a learner's coach entitlement when an admin assigns another plan", async () => {
    const t = convexTest(schema, modules);
    const adminIdentity = identity("plan-admin");
    const learnerIdentity = identity("plan-learner");
    const admin = t.withIdentity(adminIdentity);
    const learner = t.withIdentity(learnerIdentity);
    await admin.mutation(api.domains.identity.interface.ensureCurrentUser, {});
    await learner.mutation(api.domains.identity.interface.ensureCurrentUser, {});
    await t.mutation(internal.domains.access.admin_access_interface.bootstrap, {
      clerkUserId: adminIdentity.subject,
      reason: "Manage access plans",
    });

    const coachDefinitionId = await admin.mutation(api.domains.coach_access.policies_interface.createDraft, {
      policyKey: "plus",
      version: 1,
      settings: { ...SAFE_COACH_POLICY, maxSlotsPerDay: 3 },
    });
    await admin.mutation(api.domains.coach_access.policies_interface.activate, { definitionId: coachDefinitionId });
    const planDefinitionId = await admin.mutation(api.domains.access.access_plans_interface.createDraft, {
      planKey: "plus",
      version: 1,
      coachPolicyKey: "plus",
    });
    await admin.mutation(api.domains.access.access_plans_interface.activate, { definitionId: planDefinitionId });
    const learnerId = await t.run(async (ctx) => {
      const row = await ctx.db.query("users")
        .withIndex("by_tokenIdentifier", (q) => q.eq("tokenIdentifier", learnerIdentity.tokenIdentifier))
        .unique();
      return row!._id;
    });
    await admin.mutation(api.domains.access.access_plans_interface.assign, {
      targetUserId: learnerId,
      planKey: "plus",
      reason: "Test Plus plan",
    });

    await expect(learner.query(api.domains.access.access_plans_interface.getCurrent, {})).resolves.toMatchObject({
      role: "learner",
      planKey: "plus",
      planVersion: 1,
      unrestricted: false,
    });
    const entitlement = await t.run(async (ctx) => ctx.db.query("coachEntitlements")
      .withIndex("by_userId", (q) => q.eq("userId", learnerId))
      .unique());
    expect(entitlement).toMatchObject({
      planKey: "plus",
      planVersion: 1,
      policyKey: "plus",
      source: "manual",
      effectivePolicy: { maxSlotsPerDay: 3 },
    });
  });
});
