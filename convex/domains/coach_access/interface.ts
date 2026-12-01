import { FEATURES } from "../../../src/constants/features";
import { activeCatchUpForConversation } from "../learning_plan/catch_up";
import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "../../_generated/dataModel";
import { internalMutation, mutation, type MutationCtx } from "../../_generated/server";
import {
  coachAccessModeValidator,
  coachCapabilityValidator,
  coachProfileValidator,
} from "../../schemaValidators";
import { resolveCoachEntitlement } from "./policy";
import { localDateAt, nextLocalMidnight } from "../../platform/time/local_calendar";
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
    const calendarGated = FEATURES.CALENDAR_GATED_ACCESS_ENABLED;
    if (existingClaim && existingClaim.status !== "released") {
      return {
        claimId: existingClaim._id,
        acquired: false,
        accessMode: !calendarGated && existingClaim.accessMode === "limited" ? "available" : existingClaim.accessMode,
        appointmentId: existingClaim.occurrenceId,
        leaseExpiresAt: existingClaim.leaseExpiresAt,
        profile: coachProfile(user, learningProfile, entitlement.planKey),
        policyVersion: entitlement.policyVersion,
      };
    }
    const now = Date.now();
    const schedule = await ctx.db.query("coachSchedules").withIndex("by_learningProfileId", (q) => q.eq("learningProfileId", learningProfile._id)).unique();
    const appointment = calendarGated && schedule?.status === "active"
      ? await activeCoachAppointment(ctx, learningProfile._id, now)
      : null;
    const unrestricted = entitlement.unrestricted;
    const timeZone = (calendarGated ? undefined : learningProfile.budgetTimeZone) ?? schedule?.timeZone ?? "UTC";
    if (!calendarGated && !learningProfile.budgetTimeZone) {
      await ctx.db.patch(learningProfile._id, { budgetTimeZone: timeZone });
    }
    const reset: Record<string, number> = calendarGated ? {} : { availableAt: nextLocalMidnight(now, timeZone) };
    const localDate = localDateAt(now, timeZone);
    const catchUp = calendarGated && args.capability === "general_conversation" && args.generalConversationId
      ? await activeCatchUpForConversation(ctx, args.generalConversationId, now) : null;
    if (catchUp && catchUp.learningProfileId !== learningProfile._id) throw new ConvexError("Catch-up not found");
    const accessMode: "limited" | "available" | "unrestricted" = unrestricted
      ? "unrestricted"
      : !calendarGated || appointment || catchUp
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
        if (calendarGated && !appointment && !sessionLeaseActive) throw accessError("COACH_CAPABILITY_UNAVAILABLE");
        if (!calendarGated) {
          if (continuationMode && session.mode !== continuationMode) throw new ConvexError("Coach session not found");
          leaseExpiresAt = Math.max(session.accessLeaseExpiresAt ?? 0, now + entitlement.settings.structuredFlowGraceMinutes * 60_000);
          await ctx.db.patch(session._id, { accessLeaseExpiresAt: leaseExpiresAt, updatedAt: now });
        } else if (appointment) {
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
      } else if (calendarGated && args.capability !== "general_conversation" && !appointment) {
        throw accessError(schedule ? "COACH_CAPABILITY_UNAVAILABLE" : "COACH_SCHEDULE_REQUIRED");
      }
    }

    let usage = await ctx.db.query("coachUsageDays")
      .withIndex("by_learningProfileId_and_localDate", (q) => q.eq("learningProfileId", learningProfile._id).eq("localDate", localDate)).unique();
    const chargesGeneralBudget = !unrestricted && args.capability === "general_conversation" && !appointment && !catchUp;
    if (chargesGeneralBudget) {
      const generalConversation = args.generalConversationId ? await ctx.db.get(args.generalConversationId) : null;
      if (!generalConversation || generalConversation.learningProfileId !== learningProfile._id) throw new ConvexError("General conversation not found");
      const countsAsLimitedSession = args.generalConversationOrigin !== "surface";
      const startsSession = countsAsLimitedSession && generalConversation.limitedAccessLocalDate !== localDate;
      const sessionTurnsUsed = startsSession ? 0 : (generalConversation.limitedTurnsUsed ?? 0);
      const sessionTurnLimit = entitlement.settings.limitedGeneralTurnsPerSession;
      let inFlightTurns = 0;
      if (!calendarGated && countsAsLimitedSession && !startsSession && sessionTurnLimit > 0) {
        const pending = await Promise.all((["reserved", "result_persisted"] as const).map((status) =>
          ctx.db.query("coachAccessClaims")
            .withIndex("by_generalChatSessionId_and_localDate_and_status", (q) =>
              q.eq("generalChatSessionId", generalConversation._id).eq("localDate", localDate).eq("status", status))
            .filter((q) => q.and(q.eq(q.field("accessMode"), "limited"), q.eq(q.field("capability"), "general_chat")))
            .take(sessionTurnLimit),
        ));
        inFlightTurns = pending[0].length + pending[1].length;
      }
      if (countsAsLimitedSession && sessionTurnsUsed + inFlightTurns >= sessionTurnLimit) {
        throw accessError("COACH_SESSION_BUDGET_EXHAUSTED", reset);
      }
      if (startsSession && (usage?.limitedSessionsUsed ?? 0) >= entitlement.settings.limitedSessionsPerLocalDay) {
        throw accessError("COACH_DAILY_SESSION_BUDGET_EXHAUSTED", reset);
      }
      const consumed = (usage?.limitedTurnsReserved ?? 0) + (usage?.limitedTurnsUsed ?? 0);
      if (consumed >= entitlement.settings.limitedGeneralTurnsPerLocalDay) throw accessError("COACH_DAILY_BUDGET_EXHAUSTED", reset);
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
      if (!unrestricted && (aiUsage?.count ?? 0) >= aiLimit && (!calendarGated || aiUsage)) {
        if (!calendarGated) throw accessError("AI_DAILY_LIMIT_REACHED", reset);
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
    if (!calendarGated && args.capability !== "general_conversation") {
      leaseExpiresAt ??= now + entitlement.settings.structuredFlowGraceMinutes * 60_000;
    }
    const claim = {
      learningProfileId: learningProfile._id,
      capability: storedCapability(args.capability),
      aiKind: capability.ai?.kind,
      aiReservationActive: capability.ai ? true : undefined,
      accessKey: args.accessKey,
      localDate,
      // Settlement uses the stored limited mode to identify charged General Conversation turns.
      accessMode: chargesGeneralBudget ? "limited" as const : continuedUnderLease ? "available" as const : accessMode,
      occurrenceId: appointment?._id,
      status: "reserved" as const,
      reservationReleasedAt: undefined,
      leaseExpiresAt,
      // Surface conversations are ephemeral page scopes. They share the daily
      // turn and AI budgets, but must not create or restore a limited Chat session.
      generalChatSessionId: args.generalConversationOrigin === "surface" || (!calendarGated && !chargesGeneralBudget)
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
    const now = Date.now();
    const calendarGated = FEATURES.CALENDAR_GATED_ACCESS_ENABLED;
    const appointment = calendarGated ? await activeCoachAppointment(ctx, session.learningProfileId, now) : null;
    const unrestricted = entitlement.unrestricted;
    if (!unrestricted) {
      const flow = session.mode;
      const available = calendarGated
        ? Boolean(appointment)
        : (flow !== "roleplay" && flow !== "guided_learning" && flow !== "reading_lab")
          || entitlement.settings.enabledStructuredFlows.includes(flow);
      if (!available) throw accessError("COACH_CAPABILITY_UNAVAILABLE");
    }
    const expiresAt = unrestricted
      ? now + 24 * 60 * 60_000
      : (appointment?.endAt ?? now) + entitlement.settings.structuredFlowGraceMinutes * 60_000;
    await ctx.db.patch(session._id, { appointmentOccurrenceId: appointment?._id, accessLeaseExpiresAt: expiresAt, updatedAt: Date.now() });
    return expiresAt;
  },
});

