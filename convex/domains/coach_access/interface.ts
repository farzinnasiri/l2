import { activeCatchUpForConversation } from "../learning_plan/catch_up";
import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "../../_generated/dataModel";
import { internalMutation, mutation } from "../../_generated/server";
import {
  coachAccessModeValidator,
  coachCapabilityValidator,
  coachProfileValidator,
} from "../../schemaValidators";
import { resolveCoachEntitlement } from "./policy";
import { localDateAt } from "../../platform/time/local_calendar";
import { internal } from "../../_generated/api";
import {
  consumeCoachAccessClaim,
  releaseCoachAccessClaim,
} from "./claims";
import {
  coachCapabilityDefinition,
  structuredContinuationMode,
} from "./capabilities";
import { activeCoachAppointment, markCoachAppointmentArrival } from "./appointments";
import { emitSuccess } from "../../platform/observability/wide_events";
import type { CoachCapability } from "../../../src/domains/coach-access/model";
import { desiredLanguageSelfForCompletedProfile } from "../learning_profile/desired_language_self";

const reservationValidator = v.object({
  claimId: v.id("coachAccessClaims"),
  acquired: v.boolean(),
  accessMode: coachAccessModeValidator,
  appointmentId: v.optional(v.id("coachAppointmentOccurrences")),
  leaseExpiresAt: v.optional(v.number()),
  profile: coachProfileValidator,
  policyVersion: v.number(),
});

function accessError(code: string, extra: Record<string, string | number> = {}) {
  return new ConvexError({ code, ...extra });
}

async function accessIdentity(ctx: Parameters<typeof resolveCoachEntitlement>[0], learningProfileId: Id<"learningProfiles">) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new ConvexError("Not authenticated");
  const user = await ctx.db.query("users").withIndex("by_tokenIdentifier", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier)).unique();
  const learningProfile = await ctx.db.get(learningProfileId);
  if (!user || !learningProfile || learningProfile.userId !== user._id || learningProfile.setupStatus !== "completed") {
    throw new ConvexError("Learning profile not found");
  }
  return { user, learningProfile };
}

function coachProfile(
  user: Doc<"users">,
  profile: Doc<"learningProfiles">,
  accessPlanKey: string,
) {
  return {
    ...user,
    learningProfileId: profile._id,
    learningLanguage: profile.language,
    proficiencyLevel: profile.proficiency ?? 1,
    interestAreas: profile.domains ?? [],
    interests: profile.interests ?? [],
    coachStyle: profile.persona ?? 1,
    languageArchetype: profile.languageArchetype ?? null,
    desiredLanguageSelf: desiredLanguageSelfForCompletedProfile(profile),
    trainingRhythm: profile.trainingRhythm ?? "flow",
    exposureChannels: profile.exposureChannels ?? ["l2_only"],
    accessPlanKey,
  };
}

function storedCapability(capability: CoachCapability): Doc<"coachAccessClaims">["capability"] {
  return capability === "general_conversation" ? "general_chat" : capability;
}

