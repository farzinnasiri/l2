import { v } from "convex/values";
import { query } from "../../_generated/server";
import { coachPolicySettingsValidator } from "../../schemaValidators";
import { requireCompletedLearningProfile } from "../learning_profile/interface";
import { learnerTimeZone } from "../learning_profile/clock";
import { resolveCoachEntitlement } from "./policy";
import { localDateAt, nextLocalMidnight } from "../../platform/time/local_calendar";
import type { CoachCapability, CoachPolicySettings } from "./model";
import { COACH_CAPABILITIES, coachCapabilityDefinition } from "./capabilities";

const capabilityDecisionValidator = v.object({
  allowed: v.boolean(),
  code: v.optional(v.string()),
  availableAt: v.optional(v.number()),
  leaseExpiresAt: v.optional(v.number()),
});

const capabilitiesValidator = v.object(Object.fromEntries(
  (Object.keys(COACH_CAPABILITIES) as CoachCapability[]).map((capability) => [capability, capabilityDecisionValidator]),
) as Record<CoachCapability, typeof capabilityDecisionValidator>);

type Decision = { allowed: boolean; code?: string; availableAt?: number };

function decisions(input: { unrestricted: boolean; remaining: number; policy: CoachPolicySettings; resetsAt: number }): Record<CoachCapability, Decision> {
  const structured = new Set(input.policy.enabledStructuredFlows);
  const allowed: Decision = { allowed: true };
  const unavailable: Decision = { allowed: false, code: "COACH_CAPABILITY_UNAVAILABLE" };
  const flow = (name: "reading_lab" | "roleplay" | "guided_learning") => structured.has(name) ? allowed : unavailable;
  return {
    general_conversation: input.unrestricted || input.remaining > 0
      ? allowed
      : { allowed: false, code: "COACH_DAILY_BUDGET_EXHAUSTED", availableAt: input.resetsAt },
    conversation_focus: allowed,
    reading_lab_start: flow("reading_lab"),
    reading_lab_discuss: flow("reading_lab"),
    roleplay_start: flow("roleplay"),
    roleplay_suggestion: flow("roleplay"),
    roleplay_turn: flow("roleplay"),
    life_episode_turn: flow("roleplay"),
    roleplay_coach_help: flow("roleplay"),
    roleplay_situation_read: flow("roleplay"),
    guided_learning_start: flow("guided_learning"),
    guided_learning_turn: flow("guided_learning"),
    scene_description_start: allowed,
    scene_description_turn: allowed,
    structured_resume: allowed,
    structured_finalize: allowed,
  };
}

const getStatus = query({
  args: { learningProfileId: v.id("learningProfiles"), presentationNow: v.number() },
  returns: v.object({
    state: v.literal("available"),
    accessMode: v.union(v.literal("available"), v.literal("unrestricted")),
    scheduleRequired: v.literal(false),
    schedule: v.null(),
    timeZone: v.string(),
    presentationNow: v.number(),
    nextTransitionAt: v.union(v.number(), v.null()),
    activeAppointment: v.null(),
    nextAppointment: v.null(),
    nextAvailabilityWindow: v.null(),
    limitedChat: v.object({ limit: v.number(), used: v.number(), reserved: v.number(), remaining: v.number(), sessionLimit: v.number(), sessionsUsed: v.number(), sessionsRemaining: v.number(), resetsAt: v.number() }),
    capabilities: capabilitiesValidator,
    policy: coachPolicySettingsValidator,
  }),
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const entitlement = await resolveCoachEntitlement(ctx, userId);
    const timeZone = learnerTimeZone(learningProfile);
    const resetsAt = nextLocalMidnight(args.presentationNow, timeZone);
    const localDate = localDateAt(args.presentationNow, timeZone);
    const usage = await ctx.db.query("coachUsageDays")
      .withIndex("by_learningProfileId_and_localDate", (q) => q.eq("learningProfileId", args.learningProfileId).eq("localDate", localDate))
      .unique();
    const unrestricted = entitlement.unrestricted;
    const used = usage?.limitedTurnsUsed ?? 0;
    const reserved = usage?.limitedTurnsReserved ?? 0;
    const remaining = unrestricted ? entitlement.settings.limitedGeneralTurnsPerLocalDay : Math.max(0, entitlement.settings.limitedGeneralTurnsPerLocalDay - used - reserved);
    const sessionsUsed = usage?.limitedSessionsUsed ?? 0;
    const nextTransitionAt = [entitlement.accessGrantExpiresAt, resetsAt]
      .filter((value): value is number => value !== undefined && value > args.presentationNow)
      .sort((a, b) => a - b)[0] ?? null;
    const capabilities = decisions({ unrestricted, remaining, policy: entitlement.settings, resetsAt });
    if (!unrestricted) {
      const capabilitiesWithAi = (Object.keys(COACH_CAPABILITIES) as CoachCapability[])
        .filter((capability) => capabilities[capability].allowed && coachCapabilityDefinition(capability).ai);
      const aiKinds = new Set(capabilitiesWithAi.map((capability) => coachCapabilityDefinition(capability).ai!.kind));
      const aiCounts = new Map(await Promise.all([...aiKinds].map(async (kind) => {
        const row = await ctx.db.query("aiUsage")
          .withIndex("by_userId_and_date_and_kind", (q) =>
            q.eq("userId", userId).eq("date", localDate).eq("kind", kind))
          .unique();
        return [kind, row?.count ?? 0] as const;
      })));
      for (const capability of capabilitiesWithAi) {
        const { kind, fallbackDailyLimit } = coachCapabilityDefinition(capability).ai!;
        if ((aiCounts.get(kind) ?? 0) >= (entitlement.settings.operationalAiLimits[kind] ?? fallbackDailyLimit)) {
          capabilities[capability] = { allowed: false, code: "AI_DAILY_LIMIT_REACHED", availableAt: resetsAt };
        }
      }
    }
    return {
      state: "available" as const,
      accessMode: unrestricted ? "unrestricted" as const : "available" as const,
      scheduleRequired: false as const,
      schedule: null,
      timeZone,
      presentationNow: args.presentationNow,
      nextTransitionAt,
      activeAppointment: null,
      nextAppointment: null,
      nextAvailabilityWindow: null,
      limitedChat: {
        limit: entitlement.settings.limitedGeneralTurnsPerLocalDay,
        used,
        reserved,
        remaining,
        sessionLimit: entitlement.settings.limitedSessionsPerLocalDay,
        sessionsUsed,
        sessionsRemaining: unrestricted ? entitlement.settings.limitedSessionsPerLocalDay : Math.max(0, entitlement.settings.limitedSessionsPerLocalDay - sessionsUsed),
        resetsAt,
      },
      capabilities,
      policy: entitlement.settings,
    };
  },
});

export { getStatus };
