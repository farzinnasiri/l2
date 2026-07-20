import { ConvexError, v } from "convex/values";
import { internalMutation, mutation, query, type MutationCtx } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import { requireCompletedLearningProfile } from "./learningProfiles";
import { collectLearningPlanState, completeLearningActivity, learningActivityCompletionEvidence } from "./domains/learning_plan/evidence";
import { learningPlanOverview } from "./domains/learning_plan/overview";
import { LEARNING_PLAN_MAX_DAILY_ACTIVITIES, LEARNING_PLAN_POLICY_VERSION } from "./domains/learning_plan/policy";
import { planDailyActivities, type PlannedActivity } from "./domains/learning_plan/planner";
import { validatedLocalDate } from "./domains/learning_plan/time";
import { emitSuccess } from "./platform/observability/wide_events";
import { resolveCoachEntitlement } from "./domains/coach_access/policy";
import { instantForLocal, addLocalDays } from "./domains/coach_access/time";
import { activeCoachAppointment, coachAppointmentForRange } from "./domains/coach_access/appointments";
import type { LearningActivityLaunch } from "../src/domains/learning-plan/model";

const dateArgs = {
  learningProfileId: v.id("learningProfiles"),
  localDate: v.string(),
  timeZone: v.string(),
};

async function insertActivities(ctx: MutationCtx, input: {
  plan: Doc<"masteryPlans">;
  activities: PlannedActivity[];
  cycle: 0 | 1;
  startOrdinal: number;
}) {
  const now = Date.now();
  for (const [index, activity] of input.activities.entries()) {
    await ctx.db.insert("masteryMissions", {
      planId: input.plan._id,
      learningProfileId: input.plan.learningProfileId,
      language: input.plan.language,
      ordinal: input.startOrdinal + index,
      cycle: input.cycle,
      activityId: activity.activityId,
      family: activity.family,
      title: activity.title,
      detail: activity.detail,
      reasonCode: activity.reasonCode,
      status: "pending",
      launch: storedActivityLaunch(activity.launch),
      availability: activity.availability,
      selectionScore: activity.selectionScore,
      createdAt: now,
      updatedAt: now,
    });
  }
}

function storedActivityLaunch(launch: LearningActivityLaunch): Doc<"masteryMissions">["launch"] {
  if (launch.kind === "reading") {
    return { kind: "digest", digestItemId: launch.readingId as Doc<"digestItems">["_id"] };
  }
  if (launch.kind === "reading_lab") {
    const { interestAreaId, ...rest } = launch;
    return { ...rest, domainId: interestAreaId };
  }
  if (launch.kind === "capture") {
    const { interestAreaId, ...rest } = launch;
    return { ...rest, domainId: interestAreaId };
  }
  return launch;
}

function learningActivityLaunch(activity: Doc<"masteryMissions">) {
  if (activity.launch.kind === "digest") {
    return { kind: "reading" as const, readingId: activity.launch.digestItemId };
  }
  if (activity.launch.kind === "reading_lab" || activity.launch.kind === "capture") {
    const { domainId, ...rest } = activity.launch;
    return { ...rest, interestAreaId: domainId };
  }
  return activity.launch;
}

export const getOverview = query({
  args: dateArgs,
  handler: async (ctx, args) => {
    const { userId } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    return await learningPlanOverview(ctx, { userId, ...args });
  },
});

