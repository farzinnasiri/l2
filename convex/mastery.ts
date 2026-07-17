import { ConvexError, v } from "convex/values";
import { internalMutation, mutation, query, type MutationCtx } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import { requireCompletedLearningProfile } from "./learningProfiles";
import { collectMasteryState } from "./lib/mastery/evidence_adapters";
import { masteryOverview } from "./lib/mastery/overview";
import { MASTERY_MAX_DAILY_MISSIONS, MASTERY_POLICY_VERSION } from "./lib/mastery/policy";
import { planDailyMissions, type PlannedMission } from "./lib/mastery/planner";
import { validatedLocalDate } from "./lib/mastery/time";
import { emitSuccess } from "./lib/observability";
import { effectiveCoachPolicy } from "./lib/coachAvailability/policy";
import { instantForLocal, addLocalDays } from "./lib/coachAvailability/time";
import { activeCoachOccurrence, coachOccurrenceForRange } from "./lib/coachAvailability/occurrences";

const dateArgs = {
  learningProfileId: v.id("learningProfiles"),
  localDate: v.string(),
  timeZone: v.string(),
};

async function insertMissions(ctx: MutationCtx, input: {
  plan: Doc<"masteryPlans">;
  missions: PlannedMission[];
  cycle: 0 | 1;
  startOrdinal: number;
}) {
  const now = Date.now();
  for (const [index, mission] of input.missions.entries()) {
    await ctx.db.insert("masteryMissions", {
      planId: input.plan._id,
      learningProfileId: input.plan.learningProfileId,
      language: input.plan.language,
      ordinal: input.startOrdinal + index,
      cycle: input.cycle,
      activityId: mission.activityId,
      family: mission.family,
      title: mission.title,
      detail: mission.detail,
      reasonCode: mission.reasonCode,
      status: "pending",
      launch: mission.launch as Doc<"masteryMissions">["launch"],
      availability: mission.availability,
      selectionScore: mission.selectionScore,
      createdAt: now,
      updatedAt: now,
    });
  }
}

export const getOverview = query({
  args: dateArgs,
  handler: async (ctx, args) => {
    const { userId } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    return await masteryOverview(ctx, { userId, ...args });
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
    const [state, policy, occurrence] = await Promise.all([
      collectMasteryState(ctx, { userId, ...args, localDate, now }),
      effectiveCoachPolicy(ctx, userId),
      coachOccurrenceForRange(ctx, learningProfile._id, dayStart, dayEnd),
    ]);
    const planned = planDailyMissions(state, {
      coachWindow: Boolean(occurrence),
      coachMissionCount: occurrence ? policy.settings.appointmentMissionCounts[state.rhythm] : 0,
    });
    const planId = await ctx.db.insert("masteryPlans", {
      learningProfileId: learningProfile._id,
      language: learningProfile.language,
      localDate,
      timeZone: args.timeZone,
      status: "active",
      policyVersion: MASTERY_POLICY_VERSION,
      cycle: 0,
      swapUsed: false,
      supplementalAdded: false,
      createdAt: now,
      updatedAt: now,
      appointmentOccurrenceId: occurrence?._id,
      scheduleRevision: occurrence?.scheduleRevision,
    });
    const plan = await ctx.db.get(planId);
    if (!plan) throw new ConvexError("Could not create today's plan");
    await insertMissions(ctx, { plan, missions: planned.missions, cycle: 0, startOrdinal: 0 });
    await emitSuccess(ctx, "mastery_plan_create", String(userId), {
      "mastery.plan_id": String(planId),
      "mastery.language": learningProfile.language,
      "mastery.mission_count": planned.missions.length,
    });
    return planId;
  },
});

