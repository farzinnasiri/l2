import { v } from "convex/values";
import { internalMutation } from "../../_generated/server";
import { resolveCoachEntitlement } from "../coach_access/policy";
import { addLocalDays, isoWeekday, localDateAt } from "../../platform/time/local_calendar";
import { requireCompletedLearningProfile } from "../learning_profile/interface";
import { completedLearningActivitiesSince } from "../learning_plan/completed_activities";
import { listLearningFocuses } from "../learning_plan/learning_focus";
import { coachAppointmentHistory } from "../coach_access/appointment_history";

const BRIEF_SCHEMA_VERSION = 3;
const FRESH_FOR_MS = 5 * 60_000;

const getFresh = internalMutation({
  args: { learningProfileId: v.id("learningProfiles") },
  handler: async (ctx, args) => {
    const { userId } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const now = Date.now();
    const existing = await ctx.db.query("coachBriefs")
      .withIndex("by_learningProfileId", (q) => q.eq("learningProfileId", args.learningProfileId))
      .unique();
    if (existing && !existing.dirty && existing.schemaVersion === BRIEF_SCHEMA_VERSION && now - existing.computedAt < FRESH_FOR_MS) {
      return existing;
    }

    const [appointmentHistory, entitlement, completed, learningFocuses] = await Promise.all([
      coachAppointmentHistory(ctx, args.learningProfileId, {
        sinceAt: now - 28 * 86_400_000,
        now,
      }),
      resolveCoachEntitlement(ctx, userId),
      completedLearningActivitiesSince(ctx, args.learningProfileId, now - 14 * 86_400_000),
      listLearningFocuses(ctx, args.learningProfileId),
    ]);
    const timeZone = appointmentHistory.timeZone;
    const today = localDateAt(now, timeZone);
    const recentAppointments = appointmentHistory.recent
      .map((item) => ({
        startAt: item.startAt,
        status: item.status,
        lateChange: item.status === "cancelled" && Boolean(item.cancelledAt && item.startAt - item.cancelledAt < entitlement.settings.relationshipThresholds.lateChangeMinutes * 60_000),
      }));
    const recentMisses = recentAppointments.filter((item) => item.status === "missed").length;
    const recentLateChanges = recentAppointments.filter((item) => item.lateChange).length;
    const thresholds = entitlement.settings.relationshipThresholds;
    const relationshipStance = (recentAppointments.length >= thresholds.directRecentAppointments && recentMisses >= thresholds.directMisses) || recentLateChanges >= thresholds.directLateChanges
      ? "direct_reset" as const
      : (recentAppointments.length >= thresholds.mismatchRecentAppointments && recentMisses >= thresholds.mismatchMisses) || recentLateChanges >= thresholds.mismatchLateChanges
        ? "schedule_mismatch" as const
        : recentMisses >= thresholds.gentleMisses || recentLateChanges >= thresholds.gentleLateChanges
          ? "gentle_check_in" as const
          : "steady" as const;
    const currentWeekStart = addLocalDays(today, 1 - isoWeekday(today));
    const previousWeekStart = addLocalDays(currentWeekStart, -7);
    const currentWeek = completed.filter((item) => localDateAt(item.completedAt, timeZone) >= currentWeekStart);
    const previousWeek = completed.filter((item) => {
      const date = localDateAt(item.completedAt, timeZone);
      return date >= previousWeekStart && date < currentWeekStart;
    });
    const split = (items: typeof completed, availability: "anytime" | "coach_window") => items.filter((item) => item.availability === availability).length;
    const activeDays = new Set(completed.map((item) => localDateAt(item.completedAt, timeZone))).size;
    const cueKey = relationshipStance === "steady" ? undefined : `${relationshipStance}:${recentAppointments[0]?.startAt ?? today}`;
    const value = {
      learningProfileId: args.learningProfileId,
      schemaVersion: BRIEF_SCHEMA_VERSION,
      computedAt: now,
      dirty: false,
      currentOccurrenceId: appointmentHistory.currentAppointmentId,
      nextOccurrenceAt: appointmentHistory.nextAppointmentAt,
      recentAppointments,
      currentWeekAnytimeCompleted: split(currentWeek, "anytime"),
      currentWeekCoachCompleted: split(currentWeek, "coach_window"),
      previousWeekAnytimeCompleted: split(previousWeek, "anytime"),
      previousWeekCoachCompleted: split(previousWeek, "coach_window"),
      recentLearningActions: learningFocuses
        .slice(0, 5)
        .map((focus) => ({ title: focus.title, detail: focus.detail, count: focus.count })),
      activeDays,
      relationshipStance,
      cueKey,
      consumedCueKey: existing?.consumedCueKey,
      updatedAt: now,
    };
    if (existing) {
      await ctx.db.replace(existing._id, value);
      return await ctx.db.get(existing._id);
    }
    const id = await ctx.db.insert("coachBriefs", value);
    return await ctx.db.get(id);
  },
});

const consumeCue = internalMutation({
  args: { learningProfileId: v.id("learningProfiles"), cueKey: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireCompletedLearningProfile(ctx, args.learningProfileId);
    if (!args.cueKey) return null;
    const brief = await ctx.db.query("coachBriefs").withIndex("by_learningProfileId", (q) => q.eq("learningProfileId", args.learningProfileId)).unique();
    if (brief?.cueKey === args.cueKey && brief.consumedCueKey !== args.cueKey) {
      await ctx.db.patch(brief._id, { consumedCueKey: args.cueKey, updatedAt: Date.now() });
    }
    return null;
  },
});

export {
  getFresh,
  consumeCue,
};