export const ensureToday = mutation({
  args: dateArgs,
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const now = Date.now();
    const localDate = validatedLocalDate(args.localDate, args.timeZone, now);
    const existing = await ctx.db.query("masteryPlans")
      .withIndex("by_learningProfileId_and_localDate", (q) =>
        q.eq("learningProfileId", learningProfile._id).eq("localDate", localDate),
      )
      .unique();
    if (existing) return existing._id;
    const dayStart = instantForLocal(localDate, 0, args.timeZone);
    const dayEnd = instantForLocal(addLocalDays(localDate, 1), 0, args.timeZone);
    const [state, entitlement, appointment] = await Promise.all([
      collectLearningPlanState(ctx, { userId, ...args, localDate, now }),
      resolveCoachEntitlement(ctx, userId),
      coachAppointmentForRange(ctx, learningProfile._id, dayStart, dayEnd),
    ]);
    const planned = planDailyActivities(state, {
      coachWindow: Boolean(appointment),
      coachActivityCount: appointment ? entitlement.settings.appointmentMissionCounts[state.trainingRhythm] : 0,
    });
    const planId = await ctx.db.insert("masteryPlans", {
      learningProfileId: learningProfile._id,
      language: learningProfile.language,
      localDate,
      timeZone: args.timeZone,
      status: "active",
      policyVersion: LEARNING_PLAN_POLICY_VERSION,
      cycle: 0,
      swapUsed: false,
      supplementalAdded: false,
      createdAt: now,
      updatedAt: now,
      appointmentOccurrenceId: appointment?._id,
      scheduleRevision: appointment?.scheduleRevision,
    });
    const plan = await ctx.db.get(planId);
    if (!plan) throw new ConvexError("Could not create today's plan");
    await insertActivities(ctx, { plan, activities: planned.activities, cycle: 0, startOrdinal: 0 });
    await emitSuccess(ctx, "mastery_plan_create", String(userId), {
      "mastery.plan_id": String(planId),
      "mastery.language": learningProfile.language,
      "mastery.mission_count": planned.activities.length,
    });
    return planId;
  },
});

export const ensureForAppointment = internalMutation({
  args: { appointmentId: v.id("coachAppointmentOccurrences") },
  returns: v.union(v.null(), v.id("masteryPlans")),
  handler: async (ctx, args) => {
    const appointment = await ctx.db.get(args.appointmentId);
    if (!appointment || (appointment.status !== "scheduled" && appointment.status !== "attended")) return null;
    const learningProfile = await ctx.db.get(appointment.learningProfileId);
    if (!learningProfile || learningProfile.setupStatus !== "completed") return null;
    const [existing, state, entitlement] = await Promise.all([
      ctx.db.query("masteryPlans").withIndex("by_learningProfileId_and_localDate", (q) => q.eq("learningProfileId", learningProfile._id).eq("localDate", appointment.localDate)).unique(),
      collectLearningPlanState(ctx, { userId: learningProfile.userId, learningProfileId: learningProfile._id, localDate: appointment.localDate, timeZone: appointment.timeZone, now: Date.now() }),
      resolveCoachEntitlement(ctx, learningProfile.userId),
    ]);
    const planned = planDailyActivities(state, {
      coachWindow: true,
      coachActivityCount: entitlement.settings.appointmentMissionCounts[state.trainingRhythm],
    });
    if (existing) {
      const activities = await ctx.db.query("masteryMissions").withIndex("by_planId_and_ordinal", (q) => q.eq("planId", existing._id)).take(12);
      const live = activities.filter((activity) => activity.status !== "replaced");
      const existingIds = new Set(live.map((activity) => activity.activityId));
      const additions = planned.activities.filter((activity) => activity.availability === "coach_window" && !existingIds.has(activity.activityId)).slice(0, LEARNING_PLAN_MAX_DAILY_ACTIVITIES - live.length);
      await ctx.db.patch(existing._id, { appointmentOccurrenceId: appointment._id, scheduleRevision: appointment.scheduleRevision, updatedAt: Date.now() });
      const updated = await ctx.db.get(existing._id);
      if (updated && additions.length) await insertActivities(ctx, { plan: updated, activities: additions, cycle: existing.cycle, startOrdinal: live.length });
      return existing._id;
    }
    const now = Date.now();
    const planId = await ctx.db.insert("masteryPlans", {
      learningProfileId: learningProfile._id,
      language: learningProfile.language,
      localDate: appointment.localDate,
      timeZone: appointment.timeZone,
      status: "active",
      policyVersion: LEARNING_PLAN_POLICY_VERSION,
      cycle: 0,
      swapUsed: false,
      supplementalAdded: false,
      appointmentOccurrenceId: appointment._id,
      scheduleRevision: appointment.scheduleRevision,
      createdAt: now,
      updatedAt: now,
    });
    const plan = await ctx.db.get(planId);
    if (plan) await insertActivities(ctx, { plan, activities: planned.activities, cycle: 0, startOrdinal: 0 });
    return planId;
  },
});

