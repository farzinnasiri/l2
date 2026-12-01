import { FEATURES } from "../../../src/constants/features";
import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "../../_generated/dataModel";
import { mutation, query, type MutationCtx } from "../../_generated/server";
import {
  coachAppointmentSourceValidator,
  coachAppointmentStatusValidator,
  coachPolicySettingsValidator,
  coachScheduleAllowanceValidator,
  coachScheduleDraftValidator,
  coachScheduleSlotValidator,
} from "../../schemaValidators";
import { requireCompletedLearningProfile } from "../learning_profile/interface";
import { coachScheduleAllowance, resolveCoachEntitlement } from "./policy";
import { materializeSchedule, validateScheduleDraft } from "./schedule";
import { scheduleReviewKeyMatchesRevision } from "./schedule_review";
import { ensureScheduleForSetup } from "./setup";
import { addLocalDays, instantForLocal, localDateAt, nextLocalMidnight } from "../../platform/time/local_calendar";
import type { CoachCapability, CoachPolicySettings } from "../../../src/domains/coach-access/model";
import { internal } from "../../_generated/api";
import { emitSuccess } from "../../platform/observability/wide_events";
import { COACH_CAPABILITIES, coachCapabilityDefinition } from "./capabilities";
import { activeCoachAppointment, nextAvailabilityWindow } from "./appointments";
import { setLearningPlanAppointmentAvailability } from "../learning_plan/coach_appointments";

const coachAppointmentValidator = v.object({
  id: v.id("coachAppointmentOccurrences"),
  localDate: v.string(),
  timeZone: v.string(),
  startAt: v.number(),
  endAt: v.number(),
  status: coachAppointmentStatusValidator,
  source: coachAppointmentSourceValidator,
  exceptionId: v.optional(v.id("coachScheduleExceptions")),
});

const capabilityDecisionValidator = v.object({
  allowed: v.boolean(),
  code: v.optional(v.string()),
  availableAt: v.optional(v.number()),
  appointmentId: v.optional(v.id("coachAppointmentOccurrences")),
  leaseExpiresAt: v.optional(v.number()),
});

const capabilitiesValidator = v.object({
  general_conversation: capabilityDecisionValidator,
  conversation_focus: capabilityDecisionValidator,
  reading_lab_start: capabilityDecisionValidator,
  reading_lab_discuss: capabilityDecisionValidator,
  roleplay_start: capabilityDecisionValidator,
  roleplay_suggestion: capabilityDecisionValidator,
  roleplay_turn: capabilityDecisionValidator,
  life_episode_turn: capabilityDecisionValidator,
  roleplay_coach_help: capabilityDecisionValidator,
  roleplay_situation_read: capabilityDecisionValidator,
  guided_learning_start: capabilityDecisionValidator,
  guided_learning_turn: capabilityDecisionValidator,
  scene_description_start: capabilityDecisionValidator,
  scene_description_turn: capabilityDecisionValidator,
  structured_resume: capabilityDecisionValidator,
  structured_finalize: capabilityDecisionValidator,
});

function coachAppointmentView(item: Doc<"coachAppointmentOccurrences"> | null) {
  return item ? {
    id: item._id,
    localDate: item.localDate,
    timeZone: item.timeZone,
    startAt: item.startAt,
    endAt: item.endAt,
    status: item.status,
    source: item.source,
    exceptionId: item.exceptionId,
  } : null;
}

