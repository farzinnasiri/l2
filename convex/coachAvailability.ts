import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx } from "./_generated/server";
import {
  coachOccurrenceSourceValidator,
  coachOccurrenceStatusValidator,
  coachPolicySettingsValidator,
  coachScheduleAllowanceValidator,
  coachScheduleDraftValidator,
  coachScheduleSlotValidator,
} from "./validators";
import { requireCompletedLearningProfile } from "./learningProfiles";
import { coachScheduleAllowance, effectiveCoachPolicy } from "./lib/coachAvailability/policy";
import { materializeSchedule, validateScheduleDraft } from "./lib/coachAvailability/schedule";
import { ensureScheduleForSetup } from "./lib/coachAvailability/setup";
import { addLocalDays, instantForLocal, localDateAt, nextLocalMidnight } from "./lib/coachAvailability/time";
import type { CoachCapability, CoachPolicySettings } from "../src/types/coach-availability";
import { internal } from "./_generated/api";
import { emitSuccess } from "./lib/observability";
import { activeCoachOccurrence, nextCoachWindow } from "./lib/coachAvailability/occurrences";

const occurrenceViewValidator = v.object({
  id: v.id("coachAppointmentOccurrences"),
  localDate: v.string(),
  timeZone: v.string(),
  startAt: v.number(),
  endAt: v.number(),
  status: coachOccurrenceStatusValidator,
  source: coachOccurrenceSourceValidator,
  exceptionId: v.optional(v.id("coachScheduleExceptions")),
});

const capabilityDecisionValidator = v.object({
  allowed: v.boolean(),
  code: v.optional(v.string()),
  availableAt: v.optional(v.number()),
  occurrenceId: v.optional(v.id("coachAppointmentOccurrences")),
  leaseExpiresAt: v.optional(v.number()),
});

const capabilitiesValidator = v.object({
  general_chat: capabilityDecisionValidator,
  conversation_focus: capabilityDecisionValidator,
  reading_lab_start: capabilityDecisionValidator,
  reading_lab_discuss: capabilityDecisionValidator,
  roleplay_start: capabilityDecisionValidator,
  roleplay_suggestion: capabilityDecisionValidator,
  roleplay_turn: capabilityDecisionValidator,
  roleplay_coach_help: capabilityDecisionValidator,
  guided_learning_start: capabilityDecisionValidator,
  guided_learning_turn: capabilityDecisionValidator,
  structured_resume: capabilityDecisionValidator,
  structured_finalize: capabilityDecisionValidator,
});

function occurrenceView(item: Doc<"coachAppointmentOccurrences"> | null) {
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
  now: number;
}) {
  const result = {} as Record<CoachCapability, { allowed: boolean; code?: string; availableAt?: number; occurrenceId?: Id<"coachAppointmentOccurrences">; leaseExpiresAt?: number }>;
  const structured = new Set(input.policy.enabledStructuredFlows);
  const availableAt = input.next?.startAt;
  const available = input.unrestricted || Boolean(input.active);
  const unavailable = { allowed: false, code: "COACH_CAPABILITY_UNAVAILABLE", ...(availableAt ? { availableAt } : {}) };
  const allowed = { allowed: true, ...(input.active ? { occurrenceId: input.active._id, leaseExpiresAt: input.active.endAt + input.policy.structuredFlowGraceMinutes * 60_000 } : {}) };
  const freeConversationOpen = !input.active?.freeConversationEndsAt || input.now < input.active.freeConversationEndsAt;
  result.general_chat = input.unrestricted
    ? allowed
    : input.active
      ? freeConversationOpen ? allowed : { allowed: false, code: "COACH_FREE_CONVERSATION_ENDED", availableAt }
      : input.remaining > 0 ? { allowed: true } : { allowed: false, code: "COACH_DAILY_BUDGET_EXHAUSTED", availableAt };
  result.conversation_focus = available ? allowed : unavailable;
  result.reading_lab_start = available && structured.has("reading_lab") ? allowed : unavailable;
  result.reading_lab_discuss = available && structured.has("reading_lab") ? allowed : unavailable;
  result.roleplay_start = available && structured.has("roleplay") ? allowed : unavailable;
  result.roleplay_suggestion = available && structured.has("roleplay") ? allowed : unavailable;
  result.roleplay_turn = available && structured.has("roleplay") ? allowed : unavailable;
  result.roleplay_coach_help = available && structured.has("roleplay") ? allowed : unavailable;
  result.guided_learning_start = available && structured.has("guided_learning") ? allowed : unavailable;
  result.guided_learning_turn = available && structured.has("guided_learning") ? allowed : unavailable;
  result.structured_resume = available ? allowed : unavailable;
  result.structured_finalize = available ? allowed : unavailable;
  return result;
}