export const openActivity = mutation({
  args: { learningProfileId: v.id("learningProfiles"), activityId: v.id("masteryMissions") },
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const activity = await ctx.db.get(args.activityId);
    if (!activity || activity.learningProfileId !== learningProfile._id) throw new ConvexError("Activity not found");
    if (activity.status === "completed" || activity.status === "replaced") {
      throw new ConvexError("This Activity is no longer available");
    }
    if (activity.status === "blocked") throw new ConvexError("This Activity needs to be swapped");
    const availability = activity.availability ?? (activity.launch.kind === "practice" || activity.launch.kind === "digest" || activity.launch.kind === "capture" ? "anytime" : "coach_window");
    if (availability === "coach_window") {
      const entitlement = await resolveCoachEntitlement(ctx, userId);
      if (!entitlement.unrestricted) {
        const now = Date.now();
        if (!await activeCoachAppointment(ctx, learningProfile._id, now)) {
          throw new ConvexError({ code: "COACH_CAPABILITY_UNAVAILABLE" });
        }
      }
    }
    if (activity.status === "pending") {
      await ctx.db.patch(args.activityId, { status: "in_progress", startedAt: Date.now(), updatedAt: Date.now() });
    }
    await emitSuccess(ctx, "mastery_mission_open", String(userId), {
      "mastery.mission_id": String(activity._id),
      "mastery.activity_id": activity.activityId,
      "mastery.family": activity.family,
      "mastery.launch_kind": activity.launch.kind,
    });
    return learningActivityLaunch(activity);
  },
});

export const checkProgress = mutation({
  args: { learningProfileId: v.id("learningProfiles"), activityId: v.id("masteryMissions") },
  returns: v.union(
    v.literal("completed"),
    v.literal("already_complete"),
    v.literal("not_complete"),
  ),
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const activity = await ctx.db.get(args.activityId);
    if (!activity || activity.learningProfileId !== learningProfile._id || activity.status === "replaced") {
      throw new ConvexError("Activity not found");
    }
    if (activity.status === "completed") return "already_complete" as const;
    const sourceId = await learningActivityCompletionEvidence(ctx, activity);
    const result = sourceId ? "completed" as const : "not_complete" as const;
    if (sourceId) {
      await completeLearningActivity(ctx, {
        userId,
        learningProfileId: learningProfile._id,
        activityId: activity._id,
        sourceId,
      });
    }
    await emitSuccess(ctx, "learning_activity_progress_check", String(userId), {
      "learning_activity.id": String(activity._id),
      "learning_activity.kind": activity.launch.kind === "digest" ? "reading" : activity.launch.kind,
      "learning_activity.result": result,
    });
    return result;
  },
});

