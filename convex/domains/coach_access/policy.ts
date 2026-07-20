import { ConvexError } from "convex/values";
import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import {
  COACH_POLICY_HARD_LIMITS,
  COACH_POLICY_KEY,
  COACH_POLICY_VERSION,
  SAFE_COACH_POLICY,
} from "../../../src/domains/coach-access/policy";
import {
  BASE_ACCESS_PLAN_KEY,
  BASE_ACCESS_PLAN_VERSION,
} from "../../../src/domains/coach-access/config";
import type {
  CoachEntitlement,
  CoachPolicySettings,
  CoachScheduleAllowance,
} from "../../../src/domains/coach-access/model";

type ReadCtx = QueryCtx | MutationCtx;

export type NormalizedCoachPolicy = CoachPolicySettings & Required<Pick<
  CoachPolicySettings,
  "maxSlotsPerDay" | "allowAllDay" | "offeredStartMinutes"
>>;

export function normalizeCoachPolicy(settings: CoachPolicySettings): NormalizedCoachPolicy {
  return {
    ...settings,
    maxSlotsPerDay: settings.maxSlotsPerDay ?? SAFE_COACH_POLICY.maxSlotsPerDay!,
    allowAllDay: settings.allowAllDay ?? SAFE_COACH_POLICY.allowAllDay!,
    offeredStartMinutes: settings.offeredStartMinutes ?? SAFE_COACH_POLICY.offeredStartMinutes!,
  };
}

export function coachScheduleAllowance(
  settings: CoachPolicySettings,
  unrestricted: boolean,
): CoachScheduleAllowance {
  const policy = normalizeCoachPolicy(settings);
  return {
    minDays: policy.minRecurringDays,
    maxDays: unrestricted ? 7 : policy.maxRecurringDays,
    slotDurationMinutes: policy.slotMinutes,
    maxSlotsPerDay: unrestricted ? policy.offeredStartMinutes.length : policy.maxSlotsPerDay,
    allowAllDay: unrestricted || policy.allowAllDay,
    customTimeIncrementMinutes: policy.timeIncrementMinutes,
    offeredStartMinutes: policy.offeredStartMinutes,
    reminderOffsetsMinutes: policy.reminderOffsetsMinutes,
  };
}

export function validateCoachPolicy(settings: CoachPolicySettings) {
  const normalized = normalizeCoachPolicy(settings);
  const integers = [
    normalized.minRecurringDays,
    normalized.maxRecurringDays,
    normalized.slotMinutes,
    normalized.timeIncrementMinutes,
    normalized.maxSlotsPerDay,
    normalized.limitedGeneralTurnsPerLocalDay,
    normalized.limitedSessionsPerLocalDay,
    normalized.limitedGeneralTurnsPerSession,
    normalized.freeConversationMinutes,
    normalized.structuredFlowGraceMinutes,
    normalized.materializationHorizonDays,
  ];
  if (integers.some((value) => !Number.isInteger(value) || value < 0)) {
    throw new ConvexError("Coach policy values must be non-negative integers");
  }
  if (normalized.minRecurringDays < 2 || normalized.minRecurringDays > normalized.maxRecurringDays) {
    throw new ConvexError("Coach policy recurring-day bounds are invalid");
  }
  if (normalized.maxRecurringDays > COACH_POLICY_HARD_LIMITS.maxRecurringDays) {
    throw new ConvexError("Coach policy cannot provide unrestricted weekly access");
  }
  if (normalized.slotMinutes < 30 || normalized.slotMinutes > COACH_POLICY_HARD_LIMITS.maxSlotMinutes) {
    throw new ConvexError("Coach policy slot duration is outside the safe range");
  }
  if (![15, 30, 60].includes(normalized.timeIncrementMinutes)) {
    throw new ConvexError("Coach policy time increment is unsupported");
  }
  if (normalized.maxSlotsPerDay < 1 || normalized.maxSlotsPerDay > COACH_POLICY_HARD_LIMITS.maxSlotsPerDay) {
    throw new ConvexError("Coach policy slots-per-day allowance is invalid");
  }
  if (normalized.offeredStartMinutes.length !== 5
    || new Set(normalized.offeredStartMinutes).size !== normalized.offeredStartMinutes.length
    || normalized.offeredStartMinutes.some((minute) => !Number.isInteger(minute)
      || minute < 0
      || minute % normalized.timeIncrementMinutes !== 0
      || minute + normalized.slotMinutes > 24 * 60)) {
    throw new ConvexError("Coach policy offered times are invalid");
  }
  if (normalized.offeredStartMinutes.some((minute, index, starts) => (
    index > 0 && minute !== starts[index - 1] + normalized.slotMinutes
  ))) {
    throw new ConvexError("Coach policy offered times must form one continuous sequence");
  }
  if (normalized.allowAllDay && normalized.maxSlotsPerDay < normalized.offeredStartMinutes.length) {
    throw new ConvexError("All-day access requires every offered time to be selectable");
  }
  if (normalized.limitedGeneralTurnsPerLocalDay > COACH_POLICY_HARD_LIMITS.maxLimitedTurns) {
    throw new ConvexError("Coach policy limited-chat allowance is too high");
  }
  if (normalized.limitedSessionsPerLocalDay > COACH_POLICY_HARD_LIMITS.maxLimitedSessions) {
    throw new ConvexError("Limited session allowance is too high");
  }
  if (normalized.limitedGeneralTurnsPerSession > normalized.limitedGeneralTurnsPerLocalDay) {
    throw new ConvexError("Per-session limited turns cannot exceed the daily allowance");
  }
  if (normalized.freeConversationMinutes > COACH_POLICY_HARD_LIMITS.maxFreeConversationMinutes) {
    throw new ConvexError("Coach policy free-conversation duration is too high");
  }
  if (normalized.structuredFlowGraceMinutes > COACH_POLICY_HARD_LIMITS.maxGraceMinutes) {
    throw new ConvexError("Coach policy flow grace is too high");
  }
  if (normalized.materializationHorizonDays > COACH_POLICY_HARD_LIMITS.maxMaterializationDays) {
    throw new ConvexError("Coach policy materialization horizon is too high");
  }
  if (new Set(normalized.enabledStructuredFlows).size !== normalized.enabledStructuredFlows.length) {
    throw new ConvexError("Coach policy structured flows must be unique");
  }
  if (normalized.reminderOffsetsMinutes.length === 0 || new Set(normalized.reminderOffsetsMinutes).size !== normalized.reminderOffsetsMinutes.length || normalized.reminderOffsetsMinutes.some((value) => !Number.isInteger(value) || value <= 0 || value > COACH_POLICY_HARD_LIMITS.maxReminderOffsetMinutes)) {
    throw new ConvexError("Coach reminder offsets are invalid");
  }
  return normalized;
}