const reserve = internalMutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    capability: coachCapabilityValidator,
    accessKey: v.string(),
    coachSessionId: v.optional(v.id("coachSessions")),
    generalConversationId: v.optional(v.id("chatSessions")),
    generalConversationOrigin: v.optional(v.union(v.literal("chat"), v.literal("surface"))),
  },
  returns: reservationValidator,
  handler: async (ctx, args) => {
    const existingClaim = await ctx.db.query("coachAccessClaims")
      .withIndex("by_accessKey", (q) => q.eq("accessKey", args.accessKey))
      .unique();
    const { user, learningProfile } = await accessIdentity(ctx, args.learningProfileId);
    const entitlement = await resolveCoachEntitlement(ctx, user._id);
    if (existingClaim && existingClaim.learningProfileId !== learningProfile._id) {
      throw new ConvexError("Coach access key collision");
    }
    if (existingClaim && existingClaim.status !== "released") {
      return {
        claimId: existingClaim._id,
        acquired: false,
        accessMode: existingClaim.accessMode,
        appointmentId: existingClaim.occurrenceId,
        leaseExpiresAt: existingClaim.leaseExpiresAt,
        profile: coachProfile(user, learningProfile, entitlement.planKey),
        policyVersion: entitlement.policyVersion,
      };
    }
    const now = Date.now();
    const schedule = await ctx.db.query("coachSchedules").withIndex("by_learningProfileId", (q) => q.eq("learningProfileId", learningProfile._id)).unique();
    const appointment = schedule?.status === "active"
      ? await activeCoachAppointment(ctx, learningProfile._id, now)
      : null;
    const unrestricted = entitlement.unrestricted;
    const timeZone = schedule?.timeZone ?? "UTC";
    const localDate = localDateAt(now, timeZone);
    const catchUp = args.capability === "general_conversation" && args.generalConversationId
      ? await activeCatchUpForConversation(ctx, args.generalConversationId, now) : null;
    if (catchUp && catchUp.learningProfileId !== learningProfile._id) throw new ConvexError("Catch-up not found");
    const accessMode: "limited" | "available" | "unrestricted" = unrestricted
      ? "unrestricted"
      : appointment || catchUp
        ? "available"
        : "limited";
    let leaseExpiresAt: number | undefined;
    let continuedUnderLease = false;
    const capability = coachCapabilityDefinition(args.capability);

    if (!unrestricted) {
      const flow = capability.structuredFlow;
      if (flow && !entitlement.settings.enabledStructuredFlows.includes(flow)) throw accessError("COACH_CAPABILITY_UNAVAILABLE");
      if (args.capability !== "general_conversation" && args.coachSessionId) {
        const session = await ctx.db.get(args.coachSessionId);
        if (!session || session.learningProfileId !== learningProfile._id) throw new ConvexError("Coach session not found");
        const continuationMode = structuredContinuationMode(args.capability);
        const sessionLeaseActive = Boolean(
          continuationMode
          && session.mode === continuationMode
          && session.status !== "completed"
          && (session.accessLeaseExpiresAt ?? 0) > now
        );
        if (!appointment && !sessionLeaseActive) throw accessError("COACH_CAPABILITY_UNAVAILABLE");
        if (appointment) {
          leaseExpiresAt = appointment.endAt + entitlement.settings.structuredFlowGraceMinutes * 60_000;
        } else {
          continuedUnderLease = true;
          leaseExpiresAt = Math.max(
            session.accessLeaseExpiresAt ?? 0,
            now + entitlement.settings.structuredFlowGraceMinutes * 60_000,
          );
          if (leaseExpiresAt !== session.accessLeaseExpiresAt) {
            await ctx.db.patch(session._id, { accessLeaseExpiresAt: leaseExpiresAt, updatedAt: now });
          }
        }
      } else if (args.capability !== "general_conversation" && !appointment) {
        throw accessError(schedule ? "COACH_CAPABILITY_UNAVAILABLE" : "COACH_SCHEDULE_REQUIRED");
      }
    }

    let usage = await ctx.db.query("coachUsageDays")
      .withIndex("by_learningProfileId_and_localDate", (q) => q.eq("learningProfileId", learningProfile._id).eq("localDate", localDate)).unique();
    if (!unrestricted && args.capability === "general_conversation" && !appointment && !catchUp) {
      const generalConversation = args.generalConversationId ? await ctx.db.get(args.generalConversationId) : null;
      if (!generalConversation || generalConversation.learningProfileId !== learningProfile._id) throw new ConvexError("General conversation not found");
      const countsAsLimitedSession = args.generalConversationOrigin !== "surface";
      const startsSession = countsAsLimitedSession && generalConversation.limitedAccessLocalDate !== localDate;
      const sessionTurnsUsed = startsSession ? 0 : (generalConversation.limitedTurnsUsed ?? 0);
      if (countsAsLimitedSession && sessionTurnsUsed >= entitlement.settings.limitedGeneralTurnsPerSession) {
        throw accessError("COACH_SESSION_BUDGET_EXHAUSTED");
      }
      if (startsSession && (usage?.limitedSessionsUsed ?? 0) >= entitlement.settings.limitedSessionsPerLocalDay) {
        throw accessError("COACH_DAILY_SESSION_BUDGET_EXHAUSTED");
      }
      const consumed = (usage?.limitedTurnsReserved ?? 0) + (usage?.limitedTurnsUsed ?? 0);
      if (consumed >= entitlement.settings.limitedGeneralTurnsPerLocalDay) throw accessError("COACH_DAILY_BUDGET_EXHAUSTED");
      if (usage) {
        await ctx.db.patch(usage._id, {
          limitedTurnsReserved: usage.limitedTurnsReserved + 1,
          limitedSessionsUsed: (usage.limitedSessionsUsed ?? 0) + (startsSession ? 1 : 0),
          updatedAt: now,
        });
        usage = (await ctx.db.get(usage._id))!;
      } else {
        const usageId = await ctx.db.insert("coachUsageDays", {
          learningProfileId: learningProfile._id,
          localDate,
          timeZone,
          policyVersion: entitlement.policyVersion,
          limitedTurnsReserved: 1,
          limitedTurnsUsed: 0,
          limitedSessionsUsed: startsSession ? 1 : 0,
          updatedAt: now,
        });
        usage = (await ctx.db.get(usageId))!;
      }
      if (startsSession) {
        await ctx.db.patch(generalConversation._id, { limitedAccessLocalDate: localDate, limitedTurnsUsed: 0, updatedAt: now });
        await emitSuccess(ctx, "coach_limited_chat_start", String(user._id), {
          "coach_chat.learning_profile_id": String(learningProfile._id),
          "coach_chat.session_id": String(generalConversation._id),
          "coach_chat.daily_sessions_used": usage?.limitedSessionsUsed ?? 0,
        });
      }
    }

    if (capability.ai) {
      const aiLimit = entitlement.settings.operationalAiLimits[capability.ai.kind]
        ?? capability.ai.fallbackDailyLimit;
      const aiUsage = await ctx.db.query("aiUsage")
        .withIndex("by_userId_and_date_and_kind", (q) =>
          q.eq("userId", user._id).eq("date", localDate).eq("kind", capability.ai!.kind),
        )
        .unique();
      if (!unrestricted && aiUsage && aiUsage.count >= aiLimit) {
        throw new ConvexError("AI_DAILY_LIMIT_REACHED");
      }
      if (aiUsage) {
        await ctx.db.patch(aiUsage._id, { count: aiUsage.count + 1, updatedAt: now });
      } else {
        await ctx.db.insert("aiUsage", {
          userId: user._id,
          date: localDate,
          kind: capability.ai.kind,
          count: 1,
          updatedAt: now,
        });
      }
    }

    if (appointment) {
      await markCoachAppointmentArrival(
        ctx,
        appointment._id,
        learningProfile._id,
        now,
      );
    }
    if (appointment) {
      leaseExpiresAt ??= appointment.endAt + entitlement.settings.structuredFlowGraceMinutes * 60_000;
    }
    const claim = {
      learningProfileId: learningProfile._id,
      capability: storedCapability(args.capability),
      aiKind: capability.ai?.kind,
      aiReservationActive: capability.ai ? true : undefined,
      accessKey: args.accessKey,
      localDate,
      accessMode: continuedUnderLease ? "available" as const : accessMode,
      occurrenceId: appointment?._id,
      status: "reserved" as const,
      reservationReleasedAt: undefined,
      leaseExpiresAt,
      // Surface conversations are ephemeral page scopes. They share the daily
      // turn and AI budgets, but must not create or restore a limited Chat session.
      generalChatSessionId: args.generalConversationOrigin === "surface"
        ? undefined
        : args.generalConversationId,
      expiresAt: now + 10 * 60_000,
      createdAt: now,
      updatedAt: now,
    };
    const claimId = existingClaim
      ? (await ctx.db.patch(existingClaim._id, claim), existingClaim._id)
      : await ctx.db.insert("coachAccessClaims", claim);
    return { claimId, acquired: true, accessMode: continuedUnderLease ? "available" : accessMode, appointmentId: appointment?._id, leaseExpiresAt, profile: coachProfile(user, learningProfile, entitlement.planKey), policyVersion: entitlement.policyVersion };
  },
});

