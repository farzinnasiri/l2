import { ConvexError } from "convex/values";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import {
  COACH_POLICY_HARD_LIMITS,
  COACH_POLICY_KEY,
  COACH_POLICY_VERSION,
  SAFE_COACH_POLICY,
} from "./coach_policy";
import type { CoachPolicySettings, StoredCoachPolicySettings } from "./model";

type ReadCtx = QueryCtx | MutationCtx;

export function normalizeCoachPolicy(settings: StoredCoachPolicySettings): CoachPolicySettings {
  return {
    limitedGeneralTurnsPerLocalDay: settings.limitedGeneralTurnsPerLocalDay,
    limitedSessionsPerLocalDay: settings.limitedSessionsPerLocalDay,
    limitedGeneralTurnsPerSession: settings.limitedGeneralTurnsPerSession,
    structuredFlowGraceMinutes: settings.structuredFlowGraceMinutes,
    coachActivityCounts: "coachActivityCounts" in settings ? settings.coachActivityCounts : settings.appointmentMissionCounts,
    enabledStructuredFlows: settings.enabledStructuredFlows,
    operationalAiLimits: settings.operationalAiLimits,
  };
}

export function validateCoachPolicy(settings: CoachPolicySettings) {
  const integers = [
    settings.limitedGeneralTurnsPerLocalDay,
    settings.limitedSessionsPerLocalDay,
    settings.limitedGeneralTurnsPerSession,
    settings.structuredFlowGraceMinutes,
    ...Object.values(settings.coachActivityCounts),
  ];
  if (integers.some((value) => !Number.isInteger(value) || value < 0)) {
    throw new ConvexError("Coach policy values must be non-negative integers");
  }
  if (settings.limitedGeneralTurnsPerLocalDay > COACH_POLICY_HARD_LIMITS.maxLimitedTurns) {
    throw new ConvexError("Coach policy limited-chat allowance is too high");
  }
  if (settings.limitedSessionsPerLocalDay > COACH_POLICY_HARD_LIMITS.maxLimitedSessions) {
    throw new ConvexError("Limited session allowance is too high");
  }
  if (settings.limitedGeneralTurnsPerSession > settings.limitedGeneralTurnsPerLocalDay) {
    throw new ConvexError("Per-session limited turns cannot exceed the daily allowance");
  }
  if (settings.structuredFlowGraceMinutes > COACH_POLICY_HARD_LIMITS.maxGraceMinutes) {
    throw new ConvexError("Coach policy flow grace is too high");
  }
  if (new Set(settings.enabledStructuredFlows).size !== settings.enabledStructuredFlows.length) {
    throw new ConvexError("Coach policy structured flows must be unique");
  }
  return settings;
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
  if (savedDefinition) validateCoachPolicy(normalizeCoachPolicy(savedDefinition.settings));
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