async function profileSchedule(ctx: Parameters<typeof requireCompletedLearningProfile>[0], learningProfileId: Id<"learningProfiles">) {
  const owned = await requireCompletedLearningProfile(ctx, learningProfileId);
  const schedule = await ctx.db.query("coachSchedules").withIndex("by_learningProfileId", (q) => q.eq("learningProfileId", learningProfileId)).unique();
  return { ...owned, schedule };
}

async function setOccurrenceMissionsBlocked(
  ctx: MutationCtx,
  occurrenceId: Id<"coachAppointmentOccurrences">,
  blocked: boolean,
) {
  const plan = await ctx.db.query("masteryPlans").withIndex("by_appointmentOccurrenceId", (q) => q.eq("appointmentOccurrenceId", occurrenceId)).unique();
  if (!plan) return;
  const missions = await ctx.db.query("masteryMissions").withIndex("by_planId_and_ordinal", (q) => q.eq("planId", plan._id)).take(12);
  for (const mission of missions) {
    const coachWindow = (mission.availability ?? (mission.launch.kind === "practice" || mission.launch.kind === "digest" || mission.launch.kind === "capture" ? "anytime" : "coach_window")) === "coach_window";
    if (coachWindow && (blocked ? mission.status === "pending" : mission.status === "blocked")) {
      await ctx.db.patch(mission._id, { status: blocked ? "blocked" : "pending", updatedAt: Date.now() });
    }
  }
}

export const getStatus = query({
  args: { learningProfileId: v.id("learningProfiles"), presentationNow: v.number() },
  returns: v.object({
    state: v.union(v.literal("limited"), v.literal("available")),
    accessMode: v.union(v.literal("limited"), v.literal("available"), v.literal("unrestricted")),
    scheduleRequired: v.boolean(),
    timeZone: v.string(),
    presentationNow: v.number(),
    nextTransitionAt: v.union(v.number(), v.null()),
    activeOccurrence: v.union(occurrenceViewValidator, v.null()),
    nextOccurrence: v.union(occurrenceViewValidator, v.null()),
    nextAvailabilityWindow: v.union(v.null(), v.object({ startAt: v.number(), endAt: v.number() })),
    limitedChat: v.object({ limit: v.number(), used: v.number(), reserved: v.number(), remaining: v.number(), sessionLimit: v.number(), sessionsUsed: v.number(), sessionsRemaining: v.number(), resetsAt: v.number() }),
    freeConversation: v.object({ startedAt: v.union(v.number(), v.null()), endsAt: v.union(v.number(), v.null()) }),
    capabilities: capabilitiesValidator,
    policy: coachPolicySettingsValidator,
  }),
  handler: async (ctx, args) => {
    const { userId, schedule } = await profileSchedule(ctx, args.learningProfileId);
    const policy = await effectiveCoachPolicy(ctx, userId);
    const timeZone = schedule?.timeZone ?? "UTC";
    const localDate = localDateAt(args.presentationNow, timeZone);
    const [usage, active, upcomingWindow] = await Promise.all([
      ctx.db.query("coachUsageDays").withIndex("by_learningProfileId_and_localDate", (q) => q.eq("learningProfileId", args.learningProfileId).eq("localDate", localDate)).unique(),
      activeCoachOccurrence(ctx, args.learningProfileId, args.presentationNow),
      nextCoachWindow(ctx, args.learningProfileId, args.presentationNow),
    ]);
    const next = upcomingWindow?.occurrence ?? null;
    const unrestricted = policy.unrestricted;
    const used = usage?.limitedTurnsUsed ?? 0;
    const reserved = usage?.limitedTurnsReserved ?? 0;
    const remaining = unrestricted ? policy.settings.limitedGeneralTurnsPerLocalDay : Math.max(0, policy.settings.limitedGeneralTurnsPerLocalDay - used - reserved);
    const sessionsUsed = usage?.limitedSessionsUsed ?? 0;
    const nextTransitionAt = [
      active?.endAt,
      next?.startAt,
      policy.accessGrantExpiresAt,
    ].filter((value): value is number => value !== undefined && value > args.presentationNow)
      .sort((a, b) => a - b)[0] ?? null;
    return {
      state: active || unrestricted ? "available" as const : "limited" as const,
      accessMode: unrestricted ? "unrestricted" as const : active ? "available" as const : "limited" as const,
      scheduleRequired: !schedule && !unrestricted,
      timeZone,
      presentationNow: args.presentationNow,
      nextTransitionAt,
      activeOccurrence: occurrenceView(active),
      nextOccurrence: occurrenceView(next),
      nextAvailabilityWindow: upcomingWindow
        ? { startAt: upcomingWindow.startAt, endAt: upcomingWindow.endAt }
        : null,
      limitedChat: {
        limit: policy.settings.limitedGeneralTurnsPerLocalDay,
        used,
        reserved,
        remaining,
        sessionLimit: policy.settings.limitedSessionsPerLocalDay,
        sessionsUsed,
        sessionsRemaining: unrestricted ? policy.settings.limitedSessionsPerLocalDay : Math.max(0, policy.settings.limitedSessionsPerLocalDay - sessionsUsed),
        resetsAt: nextLocalMidnight(args.presentationNow, timeZone),
      },
      freeConversation: { startedAt: active?.freeConversationStartedAt ?? null, endsAt: active?.freeConversationEndsAt ?? null },
      capabilities: decisions({ unrestricted, active, next, remaining, policy: policy.settings, now: args.presentationNow }),
      policy: policy.settings,
    };
  },
});

