import { ConvexError, v } from "convex/values";
import { internalMutation, mutation, query, type MutationCtx } from "../../_generated/server";
import type { Doc } from "../../_generated/dataModel";
import { requireCompletedLearningProfile } from "../learning_profile/interface";
import { collectLearningPlanState, completeLearningActivity, learningActivityCompletionEvidence } from "./evidence";
import { learningPlanOverview } from "./overview";
import { LEARNING_PLAN_MAX_DAILY_ACTIVITIES, LEARNING_PLAN_POLICY_VERSION } from "./policy";
import { planDailyActivities, type PlannedActivity } from "./planner";
import { localDateAt, validatedLocalDate } from "./time";
import { emitSuccess } from "../../platform/observability/wide_events";
import { resolveCoachEntitlement } from "../coach_access/policy";
import { instantForLocal, addLocalDays } from "../coach_access/time";
import { activeCoachAppointment, coachAppointmentForRange } from "../coach_access/appointments";
import type { LearningActivityLaunch } from "../../../src/domains/learning-plan/model";
import { liveLearningPlanActivities } from "./activities";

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

async function ensureLearningPlan(ctx: MutationCtx, input: {
  userId: Doc<"users">["_id"];
  learningProfile: Doc<"learningProfiles">;
  localDate: string;
  timeZone: string;
  refreshExistingBefore?: number;
}) {
  const {
    userId,
    learningProfile,
    localDate,
    timeZone,
    refreshExistingBefore,
  } = input;
  const existing = await ctx.db.query("masteryPlans")
    .withIndex("by_learningProfileId_and_localDate", (q) =>
      q.eq("learningProfileId", learningProfile._id).eq("localDate", localDate),
    )
    .unique();
  if (
    existing
    && (
      refreshExistingBefore === undefined
      || existing.createdAt >= refreshExistingBefore
    )
  ) return existing._id;

  const now = Date.now();
  const dayStart = instantForLocal(localDate, 0, timeZone);
  const dayEnd = instantForLocal(addLocalDays(localDate, 1), 0, timeZone);
  const [state, entitlement, appointment] = await Promise.all([
    collectLearningPlanState(ctx, {
      userId,
      learningProfileId: learningProfile._id,
      localDate,
      timeZone,
      now,
    }),
    resolveCoachEntitlement(ctx, userId),
    coachAppointmentForRange(ctx, learningProfile._id, dayStart, dayEnd),
  ]);
  const planned = planDailyActivities(state, {
    coachWindow: Boolean(appointment),
    coachActivityCount: appointment
      ? entitlement.settings.appointmentMissionCounts[state.trainingRhythm]
      : 0,
  });
  if (existing) {
    const activities = await liveLearningPlanActivities(ctx, existing._id);
    const preserved = activities.filter((activity) =>
      activity.status === "in_progress" || activity.status === "completed"
    );
    const refreshAt = Date.now();
    for (const activity of activities) {
      if (activity.status === "pending" || activity.status === "blocked") {
        await ctx.db.patch(activity._id, {
          status: "replaced",
          replacedAt: refreshAt,
          updatedAt: refreshAt,
        });
      }
    }
    const preservedActivityIds = new Set(
      preserved.map((activity) => activity.activityId),
    );
    const replacements = planned.activities
      .filter((activity) => !preservedActivityIds.has(activity.activityId))
      .slice(0, LEARNING_PLAN_MAX_DAILY_ACTIVITIES - preserved.length);
    await insertActivities(ctx, {
      plan: existing,
      activities: replacements,
      cycle: existing.cycle,
      startOrdinal: preserved.reduce(
        (next, activity) => Math.max(next, activity.ordinal + 1),
        0,
      ),
    });
    await ctx.db.patch(existing._id, {
      ...(replacements.length
        ? { status: "active" as const, completedAt: undefined }
        : {}),
      policyVersion: LEARNING_PLAN_POLICY_VERSION,
      updatedAt: refreshAt,
    });
    return existing._id;
  }
  const planId = await ctx.db.insert("masteryPlans", {
    learningProfileId: learningProfile._id,
    language: learningProfile.language,
    localDate,
    timeZone,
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
  await insertActivities(ctx, {
    plan,
    activities: planned.activities,
    cycle: 0,
    startOrdinal: 0,
  });
  await emitSuccess(ctx, "mastery_plan_create", String(userId), {
    "mastery.plan_id": String(planId),
    "mastery.language": learningProfile.language,
    "mastery.mission_count": planned.activities.length,
  });
  return planId;
}

const getOverview = query({
  args: dateArgs,
  handler: async (ctx, args) => {
    const { userId } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    return await learningPlanOverview(ctx, { userId, ...args });
  },
});

const ensureToday = mutation({
  args: dateArgs,
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const now = Date.now();
    const localDate = validatedLocalDate(args.localDate, args.timeZone, now);
    return await ensureLearningPlan(ctx, {
      userId,
      learningProfile,
      localDate,
      timeZone: args.timeZone,
    });
  },
});

const ensureForPreparation = internalMutation({
  args: { learningProfileId: v.id("learningProfiles") },
  returns: v.union(v.null(), v.id("masteryPlans")),
  handler: async (ctx, args) => {
    const learningProfile = await ctx.db.get(args.learningProfileId);
    if (!learningProfile || learningProfile.setupStatus !== "completed") return null;
    const user = await ctx.db.get(learningProfile.userId);
    if (!user) return null;
    const schedule = await ctx.db.query("coachSchedules")
      .withIndex("by_learningProfileId", (q) =>
        q.eq("learningProfileId", learningProfile._id),
      )
      .unique();
    const preparation = await ctx.db
      .query("learningProfilePreparations")
      .withIndex("by_learningProfileId", (q) =>
        q.eq("learningProfileId", learningProfile._id),
      )
      .unique();
    const timeZone = schedule?.timeZone ?? "UTC";
    return await ensureLearningPlan(ctx, {
      userId: user._id,
      learningProfile,
      localDate: localDateAt(Date.now(), timeZone),
      timeZone,
      refreshExistingBefore: preparation?.updatedAt,
    });
  },
});

const ensureForAppointment = internalMutation({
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
      const live = await liveLearningPlanActivities(ctx, existing._id);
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

const openActivity = mutation({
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

const checkProgress = mutation({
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

const swapActivity = mutation({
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
    const activities = await liveLearningPlanActivities(ctx, plan._id);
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

const addMore = mutation({
  args: { learningProfileId: v.id("learningProfiles"), planId: v.id("masteryPlans") },
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const plan = await ctx.db.get(args.planId);
    if (!plan || plan.learningProfileId !== learningProfile._id) throw new ConvexError("Daily Plan not found");
    if (!plan.baseCompletedAt) throw new ConvexError("Complete the base Activities first");
    if (plan.supplementalAdded) throw new ConvexError("Today's extra set is already active");
    const live = await liveLearningPlanActivities(ctx, plan._id);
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

export {
  getOverview,
  ensureToday,
  ensureForPreparation,
  ensureForAppointment,
  openActivity,
  checkProgress,
  swapActivity,
  addMore,
};