function decisions(input: {
  unrestricted: boolean;
  active: Doc<"coachAppointmentOccurrences"> | null;
  next: Doc<"coachAppointmentOccurrences"> | null;
  remaining: number;
  policy: CoachPolicySettings;
  calendarGated: boolean;
  resetsAt: number;
}) {
  const result = {} as Record<CoachCapability, { allowed: boolean; code?: string; availableAt?: number; appointmentId?: Id<"coachAppointmentOccurrences">; leaseExpiresAt?: number }>;
  const structured = new Set(input.policy.enabledStructuredFlows);
  const availableAt = input.next?.startAt;
  const available = !input.calendarGated || input.unrestricted || Boolean(input.active);
  const unavailable = { allowed: false, code: "COACH_CAPABILITY_UNAVAILABLE", ...(availableAt ? { availableAt } : {}) };
  const allowed = { allowed: true, ...(input.active ? { appointmentId: input.active._id, leaseExpiresAt: input.active.endAt + input.policy.structuredFlowGraceMinutes * 60_000 } : {}) };
  result.general_conversation = input.unrestricted
    ? allowed
    : input.active
      ? allowed
      : input.remaining > 0
        ? { allowed: true }
        : { allowed: false, code: "COACH_DAILY_BUDGET_EXHAUSTED", availableAt: input.calendarGated ? availableAt : input.resetsAt };
  result.conversation_focus = available ? allowed : unavailable;
  result.reading_lab_start = available && structured.has("reading_lab") ? allowed : unavailable;
  result.reading_lab_discuss = available && structured.has("reading_lab") ? allowed : unavailable;
  result.roleplay_start = available && structured.has("roleplay") ? allowed : unavailable;
  result.roleplay_suggestion = available && structured.has("roleplay") ? allowed : unavailable;
  result.roleplay_turn = available && structured.has("roleplay") ? allowed : unavailable;
  result.life_episode_turn = available && structured.has("roleplay") ? allowed : unavailable;
  result.roleplay_coach_help = available && structured.has("roleplay") ? allowed : unavailable;
  result.roleplay_situation_read = available && structured.has("roleplay") ? allowed : unavailable;
  result.guided_learning_start = available && structured.has("guided_learning") ? allowed : unavailable;
  result.guided_learning_turn = available && structured.has("guided_learning") ? allowed : unavailable;
  result.scene_description_start = available ? allowed : unavailable;
  result.scene_description_turn = available ? allowed : unavailable;
  result.structured_resume = available ? allowed : unavailable;
  result.structured_finalize = available ? allowed : unavailable;
  return result;
}

async function profileSchedule(ctx: Parameters<typeof requireCompletedLearningProfile>[0], learningProfileId: Id<"learningProfiles">) {
  const owned = await requireCompletedLearningProfile(ctx, learningProfileId);
  const schedule = await ctx.db.query("coachSchedules").withIndex("by_learningProfileId", (q) => q.eq("learningProfileId", learningProfileId)).unique();
  return { ...owned, schedule };
}

async function markScheduleReviewApplied(
  ctx: MutationCtx,
  input: {
    learningProfileId: Id<"learningProfiles">;
    scheduleId: Id<"coachSchedules">;
    scheduleRevision: number;
    recommendationKey: string;
    userId: Id<"users">;
    now: number;
  },
) {
  const existing = await ctx.db.query("coachScheduleReviews")
    .withIndex("by_learningProfileId", (q) =>
      q.eq("learningProfileId", input.learningProfileId),
    )
    .unique();
  const value = {
    scheduleId: input.scheduleId,
    recommendationKey: input.recommendationKey,
    decision: "applied" as const,
    snoozedUntil: undefined,
    updatedAt: input.now,
  };
  if (existing) {
    await ctx.db.patch(existing._id, value);
  } else {
    await ctx.db.insert("coachScheduleReviews", {
      learningProfileId: input.learningProfileId,
      ...value,
      createdAt: input.now,
    });
  }
  await emitSuccess(ctx, "coach_schedule_review", String(input.userId), {
    "coach_schedule.learning_profile_id": String(input.learningProfileId),
    "coach_schedule.revision": input.scheduleRevision,
    "coach_schedule_review.action": "decision_persisted",
    "coach_schedule_review.decision": "applied",
    "coach_schedule_review.recommendation_key": input.recommendationKey,
  });
}

