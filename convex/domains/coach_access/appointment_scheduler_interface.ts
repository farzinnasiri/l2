import { v } from "convex/values";
import { internalMutation } from "../../_generated/server";
import { internal } from "../../_generated/api";
import { resolveCoachEntitlement } from "./policy";
import { materializeSchedule } from "./schedule";

const dispatch = internalMutation({
  args: { cursor: v.optional(v.string()) },
  returns: v.object({ scheduled: v.number(), hasMore: v.boolean() }),
  handler: async (ctx, args) => {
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
      await ctx.scheduler.runAfter(0, internal.domains.learning_plan.interface.ensureForAppointment, { appointmentId: appointment._id });
    }
    return result;
  },
});

const reconcileMisses = internalMutation({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    const now = Date.now();
    const appointments = await ctx.db.query("coachAppointmentOccurrences")
      .withIndex("by_status_and_endAt", (q) => q.eq("status", "scheduled").lte("endAt", now - 5 * 60_000))
      .take(100);
    for (const appointment of appointments) {
      await ctx.db.patch(appointment._id, { status: "missed", missedAt: now, updatedAt: now });
      const plan = await ctx.db.query("masteryPlans").withIndex("by_appointmentOccurrenceId", (q) => q.eq("appointmentOccurrenceId", appointment._id)).unique();
      if (!plan) continue;
      const activities = await ctx.db.query("masteryMissions").withIndex("by_planId_and_ordinal", (q) => q.eq("planId", plan._id)).take(12);
      for (const activity of activities) {
        if ((activity.availability ?? (activity.launch.kind === "practice" || activity.launch.kind === "digest" || activity.launch.kind === "capture" ? "anytime" : "coach_window")) === "coach_window" && activity.status === "pending") {
          await ctx.db.patch(activity._id, { status: "blocked", updatedAt: now });
        }
      }
      const brief = await ctx.db.query("coachBriefs").withIndex("by_learningProfileId", (q) => q.eq("learningProfileId", appointment.learningProfileId)).unique();
      if (brief && !brief.dirty) await ctx.db.patch(brief._id, { dirty: true, updatedAt: now });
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
