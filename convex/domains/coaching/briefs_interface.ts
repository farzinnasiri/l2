import { v } from "convex/values";
import type { Doc } from "../../_generated/dataModel";
import { internalMutation } from "../../_generated/server";
import { resolveCoachEntitlement } from "../coach_access/policy";
import { addLocalDays, isoWeekday, localDateAt } from "../coach_access/time";
import { requireCompletedLearningProfile } from "../learning_profile/interface";

const BRIEF_SCHEMA_VERSION = 2;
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

    const [schedule, entitlement, recentAppointmentDocs, upcomingAppointmentDocs, missions, actions] = await Promise.all([
      ctx.db.query("coachSchedules").withIndex("by_learningProfileId", (q) => q.eq("learningProfileId", args.learningProfileId)).unique(),
      resolveCoachEntitlement(ctx, userId),
      ctx.db.query("coachAppointmentOccurrences").withIndex("by_learningProfileId_and_startAt", (q) => q.eq("learningProfileId", args.learningProfileId).gte("startAt", now - 28 * 86_400_000).lte("startAt", now)).order("desc").take(8),
      ctx.db.query("coachAppointmentOccurrences").withIndex("by_learningProfileId_and_startAt", (q) => q.eq("learningProfileId", args.learningProfileId).gt("startAt", now)).order("asc").take(8),
      ctx.db.query("masteryMissions").withIndex("by_learningProfileId_and_status_and_completedAt", (q) => q.eq("learningProfileId", args.learningProfileId).eq("status", "completed").gte("completedAt", now - 14 * 86_400_000)).order("desc").take(120),
      ctx.db.query("learningActions").withIndex("by_learningProfileId_and_lastSeenAt", (q) => q.eq("learningProfileId", args.learningProfileId)).order("desc").take(50),
    ]);
    const timeZone = schedule?.timeZone ?? "UTC";
    const today = localDateAt(now, timeZone);
    const recentAppointments = recentAppointmentDocs
      .filter((item) => item.status !== "superseded")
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
    const completed = missions.filter((mission) => mission.completedAt && mission.completedAt >= now - 14 * 86_400_000);
    const currentWeek = completed.filter((mission) => localDateAt(mission.completedAt!, timeZone) >= currentWeekStart);
    const previousWeek = completed.filter((mission) => {
      const date = localDateAt(mission.completedAt!, timeZone);
      return date >= previousWeekStart && date < currentWeekStart;
    });
    const split = (items: Doc<"masteryMissions">[], availability: "anytime" | "coach_window") => items.filter((mission) => (mission.availability ?? "coach_window") === availability).length;
    const activeDays = new Set(completed.map((mission) => localDateAt(mission.completedAt!, timeZone))).size;
    const currentAppointment = recentAppointmentDocs.find((item) => (item.status === "scheduled" || item.status === "attended") && item.startAt <= now && now < item.endAt);
    const nextAppointment = upcomingAppointmentDocs.find((item) => item.status === "scheduled");
    const cueKey = relationshipStance === "steady" ? undefined : `${relationshipStance}:${recentAppointments[0]?.startAt ?? today}`;
    const value = {
      learningProfileId: args.learningProfileId,
      schemaVersion: BRIEF_SCHEMA_VERSION,
      computedAt: now,
      dirty: false,
      currentOccurrenceId: currentAppointment?._id,
      nextOccurrenceAt: nextAppointment?.startAt,
      recentAppointments,
      currentWeekAnytimeCompleted: split(currentWeek, "anytime"),
      currentWeekCoachCompleted: split(currentWeek, "coach_window"),
      previousWeekAnytimeCompleted: split(previousWeek, "anytime"),
      previousWeekCoachCompleted: split(previousWeek, "coach_window"),
      recentLearningActions: actions
        .filter((action) => action.occurrenceCount >= 2)
        .slice(0, 5)
        .map((action) => ({ title: action.title, detail: action.detail, count: action.occurrenceCount })),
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