async function activePolicy(ctx: ReadCtx, policyKey: string) {
  const head = await ctx.db
    .query("coachPolicyHeads")
    .withIndex("by_policyKey", (q) => q.eq("policyKey", policyKey))
    .unique();
  if (!head) return null;
  const definition = await ctx.db.get(head.activeDefinitionId);
  return definition?.status === "active" ? definition : null;
}

async function activeAccessPlan(ctx: ReadCtx, planKey: string) {
  const head = await ctx.db
    .query("accessPlanHeads")
    .withIndex("by_planKey", (q) => q.eq("planKey", planKey))
    .unique();
  if (!head) return null;
  const definition = await ctx.db.get(head.activeDefinitionId);
  return definition?.status === "active" ? definition : null;
}

export async function getOrSeedActivePolicy(ctx: MutationCtx) {
  const head = await ctx.db
    .query("coachPolicyHeads")
    .withIndex("by_policyKey", (q) => q.eq("policyKey", COACH_POLICY_KEY))
    .unique();
  if (head) {
    const definition = await ctx.db.get(head.activeDefinitionId);
    if (!definition || definition.status !== "active") {
      throw new ConvexError("The active coach policy is invalid");
    }
    return definition;
  }

  const now = Date.now();
  const savedDefinition = await ctx.db.query("coachPolicyDefinitions")
    .withIndex("by_policyKey_and_version", (q) => q.eq("policyKey", COACH_POLICY_KEY).eq("version", COACH_POLICY_VERSION))
    .unique();
  if (savedDefinition) validateCoachPolicy(savedDefinition.settings);
  const definitionId = savedDefinition?._id ?? await ctx.db.insert("coachPolicyDefinitions", {
    policyKey: COACH_POLICY_KEY,
    version: COACH_POLICY_VERSION,
    status: "active",
    settings: SAFE_COACH_POLICY,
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
  await ctx.db.insert("coachPolicyHeads", {
    policyKey: COACH_POLICY_KEY,
    activeDefinitionId: definitionId,
    version: savedDefinition?.version ?? COACH_POLICY_VERSION,
    updatedAt: now,
  });
  const definition = await ctx.db.get(definitionId);
  if (!definition) throw new ConvexError("Could not seed coach policy");
  return definition;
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

export async function requireAdmin(ctx: ReadCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new ConvexError("Not authenticated");
  const user = await ctx.db
    .query("users")
    .withIndex("by_tokenIdentifier", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
    .unique();
  if (!user || user.role !== "admin") throw new ConvexError("Admin access required");
  return user;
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

export { activePolicy };
export { activeAccessPlan };
