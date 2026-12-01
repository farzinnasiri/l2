import { FEATURES } from "../../../src/constants/features";
import { v } from "convex/values";
import { internalMutation } from "../../_generated/server";
import { internal } from "../../_generated/api";
import { resolveCoachEntitlement } from "./policy";
import { materializeSchedule } from "./schedule";
import { localDateAt } from "../../platform/time/local_calendar";
import { reconcileMissedCoachAppointment } from "../learning_plan/coach_appointments";
import { invalidateCoachBrief } from "../coaching/briefs";

const dispatch = internalMutation({
  args: { cursor: v.optional(v.string()) },
  returns: v.object({ scheduled: v.number(), hasMore: v.boolean() }),
  handler: async (ctx, args) => {
    if (!FEATURES.CALENDAR_GATED_ACCESS_ENABLED) return { scheduled: 0, hasMore: false };
    const page = await ctx.db.query("coachSchedules")
      .withIndex("by_status_and_updatedAt", (q) => q.eq("status", "active"))
      .paginate({ numItems: 25, cursor: args.cursor ?? null });
    for (const schedule of page.page) {
      await ctx.scheduler.runAfter(0, internal.domains.coach_access.appointment_scheduler_interface.maintainSchedule, { scheduleId: schedule._id });
    }
    if (!args.cursor) {
      await ctx.scheduler.runAfter(0, internal.domains.coach_access.appointment_scheduler_interface.reconcileMisses, {});
      await ctx.scheduler.runAfter(0, internal.domains.coach_access.interface.releaseExpired, {});
    }
    if (!page.isDone) await ctx.scheduler.runAfter(0, internal.domains.coach_access.appointment_scheduler_interface.dispatch, { cursor: page.continueCursor });
    return { scheduled: page.page.length, hasMore: !page.isDone };
  },
});

const maintainSchedule = internalMutation({
  args: { scheduleId: v.id("coachSchedules") },
  returns: v.object({ inserted: v.number(), updated: v.number() }),
  handler: async (ctx, args) => {
    if (!FEATURES.CALENDAR_GATED_ACCESS_ENABLED) return { inserted: 0, updated: 0 };
    const schedule = await ctx.db.get(args.scheduleId);
    if (!schedule || schedule.status !== "active") return { inserted: 0, updated: 0 };
    const profile = await ctx.db.get(schedule.learningProfileId);
    if (!profile) return { inserted: 0, updated: 0 };
    const entitlement = await resolveCoachEntitlement(ctx, profile.userId);
    const result = await materializeSchedule(ctx, schedule, entitlement.settings);
    const now = Date.now();
    const upcoming = ctx.db.query("coachAppointmentOccurrences")
      .withIndex("by_learningProfileId_and_status_and_startAt", (q) => q
        .eq("learningProfileId", schedule.learningProfileId)
        .eq("status", "scheduled")
        .gte("startAt", now)
        .lte("startAt", now + 26 * 60 * 60_000));
    for await (const appointment of upcoming) {
      if (appointment.localDate !== localDateAt(now, appointment.timeZone)) continue;
      await ctx.scheduler.runAfter(0, internal.domains.learning_plan.interface.ensureForAppointment, { appointmentId: appointment._id });
    }
    return result;
  },
});

const reconcileMisses = internalMutation({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    if (!FEATURES.CALENDAR_GATED_ACCESS_ENABLED) return 0;
    const now = Date.now();
    const appointments = await ctx.db.query("coachAppointmentOccurrences")
      .withIndex("by_status_and_endAt", (q) => q.eq("status", "scheduled").lte("endAt", now - 5 * 60_000))
      .take(100);
    for (const appointment of appointments) {
      await ctx.db.patch(appointment._id, { status: "missed", missedAt: now, updatedAt: now });
      await reconcileMissedCoachAppointment(ctx, appointment, now);
      await invalidateCoachBrief(ctx, appointment.learningProfileId, now);
    }
    if (appointments.length === 100) await ctx.scheduler.runAfter(0, internal.domains.coach_access.appointment_scheduler_interface.reconcileMisses, {});
    return appointments.length;
  },
});

export {
  dispatch,
  maintainSchedule,
  reconcileMisses,
};