async function settleExpiredClaims(
  ctx: MutationCtx,
  claims: Doc<"coachAccessClaims">[],
  status: "result_persisted" | "reserved",
  now: number,
) {
  const settle = status === "result_persisted" ? consumeCoachAccessClaim : releaseCoachAccessClaim;
  for (const claim of claims) await settle(ctx, claim, now);
}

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
    await settleExpiredClaims(ctx, page.page, status, now);
    let released = phase === "reserved" ? page.page.length : 0;
    const consumed = phase === "persisted" ? page.page.length : 0;
    let hasMore = !page.isDone;
    if (hasMore) {
      await ctx.scheduler.runAfter(0, internal.domains.coach_access.interface.releaseExpired, {
        cursor: page.continueCursor,
        phase,
      });
    }
    if (phase === "persisted") {
      const reserved = await ctx.db.query("coachAccessClaims")
        .withIndex("by_status_and_expiresAt", (q) => q.eq("status", "reserved").lte("expiresAt", now))
        .take(100);
      await settleExpiredClaims(ctx, reserved, "reserved", now);
      released = reserved.length;
      if (reserved.length === 100 && page.isDone) {
        hasMore = true;
        await ctx.scheduler.runAfter(0, internal.domains.coach_access.interface.releaseExpired, { phase: "reserved" });
      }
    }
    return { released, consumed, hasMore };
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