export const ensureForOccurrence = internalMutation({
  args: { occurrenceId: v.id("coachAppointmentOccurrences") },
  returns: v.union(v.null(), v.id("masteryPlans")),
  handler: async (ctx, args) => {
    const occurrence = await ctx.db.get(args.occurrenceId);
    if (!occurrence || (occurrence.status !== "scheduled" && occurrence.status !== "attended")) return null;
    const learningProfile = await ctx.db.get(occurrence.learningProfileId);
    if (!learningProfile || learningProfile.setupStatus !== "completed") return null;
    const [existing, state, policy] = await Promise.all([
      ctx.db.query("masteryPlans").withIndex("by_learningProfileId_and_localDate", (q) => q.eq("learningProfileId", learningProfile._id).eq("localDate", occurrence.localDate)).unique(),
      collectMasteryState(ctx, { userId: learningProfile.userId, learningProfileId: learningProfile._id, localDate: occurrence.localDate, timeZone: occurrence.timeZone, now: Date.now() }),
      effectiveCoachPolicy(ctx, learningProfile.userId),
    ]);
    const planned = planDailyMissions(state, {
      coachWindow: true,
      coachMissionCount: policy.settings.appointmentMissionCounts[state.rhythm],
    });
    if (existing) {
      const missions = await ctx.db.query("masteryMissions").withIndex("by_planId_and_ordinal", (q) => q.eq("planId", existing._id)).take(12);
      const live = missions.filter((mission) => mission.status !== "replaced");
      const existingIds = new Set(live.map((mission) => mission.activityId));
      const additions = planned.missions.filter((mission) => mission.availability === "coach_window" && !existingIds.has(mission.activityId)).slice(0, MASTERY_MAX_DAILY_MISSIONS - live.length);
      await ctx.db.patch(existing._id, { appointmentOccurrenceId: occurrence._id, scheduleRevision: occurrence.scheduleRevision, updatedAt: Date.now() });
      const updated = await ctx.db.get(existing._id);
      if (updated && additions.length) await insertMissions(ctx, { plan: updated, missions: additions, cycle: existing.cycle, startOrdinal: live.length });
      return existing._id;
    }
    const now = Date.now();
    const planId = await ctx.db.insert("masteryPlans", {
      learningProfileId: learningProfile._id,
      language: learningProfile.language,
      localDate: occurrence.localDate,
      timeZone: occurrence.timeZone,
      status: "active",
      policyVersion: MASTERY_POLICY_VERSION,
      cycle: 0,
      swapUsed: false,
      supplementalAdded: false,
      appointmentOccurrenceId: occurrence._id,
      scheduleRevision: occurrence.scheduleRevision,
      createdAt: now,
      updatedAt: now,
    });
    const plan = await ctx.db.get(planId);
    if (plan) await insertMissions(ctx, { plan, missions: planned.missions, cycle: 0, startOrdinal: 0 });
    return planId;
  },
});

export const openMission = mutation({
  args: { learningProfileId: v.id("learningProfiles"), missionId: v.id("masteryMissions") },
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const mission = await ctx.db.get(args.missionId);
    if (!mission || mission.learningProfileId !== learningProfile._id) throw new ConvexError("Mission not found");
    if (mission.status === "completed" || mission.status === "replaced") {
      throw new ConvexError("This Mission is no longer available");
    }
    if (mission.status === "blocked") throw new ConvexError("This Mission needs to be swapped");
    const availability = mission.availability ?? (mission.launch.kind === "practice" || mission.launch.kind === "digest" || mission.launch.kind === "capture" ? "anytime" : "coach_window");
    if (availability === "coach_window") {
      const policy = await effectiveCoachPolicy(ctx, userId);
      if (!policy.unrestricted) {
        const now = Date.now();
        if (!await activeCoachOccurrence(ctx, learningProfile._id, now)) {
          throw new ConvexError({ code: "COACH_CAPABILITY_UNAVAILABLE" });
        }
      }
    }
    if (mission.status === "pending") {
      await ctx.db.patch(args.missionId, { status: "in_progress", startedAt: Date.now(), updatedAt: Date.now() });
    }
    await emitSuccess(ctx, "mastery_mission_open", String(userId), {
      "mastery.mission_id": String(mission._id),
      "mastery.activity_id": mission.activityId,
      "mastery.family": mission.family,
      "mastery.launch_kind": mission.launch.kind,
    });
    return mission.launch;
  },
});