const consume = internalMutation({
  args: { claimId: v.id("coachAccessClaims") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const claim = await ctx.db.get(args.claimId);
    if (!claim || claim.status === "consumed") return null;
    await accessIdentity(ctx, claim.learningProfileId);
    await consumeCoachAccessClaim(ctx, claim);
    return null;
  },
});

const settleByAccessKey = internalMutation({
  args: { accessKey: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const claim = await ctx.db.query("coachAccessClaims")
      .withIndex("by_accessKey", (q) => q.eq("accessKey", args.accessKey))
      .unique();
    if (!claim || claim.status === "consumed") return null;
    if (claim.status !== "result_persisted") return null;
    await accessIdentity(ctx, claim.learningProfileId);
    await consumeCoachAccessClaim(ctx, claim);
    return null;
  },
});

const release = internalMutation({
  args: { claimId: v.id("coachAccessClaims") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const claim = await ctx.db.get(args.claimId);
    if (!claim || claim.status !== "reserved") return null;
    await accessIdentity(ctx, claim.learningProfileId);
    await releaseCoachAccessClaim(ctx, claim);
    return null;
  },
});

const renewStructuredLease = mutation({
  args: { coachSessionId: v.id("coachSessions") },
  returns: v.number(),
  handler: async (ctx, args) => {
    const session = await ctx.db.get(args.coachSessionId);
    if (!session) throw new ConvexError("Coach session not found");
    const { user } = await accessIdentity(ctx, session.learningProfileId);
    const entitlement = await resolveCoachEntitlement(ctx, user._id);
    const appointment = await activeCoachAppointment(ctx, session.learningProfileId, Date.now());
    const unrestricted = entitlement.unrestricted;
    if (!appointment && !unrestricted) throw accessError("COACH_CAPABILITY_UNAVAILABLE");
    const expiresAt = unrestricted ? Date.now() + 24 * 60 * 60_000 : appointment!.endAt + entitlement.settings.structuredFlowGraceMinutes * 60_000;
    await ctx.db.patch(session._id, { appointmentOccurrenceId: appointment?._id, accessLeaseExpiresAt: expiresAt, updatedAt: Date.now() });
    return expiresAt;
  },
});