const getStatus = query({
  args: { learningProfileId: v.id("learningProfiles"), presentationNow: v.number() },
  returns: v.object({
    state: v.union(v.literal("limited"), v.literal("available")),
    accessMode: v.union(v.literal("limited"), v.literal("available"), v.literal("unrestricted")),
    scheduleRequired: v.boolean(),
    schedule: v.union(v.null(), v.object({
      timeZone: v.string(),
      weeklySlots: v.array(coachScheduleSlotValidator),
    })),
    timeZone: v.string(),
    presentationNow: v.number(),
    nextTransitionAt: v.union(v.number(), v.null()),
    activeAppointment: v.union(coachAppointmentValidator, v.null()),
    nextAppointment: v.union(coachAppointmentValidator, v.null()),
    nextAvailabilityWindow: v.union(v.null(), v.object({ startAt: v.number(), endAt: v.number() })),
    limitedChat: v.object({ limit: v.number(), used: v.number(), reserved: v.number(), remaining: v.number(), sessionLimit: v.number(), sessionsUsed: v.number(), sessionsRemaining: v.number(), resetsAt: v.number() }),
    capabilities: capabilitiesValidator,
    policy: coachPolicySettingsValidator,
  }),
  handler: async (ctx, args) => {
    const { userId, learningProfile, schedule } = await profileSchedule(ctx, args.learningProfileId);
    const entitlement = await resolveCoachEntitlement(ctx, userId);
    const calendarGated = FEATURES.CALENDAR_GATED_ACCESS_ENABLED;
    const timeZone = (calendarGated ? undefined : learningProfile.budgetTimeZone) ?? schedule?.timeZone ?? "UTC";
    const resetsAt = nextLocalMidnight(args.presentationNow, timeZone);
    const localDate = localDateAt(args.presentationNow, timeZone);
    const [usage, active, upcomingWindow] = await Promise.all([
      ctx.db.query("coachUsageDays").withIndex("by_learningProfileId_and_localDate", (q) => q.eq("learningProfileId", args.learningProfileId).eq("localDate", localDate)).unique(),
      calendarGated ? activeCoachAppointment(ctx, args.learningProfileId, args.presentationNow) : null,
      calendarGated ? nextAvailabilityWindow(ctx, args.learningProfileId, args.presentationNow) : null,
    ]);
    const next = upcomingWindow?.appointment ?? null;
    const unrestricted = entitlement.unrestricted;
    const used = usage?.limitedTurnsUsed ?? 0;
    const reserved = usage?.limitedTurnsReserved ?? 0;
    const remaining = unrestricted ? entitlement.settings.limitedGeneralTurnsPerLocalDay : Math.max(0, entitlement.settings.limitedGeneralTurnsPerLocalDay - used - reserved);
    const sessionsUsed = usage?.limitedSessionsUsed ?? 0;
    const nextTransitionAt = [
      active?.endAt,
      next?.startAt,
      entitlement.accessGrantExpiresAt,
      calendarGated ? undefined : resetsAt,
    ].filter((value): value is number => value !== undefined && value > args.presentationNow)
      .sort((a, b) => a - b)[0] ?? null;
    const capabilities = decisions({
      unrestricted, active, next, remaining, policy: entitlement.settings, calendarGated, resetsAt,
    });
    if (!calendarGated && !unrestricted) {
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
      state: !calendarGated || active || unrestricted ? "available" as const : "limited" as const,
      accessMode: unrestricted ? "unrestricted" as const : !calendarGated || active ? "available" as const : "limited" as const,
      scheduleRequired: calendarGated && !schedule && !unrestricted,
      schedule: calendarGated && schedule
        ? { timeZone: schedule.timeZone, weeklySlots: schedule.weeklySlots }
        : null,
      timeZone,
      presentationNow: args.presentationNow,
      nextTransitionAt,
      activeAppointment: coachAppointmentView(active),
      nextAppointment: coachAppointmentView(next),
      nextAvailabilityWindow: upcomingWindow
        ? { startAt: upcomingWindow.startAt, endAt: upcomingWindow.endAt }
        : null,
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

const getSchedule = query({
  args: { learningProfileId: v.id("learningProfiles"), presentationNow: v.number() },
  returns: v.object({
    schedule: v.union(v.null(), v.object({
      id: v.id("coachSchedules"), timeZone: v.string(), weeklySlots: v.array(coachScheduleSlotValidator), revision: v.number(), notificationsEnabled: v.boolean(), reminderOffsetMinutes: v.number(),
    })),
    upcoming: v.array(coachAppointmentValidator),
    policy: coachPolicySettingsValidator,
    allowance: coachScheduleAllowanceValidator,
    hasUnrestrictedAccess: v.boolean(),
  }),
  handler: async (ctx, args) => {
    const { userId, schedule } = await profileSchedule(ctx, args.learningProfileId);
    const [entitlement, upcoming] = await Promise.all([
      resolveCoachEntitlement(ctx, userId),
      ctx.db.query("coachAppointmentOccurrences").withIndex("by_learningProfileId_and_startAt", (q) => q.eq("learningProfileId", args.learningProfileId).gte("startAt", args.presentationNow)).order("asc").take(15),
    ]);
    return {
      schedule: schedule ? {
        id: schedule._id,
        timeZone: schedule.timeZone,
        weeklySlots: schedule.weeklySlots,
        revision: schedule.revision,
        notificationsEnabled: schedule.notificationsEnabled,
        reminderOffsetMinutes: schedule.reminderOffsetMinutes,
      } : null,
      upcoming: upcoming.map((item) => coachAppointmentView(item)!),
      policy: entitlement.settings,
      allowance: coachScheduleAllowance(entitlement.settings, entitlement.unrestricted),
      hasUnrestrictedAccess: entitlement.unrestricted,
    };
  },
});

const saveRecurringSchedule = mutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    expectedRevision: v.optional(v.number()),
    reviewRecommendationKey: v.optional(v.string()),
    draft: coachScheduleDraftValidator,
  },
  returns: v.id("coachSchedules"),
  handler: async (ctx, args) => {
    if (!FEATURES.CALENDAR_GATED_ACCESS_ENABLED) throw new ConvexError({ code: "COACH_CAPABILITY_UNAVAILABLE" });
    const { userId, schedule } = await profileSchedule(ctx, args.learningProfileId);
    const entitlement = await resolveCoachEntitlement(ctx, userId);
    const draft = validateScheduleDraft(args.draft, entitlement.settings, entitlement.unrestricted);
    if (!schedule) {
      if (args.reviewRecommendationKey) {
        throw new ConvexError("Coach Schedule review no longer matches the current schedule");
      }
      const created = await ensureScheduleForSetup(ctx, { learningProfileId: args.learningProfileId, userId, draft });
      await emitSuccess(ctx, "coach_schedule_create", String(userId), {
        "coach_schedule.learning_profile_id": String(args.learningProfileId),
        "coach_schedule.days": new Set(draft.weeklySlots.map((slot) => slot.weekday)).size,
        "coach_schedule.slots": draft.weeklySlots.length,
      });
      return created._id;
    }
    const patternChanged = schedule.timeZone !== draft.timeZone
      || schedule.weeklySlots.length !== draft.weeklySlots.length
      || schedule.weeklySlots.some((slot, index) => {
        const next = draft.weeklySlots[index];
        return !next || slot.weekday !== next.weekday || slot.startMinute !== next.startMinute;
      });
    const remindersChanged = schedule.notificationsEnabled !== (entitlement.settings.notificationsEnabled && draft.notificationsEnabled)
      || schedule.reminderOffsetMinutes !== draft.reminderOffsetMinutes;
    if (args.expectedRevision !== undefined && schedule.revision !== args.expectedRevision) throw new ConvexError({ code: "COACH_SCHEDULE_CONFLICT" });
    if (
      args.reviewRecommendationKey
      && !scheduleReviewKeyMatchesRevision(
        args.reviewRecommendationKey,
        schedule.revision,
      )
    ) {
      throw new ConvexError("Coach Schedule review no longer matches the current schedule");
    }
    if (!patternChanged && !remindersChanged) {
      if (args.reviewRecommendationKey) {
        await markScheduleReviewApplied(ctx, {
          learningProfileId: args.learningProfileId,
          scheduleId: schedule._id,
          scheduleRevision: schedule.revision,
          recommendationKey: args.reviewRecommendationKey,
          userId,
          now: Date.now(),
        });
      }
      return schedule._id;
    }
    const now = Date.now();
    const cutoff = now - 7 * 86_400_000;
    const recentPatternEdits = schedule.recentPatternEdits.filter((value) => value >= cutoff);
    if (patternChanged && !entitlement.unrestricted && recentPatternEdits.length >= entitlement.settings.recurringEditsPerRollingWeek) {
      throw new ConvexError({
        code: "COACH_SCHEDULE_CHANGE_LIMIT",
        availableAt: Math.min(...recentPatternEdits) + 7 * 86_400_000,
      });
    }
    const revision = schedule.revision + 1;
    const effectiveSourceDate = localDateAt(now, schedule.timeZone);
    if (patternChanged) {
      const futureExceptions = ctx.db.query("coachScheduleExceptions")
        .withIndex("by_scheduleId_and_status_and_sourceLocalDate", (q) => q
          .eq("scheduleId", schedule._id)
          .eq("status", "active")
          .gte("sourceLocalDate", effectiveSourceDate));
      for await (const exception of futureExceptions) {
        await ctx.db.patch(exception._id, { status: "superseded", supersededAt: now, updatedAt: now });
      }
    }
    await ctx.db.patch(schedule._id, {
      timeZone: draft.timeZone,
      weeklySlots: draft.weeklySlots,
      policyVersion: entitlement.policyVersion,
      revision,
      notificationsEnabled: entitlement.settings.notificationsEnabled && draft.notificationsEnabled,
      reminderOffsetMinutes: draft.reminderOffsetMinutes,
      recentPatternEdits: patternChanged ? [...recentPatternEdits, now] : recentPatternEdits,
      updatedAt: now,
    });
    const updated = await ctx.db.get(schedule._id);
    if (!updated) throw new ConvexError("Could not update coach schedule");
    if (patternChanged) {
      await materializeSchedule(ctx, updated, entitlement.settings, now);
    }
    if (args.reviewRecommendationKey) {
      await markScheduleReviewApplied(ctx, {
        learningProfileId: args.learningProfileId,
        scheduleId: schedule._id,
        scheduleRevision: revision,
        recommendationKey: args.reviewRecommendationKey,
        userId,
        now,
      });
    }
    await emitSuccess(ctx, "coach_schedule_update", String(userId), {
      "coach_schedule.learning_profile_id": String(args.learningProfileId),
      "coach_schedule.pattern_changed": patternChanged,
      "coach_schedule.reminders_changed": remindersChanged,
      "coach_schedule.days": new Set(draft.weeklySlots.map((slot) => slot.weekday)).size,
      "coach_schedule.slots": draft.weeklySlots.length,
    });
    return schedule._id;
  },
});

const cancelAppointment = mutation({
  args: { learningProfileId: v.id("learningProfiles"), appointmentId: v.id("coachAppointmentOccurrences") },
  returns: v.null(),
  handler: async (ctx, args) => {
    if (!FEATURES.CALENDAR_GATED_ACCESS_ENABLED) throw new ConvexError({ code: "COACH_CAPABILITY_UNAVAILABLE" });
    const { userId, schedule } = await profileSchedule(ctx, args.learningProfileId);
    const appointment = await ctx.db.get(args.appointmentId);
    if (!schedule || !appointment || appointment.learningProfileId !== args.learningProfileId || appointment.scheduleId !== schedule._id) throw new ConvexError("Appointment not found");
    if (appointment.status !== "scheduled" || appointment.exceptionId) throw new ConvexError("Restore the existing one-day change before changing this appointment again");
    const now = Date.now();
    if (appointment.arrivedAt || appointment.startAt <= now) throw new ConvexError("This appointment has already started");
    const exceptionId = await ctx.db.insert("coachScheduleExceptions", {
      scheduleId: schedule._id, learningProfileId: args.learningProfileId, sourceLocalDate: appointment.sourceLocalDate,
      sourceStartMinute: appointment.sourceStartMinute,
      kind: "cancel", status: "active", timeZone: appointment.timeZone, scheduleRevision: schedule.revision, createdAt: now, updatedAt: now,
    });
    await ctx.db.patch(appointment._id, { status: "cancelled", exceptionId, cancelledAt: now, updatedAt: now });
    await setLearningPlanAppointmentAvailability(ctx, appointment._id, false, now);
    await emitSuccess(ctx, "coach_appointment_cancel", String(userId), {
      "coach_appointment.occurrence_id": String(appointment._id),
      "coach_appointment.start_at": appointment.startAt,
    });
    return null;
  },
});

const rescheduleAppointment = mutation({
  args: { learningProfileId: v.id("learningProfiles"), appointmentId: v.id("coachAppointmentOccurrences"), targetLocalDate: v.string(), targetStartMinute: v.number() },
  returns: v.id("coachAppointmentOccurrences"),
  handler: async (ctx, args) => {
    if (!FEATURES.CALENDAR_GATED_ACCESS_ENABLED) throw new ConvexError({ code: "COACH_CAPABILITY_UNAVAILABLE" });
    const { userId, schedule } = await profileSchedule(ctx, args.learningProfileId);
    const [appointment, entitlement] = await Promise.all([ctx.db.get(args.appointmentId), resolveCoachEntitlement(ctx, userId)]);
    if (!schedule || !appointment || appointment.learningProfileId !== args.learningProfileId || appointment.scheduleId !== schedule._id) throw new ConvexError("Appointment not found");
    if (appointment.status !== "scheduled" || appointment.exceptionId) throw new ConvexError("Restore the existing one-day change before changing this appointment again");
    const now = Date.now();
    if (appointment.arrivedAt || appointment.startAt <= now) throw new ConvexError("This appointment has already started");
    const cutoff = now - 7 * 86_400_000;
    const recent = schedule.recentReschedules.filter((value) => value >= cutoff);
    if (!entitlement.unrestricted && recent.length >= entitlement.settings.reschedulesPerRollingWeek) throw new ConvexError({ code: "COACH_RESCHEDULE_LIMIT" });
    const today = localDateAt(now, schedule.timeZone);
    if (args.targetLocalDate < today || args.targetLocalDate > addLocalDays(today, entitlement.settings.rescheduleHorizonDays)) throw new ConvexError("Choose a date within the reschedule window");
    if (!Number.isInteger(args.targetStartMinute) || args.targetStartMinute % entitlement.settings.timeIncrementMinutes !== 0 || args.targetStartMinute < 0 || args.targetStartMinute >= 1440) throw new ConvexError("Choose a valid appointment time");
    const startAt = instantForLocal(args.targetLocalDate, args.targetStartMinute, schedule.timeZone);
    if (startAt <= now) throw new ConvexError("Choose a future appointment time");
    const endAt = startAt + entitlement.settings.slotMinutes * 60_000;
    const conflicts = await ctx.db.query("coachAppointmentOccurrences").withIndex("by_learningProfileId_and_startAt", (q) => q.eq("learningProfileId", args.learningProfileId).gte("startAt", startAt - entitlement.settings.slotMinutes * 60_000).lte("startAt", endAt)).take(5);
    if (conflicts.some((item) => item._id !== appointment._id && (item.status === "scheduled" || item.status === "attended") && item.endAt > startAt)) throw new ConvexError({ code: "COACH_SCHEDULE_CONFLICT" });
    const exceptionId = await ctx.db.insert("coachScheduleExceptions", {
      scheduleId: schedule._id, learningProfileId: args.learningProfileId, sourceLocalDate: appointment.sourceLocalDate,
      sourceStartMinute: appointment.sourceStartMinute,
      kind: "reschedule", status: "active", targetLocalDate: args.targetLocalDate, targetStartMinute: args.targetStartMinute,
      timeZone: schedule.timeZone, scheduleRevision: schedule.revision, createdAt: now, updatedAt: now,
    });
    await ctx.db.patch(appointment._id, { status: "superseded", exceptionId, updatedAt: now });
    await setLearningPlanAppointmentAvailability(ctx, appointment._id, false, now);
    const targetId = await ctx.db.insert("coachAppointmentOccurrences", {
      scheduleId: schedule._id, learningProfileId: args.learningProfileId, sourceLocalDate: appointment.sourceLocalDate,
      sourceStartMinute: appointment.sourceStartMinute,
      localDate: args.targetLocalDate, timeZone: schedule.timeZone, startAt, endAt, scheduleRevision: schedule.revision,
      source: "rescheduled", status: "scheduled", exceptionId, createdAt: now, updatedAt: now,
    });
    await ctx.db.patch(schedule._id, { recentReschedules: [...recent, now], updatedAt: now });
    await ctx.scheduler.runAfter(0, internal.domains.learning_plan.interface.ensureForAppointment, { appointmentId: targetId });
    await emitSuccess(ctx, "coach_appointment_reschedule", String(userId), {
      "coach_appointment.source_occurrence_id": String(appointment._id),
      "coach_appointment.target_occurrence_id": String(targetId),
      "coach_appointment.start_at": startAt,
    });
    return targetId;
  },
});

const restoreAppointment = mutation({
  args: { learningProfileId: v.id("learningProfiles"), exceptionId: v.id("coachScheduleExceptions") },
  returns: v.null(),
  handler: async (ctx, args) => {
    if (!FEATURES.CALENDAR_GATED_ACCESS_ENABLED) throw new ConvexError({ code: "COACH_CAPABILITY_UNAVAILABLE" });
    const { userId, schedule } = await profileSchedule(ctx, args.learningProfileId);
    const exception = await ctx.db.get(args.exceptionId);
    if (!schedule || !exception || exception.scheduleId !== schedule._id || exception.status !== "active") throw new ConvexError("Schedule change not found");
    const now = Date.now();
    const entitlement = await resolveCoachEntitlement(ctx, userId);
    const source = await ctx.db.query("coachAppointmentOccurrences")
      .withIndex("by_schedule_sourceDate_sourceStart_source", (q) => q
        .eq("scheduleId", schedule._id)
        .eq("sourceLocalDate", exception.sourceLocalDate)
        .eq("sourceStartMinute", exception.sourceStartMinute)
        .eq("source", "recurring"))
      .order("desc")
      .first();
    if (!source || source.startAt <= now) throw new ConvexError("This appointment can no longer be restored");
    const conflicts = await ctx.db.query("coachAppointmentOccurrences")
      .withIndex("by_learningProfileId_and_startAt", (q) => q.eq("learningProfileId", args.learningProfileId).gte("startAt", source.startAt - entitlement.settings.slotMinutes * 60_000).lte("startAt", source.endAt))
      .take(5);
    if (conflicts.some((item) => item._id !== source._id && item.exceptionId !== exception._id && (item.status === "scheduled" || item.status === "attended") && item.endAt > source.startAt)) {
      throw new ConvexError({ code: "COACH_SCHEDULE_CONFLICT" });
    }
    const rescheduled = ctx.db.query("coachAppointmentOccurrences")
      .withIndex("by_exceptionId_and_source", (q) => q.eq("exceptionId", exception._id).eq("source", "rescheduled"));
    for await (const item of rescheduled) {
      if (item.status === "scheduled") {
        await ctx.db.patch(item._id, { status: "superseded", updatedAt: now });
      }
    }
    await ctx.db.patch(source._id, { status: "scheduled", exceptionId: undefined, cancelledAt: undefined, updatedAt: now });
    await setLearningPlanAppointmentAvailability(ctx, source._id, true, now);
    await ctx.db.patch(exception._id, { status: "reverted", revertedAt: now, updatedAt: now });
    await emitSuccess(ctx, "coach_appointment_restore", String(userId), {
      "coach_appointment.occurrence_id": String(source._id),
      "coach_appointment.start_at": source.startAt,
    });
    return null;
  },
});

export {
  getStatus,
  getSchedule,
  saveRecurringSchedule,
  cancelAppointment,
  rescheduleAppointment,
  restoreAppointment,
};