export const swapMission = mutation({
  args: { learningProfileId: v.id("learningProfiles"), missionId: v.id("masteryMissions") },
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const mission = await ctx.db.get(args.missionId);
    if (!mission || mission.learningProfileId !== learningProfile._id) throw new ConvexError("Mission not found");
    if (mission.status !== "pending" && mission.status !== "blocked") throw new ConvexError("Only an unstarted Mission can be swapped");
    const plan = await ctx.db.get(mission.planId);
    if (!plan) throw new ConvexError("Daily Plan not found");
    const freeSwap = mission.status === "blocked";
    if (plan.swapUsed && !freeSwap) throw new ConvexError("Today's swap has already been used");
    const missions = await ctx.db.query("masteryMissions")
      .withIndex("by_planId_and_ordinal", (q) => q.eq("planId", plan._id)).take(12);
    const state = await collectMasteryState(ctx, {
      userId,
      learningProfileId: plan.learningProfileId,
      localDate: plan.localDate,
      timeZone: plan.timeZone,
      now: Date.now(),
    });
    const policy = await effectiveCoachPolicy(ctx, userId);
    const hasCoachWindow = Boolean(plan.appointmentOccurrenceId) && !freeSwap;
    const candidates = planDailyMissions(state, {
      cycle: 1,
      existingActivityIds: missions.map((item) => item.activityId),
      coachWindow: hasCoachWindow,
      coachMissionCount: hasCoachWindow ? policy.settings.appointmentMissionCounts[state.rhythm] : 0,
    }).missions;
    const replacement = candidates.find((candidate) => candidate.family === mission.family) ?? candidates[0];
    if (!replacement) throw new ConvexError("No suitable replacement is available");
    const now = Date.now();
    await ctx.db.patch(mission._id, { status: "replaced", replacedAt: now, updatedAt: now });
    await insertMissions(ctx, { plan, missions: [replacement], cycle: mission.cycle, startOrdinal: mission.ordinal });
    await ctx.db.patch(plan._id, { swapUsed: freeSwap ? plan.swapUsed : true, updatedAt: now });
    await emitSuccess(ctx, "mastery_mission_swap", String(userId), {
      "mastery.plan_id": String(plan._id),
      "mastery.previous_activity_id": mission.activityId,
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
    if (!plan.baseCompletedAt) throw new ConvexError("Complete the base Missions first");
    if (plan.supplementalAdded) throw new ConvexError("Today's extra set is already active");
    const missions = await ctx.db.query("masteryMissions")
      .withIndex("by_planId_and_ordinal", (q) => q.eq("planId", plan._id)).take(12);
    const live = missions.filter((mission) => mission.status !== "replaced");
    const state = await collectMasteryState(ctx, {
      userId,
      learningProfileId: plan.learningProfileId,
      localDate: plan.localDate,
      timeZone: plan.timeZone,
      now: Date.now(),
    });
    const policy = await effectiveCoachPolicy(ctx, userId);
    const hasCoachWindow = Boolean(plan.appointmentOccurrenceId);
    const extra = planDailyMissions(state, {
      cycle: 1,
      existingActivityIds: live.map((mission) => mission.activityId),
      coachWindow: hasCoachWindow,
      coachMissionCount: hasCoachWindow ? policy.settings.appointmentMissionCounts[state.rhythm] : 0,
    }).missions.slice(0, MASTERY_MAX_DAILY_MISSIONS - live.length);
    if (!extra.length) throw new ConvexError("No additional Missions are available today");
    await insertMissions(ctx, { plan, missions: extra, cycle: 1, startOrdinal: live.length });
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