const releaseExpired = internalMutation({
  args: {
    cursor: v.optional(v.string()),
    phase: v.optional(v.union(v.literal("persisted"), v.literal("reserved"))),
  },
  returns: v.object({
    released: v.number(),
    consumed: v.number(),
    hasMore: v.boolean(),
  }),
  handler: async (ctx, args) => {
    const now = Date.now();
    const phase = args.phase ?? "persisted";
    const status = phase === "persisted" ? "result_persisted" as const : "reserved" as const;
    const page = await ctx.db.query("coachAccessClaims")
      .withIndex("by_status_and_expiresAt", (q) => q.eq("status", status).lte("expiresAt", now))
      .paginate({ numItems: 100, cursor: args.cursor ?? null });
    let released = 0;
    let consumed = 0;
    for (const claim of page.page) {
      if (phase === "persisted") {
        await consumeCoachAccessClaim(ctx, claim, now);
        consumed += 1;
      } else {
        await releaseCoachAccessClaim(ctx, claim, now);
        released += 1;
      }
    }
    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.domains.coach_access.interface.releaseExpired, {
        cursor: page.continueCursor,
        phase,
      });
    } else if (phase === "persisted") {
      await ctx.scheduler.runAfter(0, internal.domains.coach_access.interface.releaseExpired, {
        phase: "reserved",
      });
    }
    return { released, consumed, hasMore: !page.isDone || phase === "persisted" };
  },
});

export {
  reserve,
  consume,
  settleByAccessKey,
  release,
  renewStructuredLease,
  releaseExpired,
};
