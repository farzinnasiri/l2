import { ConvexError, v } from "convex/values";
import { internalMutation, mutation, query } from "../../_generated/server";
import { internal } from "../../_generated/api";
import { coachPolicySettingsValidator, coachScheduleAllowanceValidator } from "../../schemaValidators";
import {
  activePolicy,
  cachePolicyForEntitlement,
  coachScheduleAllowance,
  resolveCoachEntitlement,
  getOrSeedActivePolicy,
  validateCoachPolicy,
} from "./policy";
import { requireAdmin } from "../access/authorization";
import { requireUserId } from "../identity/interface";
import { COACH_POLICY_KEY, COACH_POLICY_VERSION, SAFE_COACH_POLICY } from "../../../src/domains/coach-access/policy";

const getCurrent = query({
  args: {},
  returns: v.union(v.null(), v.object({
    policyKey: v.string(),
    sourceVersion: v.number(),
    source: v.union(v.literal("default"), v.literal("subscription"), v.literal("billing"), v.literal("manual")),
    effectivePolicy: coachPolicySettingsValidator,
    scheduleAllowance: coachScheduleAllowanceValidator,
  })),
  handler: async (ctx) => {
    const userId = await requireUserId(ctx);
    const entitlement = await resolveCoachEntitlement(ctx, userId);
    return !entitlement.fallback ? {
      policyKey: entitlement.policyKey,
      sourceVersion: entitlement.policyVersion,
      source: entitlement.source,
      effectivePolicy: entitlement.settings,
      scheduleAllowance: coachScheduleAllowance(entitlement.settings, entitlement.unrestricted),
    } : null;
  },
});

const seedDefault = internalMutation({
  args: {},
  returns: v.id("coachPolicyDefinitions"),
  handler: async (ctx) => (await getOrSeedActivePolicy(ctx))._id,
});

const addLateNightToBasePolicy = internalMutation({
  args: {},
  returns: v.id("coachPolicyDefinitions"),
  handler: async (ctx) => {
    const current = await getOrSeedActivePolicy(ctx);
    if (current.version >= COACH_POLICY_VERSION) return current._id;
    const now = Date.now();
    const settings = validateCoachPolicy({
      ...current.settings,
      offeredStartMinutes: SAFE_COACH_POLICY.offeredStartMinutes,
    });
    const definitionId = await ctx.db.insert("coachPolicyDefinitions", {
      policyKey: COACH_POLICY_KEY,
      version: COACH_POLICY_VERSION,
      status: "active",
      settings,
      activatedAt: now,
      createdAt: now,
      updatedAt: now,
    });
    const head = await ctx.db.query("coachPolicyHeads")
      .withIndex("by_policyKey", (q) => q.eq("policyKey", COACH_POLICY_KEY))
      .unique();
    await ctx.db.patch(current._id, { status: "retired", updatedAt: now });
    await ctx.db.patch(head!._id, { activeDefinitionId: definitionId, version: COACH_POLICY_VERSION, updatedAt: now });
    await ctx.scheduler.runAfter(0, internal.domains.coach_access.policies_interface.refreshEntitlements, { policyKey: COACH_POLICY_KEY });
    return definitionId;
  },
});

const createDraft = mutation({
  args: { policyKey: v.string(), version: v.number(), settings: coachPolicySettingsValidator },
  returns: v.id("coachPolicyDefinitions"),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const settings = validateCoachPolicy(args.settings);
    const duplicate = await ctx.db.query("coachPolicyDefinitions")
      .withIndex("by_policyKey_and_version", (q) => q.eq("policyKey", args.policyKey).eq("version", args.version))
      .unique();
    if (duplicate) throw new ConvexError("This coach policy version already exists");
    const now = Date.now();
    return await ctx.db.insert("coachPolicyDefinitions", {
      policyKey: args.policyKey,
      version: args.version,
      status: "draft",
      settings,
      createdBy: admin._id,
      createdAt: now,
      updatedAt: now,
    });
  },
});

const activate = mutation({
  args: { definitionId: v.id("coachPolicyDefinitions") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const definition = await ctx.db.get(args.definitionId);
    if (!definition) throw new ConvexError("Coach policy not found");
    validateCoachPolicy(definition.settings);
    const now = Date.now();
    const head = await ctx.db.query("coachPolicyHeads")
      .withIndex("by_policyKey", (q) => q.eq("policyKey", definition.policyKey)).unique();
    if (head) {
      const previous = await ctx.db.get(head.activeDefinitionId);
      if (previous && previous._id !== definition._id) await ctx.db.patch(previous._id, { status: "retired", updatedAt: now });
      await ctx.db.patch(head._id, { activeDefinitionId: definition._id, version: definition.version, updatedAt: now });
    } else {
      await ctx.db.insert("coachPolicyHeads", { policyKey: definition.policyKey, activeDefinitionId: definition._id, version: definition.version, updatedAt: now });
    }
    await ctx.db.patch(definition._id, { status: "active", activatedAt: now, updatedAt: now });
    await ctx.scheduler.runAfter(0, internal.domains.coach_access.policies_interface.refreshEntitlements, { policyKey: definition.policyKey });
    return null;
  },
});

const refreshEntitlements = internalMutation({
  args: { policyKey: v.string(), cursor: v.optional(v.string()) },
  returns: v.object({ updated: v.number(), hasMore: v.boolean() }),
  handler: async (ctx, args) => {
    const definition = await activePolicy(ctx, args.policyKey);
    if (!definition) return { updated: 0, hasMore: false };
    const page = await ctx.db.query("coachEntitlements")
      .withIndex("by_policyKey_and_sourceVersion", (q) => q.eq("policyKey", args.policyKey))
      .paginate({ numItems: 100, cursor: args.cursor ?? null });
    let updated = 0;
    for (const entitlement of page.page) {
      if (entitlement.sourceVersion === definition.version) continue;
      await cachePolicyForEntitlement(ctx, entitlement, definition);
      updated += 1;
    }
    if (!page.isDone) await ctx.scheduler.runAfter(0, internal.domains.coach_access.policies_interface.refreshEntitlements, { policyKey: args.policyKey, cursor: page.continueCursor });
    return { updated, hasMore: !page.isDone };
  },
});

export {
  getCurrent,
  seedDefault,
  addLateNightToBasePolicy,
  createDraft,
  activate,
  refreshEntitlements,
};
