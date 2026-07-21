import { ConvexError } from "convex/values";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import {
  COACH_POLICY_HARD_LIMITS,
  COACH_POLICY_KEY,
  COACH_POLICY_VERSION,
  SAFE_COACH_POLICY,
} from "../../../src/domains/coach-access/policy";
import type {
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

export { activePolicy };
