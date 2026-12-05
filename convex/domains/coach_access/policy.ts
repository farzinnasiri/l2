import { ConvexError } from "convex/values";
import { internal } from "../../_generated/api";
import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import { SAFE_COACH_POLICY } from "./coach_policy";
import { BASE_ACCESS_PLAN_KEY } from "./config";
import type {
  CoachEntitlement,
  CoachPolicySettings,
} from "./model";
import {
  activePolicy,
  normalizeCoachPolicy,
} from "./policy_definitions";
import {
  activeAccessPlan,
  ensureUserPlanAssignment,
} from "../access/plans";

type ReadCtx = QueryCtx | MutationCtx;

async function activeUnrestrictedGrants(ctx: ReadCtx, userId: Id<"users">, now: number) {
  const [all, coach] = await Promise.all([
    ctx.db.query("accessGrants")
      .withIndex("by_userId_and_scope", (q) => q.eq("userId", userId).eq("scope", "all"))
      .unique(),
    ctx.db.query("accessGrants")
      .withIndex("by_userId_and_scope", (q) => q.eq("userId", userId).eq("scope", "coach"))
      .unique(),
  ]);
  const active = (grant: typeof all) => Boolean(grant
    && grant.mode === "unrestricted"
    && grant.revokedAt === undefined
    && (grant.expiresAt === undefined || grant.expiresAt > now));
  return {
    all: active(all) ? all : null,
    coach: active(coach) ? coach : null,
  };
}

function grantExpiry(grants: Array<Doc<"accessGrants"> | null>) {
  const active = grants.filter((grant): grant is Doc<"accessGrants"> => grant !== null);
  if (active.length === 0 || active.some((grant) => grant.expiresAt === undefined)) return undefined;
  return Math.max(...active.map((grant) => grant.expiresAt!));
}

export async function materializeCoachEntitlement(ctx: MutationCtx, userId: Id<"users">) {
  const assignment = await ensureUserPlanAssignment(ctx, userId);
  const plan = await activeAccessPlan(ctx, assignment.planKey);
  if (!plan) throw new ConvexError("The assigned access plan is unavailable");
  const definition = await activePolicy(ctx, plan.coachPolicyKey);
  if (!definition) throw new ConvexError("The plan's coach policy is unavailable");
  const now = Date.now();
  const grants = await activeUnrestrictedGrants(ctx, userId, now);
  const existing = await getCoachEntitlement(ctx, userId);
  const coachGrants = [grants.all, grants.coach];
  const accessMode = coachGrants.some(Boolean) ? "unrestricted" as const : "standard" as const;
  const accessGrantExpiresAt = grantExpiry(coachGrants);
  const allAccessMode = grants.all ? "unrestricted" as const : "standard" as const;
  const allAccessGrantExpiresAt = grantExpiry([grants.all]);
  if (existing
    && existing.planKey === plan.planKey
    && existing.planDefinitionId === plan._id
    && existing.planVersion === plan.version
    && existing.policyKey === definition.policyKey
    && existing.source === assignment.source
    && existing.sourceDefinitionId === definition._id
    && existing.sourceVersion === definition.version
    && existing.accessMode === accessMode
    && existing.accessGrantExpiresAt === accessGrantExpiresAt
    && existing.allAccessMode === allAccessMode
    && existing.allAccessGrantExpiresAt === allAccessGrantExpiresAt) {
    return existing;
  }
  const next = {
    planKey: plan.planKey,
    planDefinitionId: plan._id,
    planVersion: plan.version,
    policyKey: definition.policyKey,
    source: assignment.source,
    sourceDefinitionId: definition._id,
    sourceVersion: definition.version,
    effectivePolicy: normalizeCoachPolicy(definition.settings),
    accessMode,
    accessGrantExpiresAt,
    allAccessMode,
    allAccessGrantExpiresAt,
    cacheUpdatedAt: now,
    updatedAt: now,
  };
  // Queries cache until their data changes, so rewrite the entitlement when a grant runs out.
  for (const expiresAt of new Set([accessGrantExpiresAt, allAccessGrantExpiresAt])) {
    if (expiresAt !== undefined && expiresAt > now) {
      await ctx.scheduler.runAt(expiresAt, internal.domains.coach_access.policies_interface.expireGrants, { userId });
    }
  }
  if (existing) {
    await ctx.db.patch(existing._id, next);
    return (await ctx.db.get(existing._id))!;
  }
  const id = await ctx.db.insert("coachEntitlements", { userId, ...next });
  return (await ctx.db.get(id))!;
}

export async function ensureCoachEntitlement(ctx: MutationCtx, userId: Id<"users">) {
  const existing = await getCoachEntitlement(ctx, userId);
  if (existing?.planKey
    && existing.planDefinitionId
    && existing.planVersion !== undefined
    && existing.accessMode
    && existing.allAccessMode) {
    return existing;
  }
  return await materializeCoachEntitlement(ctx, userId);
}

export async function getCoachEntitlement(ctx: ReadCtx, userId: Id<"users">) {
  return await ctx.db
    .query("coachEntitlements")
    .withIndex("by_userId", (q) => q.eq("userId", userId))
    .unique();
}

export async function resolveCoachEntitlement(
  ctx: ReadCtx,
  userId: Id<"users">,
): Promise<CoachEntitlement> {
  const entitlement = await getCoachEntitlement(ctx, userId);
  const unrestricted = entitlement?.accessMode === "unrestricted"
    && (entitlement.accessGrantExpiresAt === undefined || entitlement.accessGrantExpiresAt > Date.now());
  const unrestrictedAll = entitlement?.allAccessMode === "unrestricted"
    && (entitlement.allAccessGrantExpiresAt === undefined || entitlement.allAccessGrantExpiresAt > Date.now());
  return {
    planKey: entitlement?.planKey ?? BASE_ACCESS_PLAN_KEY,
    planVersion: entitlement?.planVersion ?? 0,
    policyKey: entitlement?.policyKey ?? "safe_fallback",
    policyVersion: entitlement?.sourceVersion ?? 0,
    settings: normalizeCoachPolicy((entitlement?.effectivePolicy ?? SAFE_COACH_POLICY) as CoachPolicySettings),
    source: entitlement?.source ?? "default" as const,
    accessMode: unrestricted ? "unrestricted" : "standard",
    allAccessMode: unrestrictedAll ? "unrestricted" : "standard",
    unrestricted,
    unrestrictedAll,
    accessGrantExpiresAt: unrestricted ? entitlement?.accessGrantExpiresAt : undefined,
    allAccessGrantExpiresAt: unrestrictedAll ? entitlement?.allAccessGrantExpiresAt : undefined,
    fallback: !entitlement,
  };
}

export async function cachePolicyForEntitlement(
  ctx: MutationCtx,
  entitlement: Doc<"coachEntitlements">,
  definition: Doc<"coachPolicyDefinitions">,
) {
  if (entitlement.sourceDefinitionId === definition._id && entitlement.sourceVersion === definition.version) {
    return entitlement;
  }
  const now = Date.now();
  await ctx.db.patch(entitlement._id, {
    sourceDefinitionId: definition._id,
    sourceVersion: definition.version,
    effectivePolicy: normalizeCoachPolicy(definition.settings),
    cacheUpdatedAt: now,
    updatedAt: now,
  });
  return (await ctx.db.get(entitlement._id))!;
}

export {
  activePolicy,
  getOrSeedActivePolicy,
  normalizeCoachPolicy,
  validateCoachPolicy,
} from "./policy_definitions";
export {
  activeAccessPlan,
  ensureUserPlanAssignment,
  getOrSeedBaseAccessPlan,
} from "../access/plans";
