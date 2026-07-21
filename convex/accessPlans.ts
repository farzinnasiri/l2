import { ConvexError, v } from "convex/values";
import { internalMutation, internalQuery, mutation, query } from "./_generated/server";
import { internal } from "./_generated/api";
import {
  activeAccessPlan,
  activePolicy,
  resolveCoachEntitlement,
  getOrSeedBaseAccessPlan,
  materializeCoachEntitlement,
  requireAdmin,
} from "./domains/coach_access/policy";
import { requireUserId } from "./users";

function requirePlanKey(planKey: string) {
  if (!/^[a-z][a-z0-9_]{0,31}$/.test(planKey)) {
    throw new ConvexError("Plan key must use lowercase letters, numbers, and underscores");
  }
  return planKey;
}

export const getCurrent = query({
  args: {},
  returns: v.object({
    role: v.union(v.literal("learner"), v.literal("admin")),
    planKey: v.string(),
    planVersion: v.number(),
    unrestricted: v.boolean(),
    accessGrantExpiresAt: v.optional(v.number()),
  }),
  handler: async (ctx) => {
    const userId = await requireUserId(ctx);
    const [user, entitlement] = await Promise.all([
      ctx.db.get(userId),
      resolveCoachEntitlement(ctx, userId),
    ]);
    return {
      role: user?.role ?? "learner",
      planKey: entitlement.planKey,
      planVersion: entitlement.planVersion,
      unrestricted: entitlement.unrestricted,
      accessGrantExpiresAt: entitlement.accessGrantExpiresAt,
    };
  },
});

export const getCurrentAccount = internalQuery({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUserId(ctx);
    const [user, entitlement] = await Promise.all([
      ctx.db.get(userId),
      resolveCoachEntitlement(ctx, userId),
    ]);
    return user ? {
      ...user,
      unrestrictedAccess: entitlement.unrestrictedAll,
      accessPlanKey: entitlement.planKey,
    } : null;
  },
});

export const getAccessPlanForUser = internalQuery({
  args: { userId: v.id("users") },
  returns: v.string(),
  handler: async (ctx, args) => (await resolveCoachEntitlement(ctx, args.userId)).planKey,
});

export const seedBase = internalMutation({
  args: {},
  returns: v.id("accessPlanDefinitions"),
  handler: async (ctx) => (await getOrSeedBaseAccessPlan(ctx))._id,
});

export const createDraft = mutation({
  args: {
    planKey: v.string(),
    version: v.number(),
    coachPolicyKey: v.string(),
  },
  returns: v.id("accessPlanDefinitions"),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const planKey = requirePlanKey(args.planKey);
    if (!Number.isInteger(args.version) || args.version < 1) {
      throw new ConvexError("Plan version must be a positive integer");
    }
    if (!await activePolicy(ctx, args.coachPolicyKey)) {
      throw new ConvexError("The plan must reference an active coach policy");
    }
    const duplicate = await ctx.db.query("accessPlanDefinitions")
      .withIndex("by_planKey_and_version", (q) => q
        .eq("planKey", planKey)
        .eq("version", args.version))
      .unique();
    if (duplicate) throw new ConvexError("This access plan version already exists");
    const now = Date.now();
    return await ctx.db.insert("accessPlanDefinitions", {
      planKey,
      version: args.version,
      status: "draft",
      coachPolicyKey: args.coachPolicyKey,
      createdBy: admin._id,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const activate = mutation({
  args: { definitionId: v.id("accessPlanDefinitions") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const definition = await ctx.db.get(args.definitionId);
    if (!definition) throw new ConvexError("Access plan not found");
    if (!await activePolicy(ctx, definition.coachPolicyKey)) {
      throw new ConvexError("The plan's coach policy is not active");
    }
    const now = Date.now();
    const head = await ctx.db.query("accessPlanHeads")
      .withIndex("by_planKey", (q) => q.eq("planKey", definition.planKey))
      .unique();
    if (head) {
      const previous = await ctx.db.get(head.activeDefinitionId);
      if (previous && previous._id !== definition._id) {
        await ctx.db.patch(previous._id, { status: "retired", updatedAt: now });
      }
      await ctx.db.patch(head._id, {
        activeDefinitionId: definition._id,
        version: definition.version,
        updatedAt: now,
      });
    } else {
      await ctx.db.insert("accessPlanHeads", {
        planKey: definition.planKey,
        activeDefinitionId: definition._id,
        version: definition.version,
        updatedAt: now,
      });
    }
    await ctx.db.patch(definition._id, {
      status: "active",
      activatedAt: now,
      updatedAt: now,
    });
    await ctx.scheduler.runAfter(0, internal.accessPlans.refreshEntitlements, {
      planKey: definition.planKey,
    });
    return null;
  },
});

export const assign = mutation({
  args: {
    targetUserId: v.id("users"),
    planKey: v.string(),
    reason: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const planKey = requirePlanKey(args.planKey);
    if (!await activeAccessPlan(ctx, planKey)) {
      throw new ConvexError("Active access plan not found");
    }
    const target = await ctx.db.get(args.targetUserId);
    if (!target) throw new ConvexError("User not found");
    const existing = await ctx.db.query("userPlanAssignments")
      .withIndex("by_userId", (q) => q.eq("userId", target._id))
      .unique();
    const now = Date.now();
    const assignment = {
      planKey,
      source: "manual" as const,
      assignedBy: admin._id,
      assignedAt: now,
      updatedAt: now,
    };
    if (existing) await ctx.db.patch(existing._id, assignment);
    else await ctx.db.insert("userPlanAssignments", { userId: target._id, ...assignment });
    await materializeCoachEntitlement(ctx, target._id);
    await ctx.db.insert("accessAudits", {
      actorUserId: admin._id,
      targetUserId: target._id,
      action: "plan_assign",
      planKey,
      reason: args.reason,
      createdAt: now,
    });
    return null;
  },
});

export const refreshEntitlements = internalMutation({
  args: { planKey: v.string(), cursor: v.optional(v.string()) },
  returns: v.object({ updated: v.number(), hasMore: v.boolean() }),
  handler: async (ctx, args) => {
    if (!await activeAccessPlan(ctx, args.planKey)) return { updated: 0, hasMore: false };
    const page = await ctx.db.query("userPlanAssignments")
      .withIndex("by_planKey", (q) => q.eq("planKey", args.planKey))
      .paginate({ numItems: 25, cursor: args.cursor ?? null });
    for (const assignment of page.page) {
      await materializeCoachEntitlement(ctx, assignment.userId);
    }
    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.accessPlans.refreshEntitlements, {
        planKey: args.planKey,
        cursor: page.continueCursor,
      });
    }
    return { updated: page.page.length, hasMore: !page.isDone };
  },
});
