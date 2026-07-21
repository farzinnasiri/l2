import { ConvexError } from "convex/values";
import type { Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import {
  BASE_ACCESS_PLAN_KEY,
  BASE_ACCESS_PLAN_VERSION,
} from "../../../src/domains/coach-access/config";
import { COACH_POLICY_KEY } from "../../../src/domains/coach-access/policy";
import { getOrSeedActivePolicy } from "../coach_access/policy_definitions";

type ReadCtx = QueryCtx | MutationCtx;

async function activeAccessPlan(ctx: ReadCtx, planKey: string) {
  const head = await ctx.db
    .query("accessPlanHeads")
    .withIndex("by_planKey", (q) => q.eq("planKey", planKey))
    .unique();
  if (!head) return null;
  const definition = await ctx.db.get(head.activeDefinitionId);
  return definition?.status === "active" ? definition : null;
}

export async function assignedAccessPlan(
  ctx: ReadCtx,
  userId: Id<"users">,
) {
  const assignment = await ctx.db
    .query("userPlanAssignments")
    .withIndex("by_userId", (q) => q.eq("userId", userId))
    .unique();
  const assigned = assignment
    ? await activeAccessPlan(ctx, assignment.planKey)
    : null;
  return assigned ?? await activeAccessPlan(ctx, BASE_ACCESS_PLAN_KEY);
}

export async function assignedAccessPlanKey(
  ctx: ReadCtx,
  userId: Id<"users">,
): Promise<string> {
  return (await assignedAccessPlan(ctx, userId))?.planKey ?? BASE_ACCESS_PLAN_KEY;
}

export async function getOrSeedBaseAccessPlan(ctx: MutationCtx) {
  const head = await ctx.db
    .query("accessPlanHeads")
    .withIndex("by_planKey", (q) => q.eq("planKey", BASE_ACCESS_PLAN_KEY))
    .unique();
  if (head) {
    const definition = await ctx.db.get(head.activeDefinitionId);
    if (!definition || definition.status !== "active") {
      throw new ConvexError("The active Base plan is invalid");
    }
    return definition;
  }

  await getOrSeedActivePolicy(ctx);
  const now = Date.now();
  const savedDefinition = await ctx.db
    .query("accessPlanDefinitions")
    .withIndex("by_planKey_and_version", (q) => q
      .eq("planKey", BASE_ACCESS_PLAN_KEY)
      .eq("version", BASE_ACCESS_PLAN_VERSION))
    .unique();
  if (savedDefinition && savedDefinition.coachPolicyKey !== COACH_POLICY_KEY) {
    throw new ConvexError("The seeded Base plan has an invalid Coach Policy binding");
  }
  const definitionId = savedDefinition?._id ?? await ctx.db.insert("accessPlanDefinitions", {
    planKey: BASE_ACCESS_PLAN_KEY,
    version: BASE_ACCESS_PLAN_VERSION,
    status: "active",
    coachPolicyKey: COACH_POLICY_KEY,
    activatedAt: now,
    createdAt: now,
    updatedAt: now,
  });
  if (savedDefinition) {
    await ctx.db.patch(savedDefinition._id, {
      status: "active",
      activatedAt: now,
      updatedAt: now,
    });
  }
  await ctx.db.insert("accessPlanHeads", {
    planKey: BASE_ACCESS_PLAN_KEY,
    activeDefinitionId: definitionId,
    version: savedDefinition?.version ?? BASE_ACCESS_PLAN_VERSION,
    updatedAt: now,
  });
  const definition = await ctx.db.get(definitionId);
  if (!definition) throw new ConvexError("Could not seed the Base plan");
  return definition;
}

export async function ensureUserPlanAssignment(ctx: MutationCtx, userId: Id<"users">) {
  const existing = await ctx.db
    .query("userPlanAssignments")
    .withIndex("by_userId", (q) => q.eq("userId", userId))
    .unique();
  if (existing) return existing;
  const plan = await getOrSeedBaseAccessPlan(ctx);
  const now = Date.now();
  const id = await ctx.db.insert("userPlanAssignments", {
    userId,
    planKey: plan.planKey,
    source: "default",
    assignedAt: now,
    updatedAt: now,
  });
  const assignment = await ctx.db.get(id);
  if (!assignment) throw new ConvexError("Could not assign the Base plan");
  return assignment;
}

export { activeAccessPlan };
