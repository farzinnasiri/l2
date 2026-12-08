import { v } from "convex/values";
import { query } from "../../_generated/server";
import { coachPolicySettingsValidator } from "../../schemaValidators";
import { requireCompletedLearningProfile } from "../learning_profile/interface";
import { learnerDay } from "../learning_profile/clock";
import { resolveCoachEntitlement } from "./policy";
import type { CoachCapability, CoachPolicySettings } from "./model";
import { COACH_CAPABILITIES, coachCapabilityDefinition } from "./capabilities";
import { aiRefusal, flowRefusal, generalTurnFor, generalTurnRefusal, NEW_CONVERSATION_TURN, type DayUsage, type Refusal } from "./admission";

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

function decided(refusal: Refusal | null, resetsAt: number): Decision {
  if (!refusal) return { allowed: true };
  return refusal === "COACH_CAPABILITY_UNAVAILABLE" ? { allowed: false, code: refusal } : { allowed: false, code: refusal, availableAt: resetsAt };
}

function decisions(input: { unrestricted: boolean; usage: DayUsage; policy: CoachPolicySettings; resetsAt: number }): Record<CoachCapability, Decision> {
  return Object.fromEntries((Object.keys(COACH_CAPABILITIES) as CoachCapability[]).map((capability) => {
    if (input.unrestricted) return [capability, { allowed: true }];
    const refusal = flowRefusal(input.policy, capability)
      ?? (capability === "general_conversation" ? generalTurnRefusal(input.policy, input.usage, NEW_CONVERSATION_TURN) : null);
    return [capability, decided(refusal, input.resetsAt)];
  })) as Record<CoachCapability, Decision>;
}

const getStatus = query({
  args: { learningProfileId: v.id("learningProfiles"), presentationNow: v.optional(v.number()) },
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
    const now = Date.now();
    const { localDate, timeZone, endsAt: resetsAt } = learnerDay(learningProfile, now);
    const usage = await ctx.db.query("coachUsageDays")
      .withIndex("by_learningProfileId_and_localDate", (q) => q.eq("learningProfileId", args.learningProfileId).eq("localDate", localDate))
      .unique();
    const unrestricted = entitlement.unrestricted;
    const used = usage?.limitedTurnsUsed ?? 0;
    const reserved = usage?.limitedTurnsReserved ?? 0;
    const remaining = unrestricted ? entitlement.settings.limitedGeneralTurnsPerLocalDay : Math.max(0, entitlement.settings.limitedGeneralTurnsPerLocalDay - used - reserved);
    const sessionsUsed = usage?.limitedSessionsUsed ?? 0;
    const nextTransitionAt = [entitlement.accessGrantExpiresAt, resetsAt]
      .filter((value): value is number => value !== undefined && value > now)
      .sort((a, b) => a - b)[0] ?? null;
    const capabilities = decisions({ unrestricted, usage, policy: entitlement.settings, resetsAt });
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
        const refusal = aiRefusal(entitlement.settings, capability, aiCounts.get(coachCapabilityDefinition(capability).ai!.kind) ?? 0);
        if (refusal) capabilities[capability] = decided(refusal, resetsAt);
      }
    }
    return {
      state: "available" as const,
      accessMode: unrestricted ? "unrestricted" as const : "available" as const,
      scheduleRequired: false as const,
      schedule: null,
      timeZone,
      presentationNow: now,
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

const getGeneralTurn = query({
  args: { learningProfileId: v.id("learningProfiles"), coachSessionId: v.id("coachSessions") },
  returns: capabilityDecisionValidator,
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const entitlement = await resolveCoachEntitlement(ctx, userId);
    if (entitlement.unrestricted) return { allowed: true };
    const session = await ctx.db.get(args.coachSessionId);
    const conversation = session?.learningProfileId === learningProfile._id && session.generalConversationId
      ? await ctx.db.get(session.generalConversationId) : null;
    if (!session || !conversation) return { allowed: false, code: "COACH_CAPABILITY_UNAVAILABLE" };
    const { localDate, endsAt: resetsAt } = learnerDay(learningProfile);
    const usage = await ctx.db.query("coachUsageDays")
      .withIndex("by_learningProfileId_and_localDate", (q) => q.eq("learningProfileId", learningProfile._id).eq("localDate", localDate))
      .unique();
    const turn = await generalTurnFor(ctx, conversation, { localDate, surface: session.origin === "surface", settings: entitlement.settings });
    const aiUsage = await ctx.db.query("aiUsage")
      .withIndex("by_userId_and_date_and_kind", (q) => q.eq("userId", userId).eq("date", localDate).eq("kind", coachCapabilityDefinition("general_conversation").ai!.kind))
      .unique();
    return decided(generalTurnRefusal(entitlement.settings, usage, turn)
      ?? aiRefusal(entitlement.settings, "general_conversation", aiUsage?.count ?? 0), resetsAt);
  },
});

export { getGeneralTurn, getStatus };