export const swapActivity = mutation({
  args: { learningProfileId: v.id("learningProfiles"), activityId: v.id("masteryMissions") },
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const activity = await ctx.db.get(args.activityId);
    if (!activity || activity.learningProfileId !== learningProfile._id) throw new ConvexError("Activity not found");
    if (activity.status !== "pending" && activity.status !== "blocked") throw new ConvexError("Only an unstarted Activity can be swapped");
    const plan = await ctx.db.get(activity.planId);
    if (!plan) throw new ConvexError("Daily Plan not found");
    const freeSwap = activity.status === "blocked";
    if (plan.swapUsed && !freeSwap) throw new ConvexError("Today's swap has already been used");
    const activities = await ctx.db.query("masteryMissions")
      .withIndex("by_planId_and_ordinal", (q) => q.eq("planId", plan._id)).take(12);
    const state = await collectLearningPlanState(ctx, {
      userId,
      learningProfileId: plan.learningProfileId,
      localDate: plan.localDate,
      timeZone: plan.timeZone,
      now: Date.now(),
    });
    const entitlement = await resolveCoachEntitlement(ctx, userId);
    const hasCoachWindow = Boolean(plan.appointmentOccurrenceId) && !freeSwap;
    const candidates = planDailyActivities(state, {
      cycle: 1,
      existingActivityIds: activities.map((item) => item.activityId),
      coachWindow: hasCoachWindow,
      coachActivityCount: hasCoachWindow ? entitlement.settings.appointmentMissionCounts[state.trainingRhythm] : 0,
    }).activities;
    const replacement = candidates.find((candidate) => candidate.family === activity.family) ?? candidates[0];
    if (!replacement) throw new ConvexError("No suitable replacement is available");
    const now = Date.now();
    await ctx.db.patch(activity._id, { status: "replaced", replacedAt: now, updatedAt: now });
    await insertActivities(ctx, { plan, activities: [replacement], cycle: activity.cycle, startOrdinal: activity.ordinal });
    await ctx.db.patch(plan._id, { swapUsed: freeSwap ? plan.swapUsed : true, updatedAt: now });
    await emitSuccess(ctx, "mastery_mission_swap", String(userId), {
      "mastery.plan_id": String(plan._id),
      "mastery.previous_activity_id": activity.activityId,
      "mastery.replacement_activity_id": replacement.activityId,
      "mastery.free_swap": freeSwap,
    });
    return null;
  },
});

export const addMore = mutation({
  args: { learningProfileId: v.id("learningProfiles"), planId: v.id("masteryPlans") },
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const plan = await ctx.db.get(args.planId);
    if (!plan || plan.learningProfileId !== learningProfile._id) throw new ConvexError("Daily Plan not found");
    if (!plan.baseCompletedAt) throw new ConvexError("Complete the base Activities first");
    if (plan.supplementalAdded) throw new ConvexError("Today's extra set is already active");
    const activities = await ctx.db.query("masteryMissions")
      .withIndex("by_planId_and_ordinal", (q) => q.eq("planId", plan._id)).take(12);
    const live = activities.filter((activity) => activity.status !== "replaced");
    const state = await collectLearningPlanState(ctx, {
      userId,
      learningProfileId: plan.learningProfileId,
      localDate: plan.localDate,
      timeZone: plan.timeZone,
      now: Date.now(),
    });
    const entitlement = await resolveCoachEntitlement(ctx, userId);
    const hasCoachWindow = Boolean(plan.appointmentOccurrenceId);
    const extra = planDailyActivities(state, {
      cycle: 1,
      existingActivityIds: live.map((activity) => activity.activityId),
      coachWindow: hasCoachWindow,
      coachActivityCount: hasCoachWindow ? entitlement.settings.appointmentMissionCounts[state.trainingRhythm] : 0,
    }).activities.slice(0, LEARNING_PLAN_MAX_DAILY_ACTIVITIES - live.length);
    if (!extra.length) throw new ConvexError("No additional Activities are available today");
    await insertActivities(ctx, { plan, activities: extra, cycle: 1, startOrdinal: live.length });
    await ctx.db.patch(plan._id, {
      status: "active",
      cycle: 1,
      supplementalAdded: true,
      completedAt: undefined,
      updatedAt: Date.now(),
    });
    await emitSuccess(ctx, "mastery_missions_add", String(userId), {
      "mastery.plan_id": String(plan._id),
      "mastery.added_count": extra.length,
    });
    return null;
  },
});