export const getSchedule = query({
  args: { learningProfileId: v.id("learningProfiles"), presentationNow: v.number() },
  returns: v.object({
    schedule: v.union(v.null(), v.object({
      id: v.id("coachSchedules"), timeZone: v.string(), weeklySlots: v.array(coachScheduleSlotValidator), revision: v.number(), notificationsEnabled: v.boolean(), reminderOffsetMinutes: v.number(),
    })),
    upcoming: v.array(occurrenceViewValidator),
    policy: coachPolicySettingsValidator,
    allowance: coachScheduleAllowanceValidator,
    hasUnrestrictedAccess: v.boolean(),
  }),
  handler: async (ctx, args) => {
    const { userId, schedule } = await profileSchedule(ctx, args.learningProfileId);
    const [policy, upcoming] = await Promise.all([
      effectiveCoachPolicy(ctx, userId),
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
      upcoming: upcoming.map((item) => occurrenceView(item)!),
      policy: policy.settings,
      allowance: coachScheduleAllowance(policy.settings, policy.unrestricted),
      hasUnrestrictedAccess: policy.unrestricted,
    };
  },
});

export const saveRecurringSchedule = mutation({
  args: { learningProfileId: v.id("learningProfiles"), expectedRevision: v.optional(v.number()), draft: coachScheduleDraftValidator },
  returns: v.id("coachSchedules"),
  handler: async (ctx, args) => {
    const { userId, schedule } = await profileSchedule(ctx, args.learningProfileId);
    const policy = await effectiveCoachPolicy(ctx, userId);
    const draft = validateScheduleDraft(args.draft, policy.settings, policy.unrestricted);
    if (!schedule) {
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
    const remindersChanged = schedule.notificationsEnabled !== (policy.settings.notificationsEnabled && draft.notificationsEnabled)
      || schedule.reminderOffsetMinutes !== draft.reminderOffsetMinutes;
    if (!patternChanged && !remindersChanged) return schedule._id;
    if (args.expectedRevision !== undefined && schedule.revision !== args.expectedRevision) throw new ConvexError({ code: "COACH_SCHEDULE_CONFLICT" });
    const now = Date.now();
    const cutoff = now - 7 * 86_400_000;
    const recentPatternEdits = schedule.recentPatternEdits.filter((value) => value >= cutoff);
    if (patternChanged && !policy.unrestricted && recentPatternEdits.length >= policy.settings.recurringEditsPerRollingWeek) throw new ConvexError({ code: "COACH_SCHEDULE_CHANGE_LIMIT" });
    const revision = schedule.revision + 1;
    const tomorrow = addLocalDays(localDateAt(now, schedule.timeZone), 1);
    if (patternChanged) {
      const futureExceptions = ctx.db.query("coachScheduleExceptions")
        .withIndex("by_scheduleId_and_status_and_sourceLocalDate", (q) => q
          .eq("scheduleId", schedule._id)
          .eq("status", "active")
          .gte("sourceLocalDate", tomorrow));
      for await (const exception of futureExceptions) {
        await ctx.db.patch(exception._id, { status: "superseded", supersededAt: now, updatedAt: now });
      }
    }
    await ctx.db.patch(schedule._id, {
      timeZone: draft.timeZone,
      weeklySlots: draft.weeklySlots,
      policyVersion: policy.version,
      revision,
      notificationsEnabled: policy.settings.notificationsEnabled && draft.notificationsEnabled,
      reminderOffsetMinutes: draft.reminderOffsetMinutes,
      recentPatternEdits: patternChanged ? [...recentPatternEdits, now] : recentPatternEdits,
      updatedAt: now,
    });
    const updated = await ctx.db.get(schedule._id);
    if (!updated) throw new ConvexError("Could not update coach schedule");
    if (patternChanged) {
      await materializeSchedule(ctx, updated, policy.settings, now, addLocalDays(localDateAt(now, draft.timeZone), 1));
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

export const cancelOccurrence = mutation({
  args: { learningProfileId: v.id("learningProfiles"), occurrenceId: v.id("coachAppointmentOccurrences") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { userId, schedule } = await profileSchedule(ctx, args.learningProfileId);
    const occurrence = await ctx.db.get(args.occurrenceId);
    if (!schedule || !occurrence || occurrence.learningProfileId !== args.learningProfileId || occurrence.scheduleId !== schedule._id) throw new ConvexError("Appointment not found");
    if (occurrence.status !== "scheduled" || occurrence.exceptionId) throw new ConvexError("Restore the existing one-day change before changing this appointment again");
    const now = Date.now();
    if (occurrence.arrivedAt || occurrence.startAt <= now) throw new ConvexError("This appointment has already started");
    const exceptionId = await ctx.db.insert("coachScheduleExceptions", {
      scheduleId: schedule._id, learningProfileId: args.learningProfileId, sourceLocalDate: occurrence.sourceLocalDate,
      sourceStartMinute: occurrence.sourceStartMinute,
      kind: "cancel", status: "active", timeZone: occurrence.timeZone, scheduleRevision: schedule.revision, createdAt: now, updatedAt: now,
    });
    await ctx.db.patch(occurrence._id, { status: "cancelled", exceptionId, cancelledAt: now, updatedAt: now });
    await setOccurrenceMissionsBlocked(ctx, occurrence._id, true);
    await emitSuccess(ctx, "coach_appointment_cancel", String(userId), {
      "coach_appointment.occurrence_id": String(occurrence._id),
      "coach_appointment.start_at": occurrence.startAt,
    });
    return null;
  },
});

export const rescheduleOccurrence = mutation({
  args: { learningProfileId: v.id("learningProfiles"), occurrenceId: v.id("coachAppointmentOccurrences"), targetLocalDate: v.string(), targetStartMinute: v.number() },
  returns: v.id("coachAppointmentOccurrences"),
  handler: async (ctx, args) => {
    const { userId, schedule } = await profileSchedule(ctx, args.learningProfileId);
    const [occurrence, policy] = await Promise.all([ctx.db.get(args.occurrenceId), effectiveCoachPolicy(ctx, userId)]);
    if (!schedule || !occurrence || occurrence.learningProfileId !== args.learningProfileId || occurrence.scheduleId !== schedule._id) throw new ConvexError("Appointment not found");
    if (occurrence.status !== "scheduled" || occurrence.exceptionId) throw new ConvexError("Restore the existing one-day change before changing this appointment again");
    const now = Date.now();
    if (occurrence.arrivedAt || occurrence.startAt <= now) throw new ConvexError("This appointment has already started");
    const cutoff = now - 7 * 86_400_000;
    const recent = schedule.recentReschedules.filter((value) => value >= cutoff);
    if (!policy.unrestricted && recent.length >= policy.settings.reschedulesPerRollingWeek) throw new ConvexError({ code: "COACH_RESCHEDULE_LIMIT" });
    const today = localDateAt(now, schedule.timeZone);
    if (args.targetLocalDate < today || args.targetLocalDate > addLocalDays(today, policy.settings.rescheduleHorizonDays)) throw new ConvexError("Choose a date within the reschedule window");
    if (args.targetStartMinute % policy.settings.timeIncrementMinutes !== 0 || args.targetStartMinute < 0 || args.targetStartMinute + policy.settings.slotMinutes > 1440) throw new ConvexError("Choose a valid appointment time");
    const startAt = instantForLocal(args.targetLocalDate, args.targetStartMinute, schedule.timeZone);
    if (startAt <= now) throw new ConvexError("Choose a future appointment time");
    const endAt = startAt + policy.settings.slotMinutes * 60_000;
    const conflicts = await ctx.db.query("coachAppointmentOccurrences").withIndex("by_learningProfileId_and_startAt", (q) => q.eq("learningProfileId", args.learningProfileId).gte("startAt", startAt - policy.settings.slotMinutes * 60_000).lte("startAt", endAt)).take(5);
    if (conflicts.some((item) => item._id !== occurrence._id && (item.status === "scheduled" || item.status === "attended") && item.endAt > startAt)) throw new ConvexError({ code: "COACH_SCHEDULE_CONFLICT" });
    const exceptionId = await ctx.db.insert("coachScheduleExceptions", {
      scheduleId: schedule._id, learningProfileId: args.learningProfileId, sourceLocalDate: occurrence.sourceLocalDate,
      sourceStartMinute: occurrence.sourceStartMinute,
      kind: "reschedule", status: "active", targetLocalDate: args.targetLocalDate, targetStartMinute: args.targetStartMinute,
      timeZone: schedule.timeZone, scheduleRevision: schedule.revision, createdAt: now, updatedAt: now,
    });
    await ctx.db.patch(occurrence._id, { status: "superseded", exceptionId, updatedAt: now });
    await setOccurrenceMissionsBlocked(ctx, occurrence._id, true);
    const targetId = await ctx.db.insert("coachAppointmentOccurrences", {
      scheduleId: schedule._id, learningProfileId: args.learningProfileId, sourceLocalDate: occurrence.sourceLocalDate,
      sourceStartMinute: occurrence.sourceStartMinute,
      localDate: args.targetLocalDate, timeZone: schedule.timeZone, startAt, endAt, scheduleRevision: schedule.revision,
      source: "rescheduled", status: "scheduled", exceptionId, createdAt: now, updatedAt: now,
    });
    await ctx.db.patch(schedule._id, { recentReschedules: [...recent, now], updatedAt: now });
    await ctx.scheduler.runAfter(0, internal.mastery.ensureForOccurrence, { occurrenceId: targetId });
    await emitSuccess(ctx, "coach_appointment_reschedule", String(userId), {
      "coach_appointment.source_occurrence_id": String(occurrence._id),
      "coach_appointment.target_occurrence_id": String(targetId),
      "coach_appointment.start_at": startAt,
    });
    return targetId;
  },
});

export const restoreOccurrence = mutation({
  args: { learningProfileId: v.id("learningProfiles"), exceptionId: v.id("coachScheduleExceptions") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { userId, schedule } = await profileSchedule(ctx, args.learningProfileId);
    const exception = await ctx.db.get(args.exceptionId);
    if (!schedule || !exception || exception.scheduleId !== schedule._id || exception.status !== "active") throw new ConvexError("Schedule change not found");
    const now = Date.now();
    const policy = await effectiveCoachPolicy(ctx, userId);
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
      .withIndex("by_learningProfileId_and_startAt", (q) => q.eq("learningProfileId", args.learningProfileId).gte("startAt", source.startAt - policy.settings.slotMinutes * 60_000).lte("startAt", source.endAt))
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
    await setOccurrenceMissionsBlocked(ctx, source._id, false);
    await ctx.db.patch(exception._id, { status: "reverted", revertedAt: now, updatedAt: now });
    await emitSuccess(ctx, "coach_appointment_restore", String(userId), {
      "coach_appointment.occurrence_id": String(source._id),
      "coach_appointment.start_at": source.startAt,
    });
    return null;
  },
});
