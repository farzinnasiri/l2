import { ConvexError, v } from "convex/values";
import { mutation, query, type MutationCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { languageValidator } from "./validators";
import { requireUserId } from "./users";
import { collectMasteryState } from "./lib/mastery/evidence_adapters";
import { calculateLevelReadiness } from "./lib/mastery/level_readiness";
import { MASTERY_MAX_DAILY_MISSIONS, MASTERY_POLICY_VERSION } from "./lib/mastery/policy";
import { planDailyMissions, type PlannedMission } from "./lib/mastery/planner";
import { validatedLocalDate } from "./lib/mastery/time";

const dateArgs = {
  language: languageValidator,
  localDate: v.string(),
  timeZone: v.string(),
};

function missionHref(mission: Doc<"masteryMissions">) {
  const route = mission.launch.kind === "practice"
    ? "/practice"
    : mission.launch.kind === "digest"
      ? "/feed"
      : mission.launch.kind === "capture"
        ? "/"
        : "/chat";
  return `${route}?mission=${mission._id}`;
}

function missionView(mission: Doc<"masteryMissions">) {
  return {
    id: mission._id,
    activityId: mission.activityId,
    family: mission.family,
    title: mission.title,
    detail: mission.detail,
    status: mission.status,
    cycle: mission.cycle,
    href: missionHref(mission),
  };
}

async function planView(ctx: Parameters<typeof collectMasteryState>[0], plan: Doc<"masteryPlans"> | null) {
  if (!plan) return null;
  const missions = await ctx.db.query("masteryMissions")
    .withIndex("by_planId_and_ordinal", (q) => q.eq("planId", plan._id))
    .take(MASTERY_MAX_DAILY_MISSIONS + 4);
  const visible = missions.filter((mission) => mission.status !== "replaced");
  const base = visible.filter((mission) => mission.cycle === 0);
  return {
    id: plan._id,
    status: plan.status,
    swapUsed: plan.swapUsed,
    supplementalAdded: plan.supplementalAdded,
    baseComplete: base.length > 0 && base.every((mission) => mission.status === "completed"),
    completedCount: visible.filter((mission) => mission.status === "completed").length,
    totalCount: visible.length,
    missions: visible.map(missionView),
  };
}

async function overview(ctx: Parameters<typeof collectMasteryState>[0], input: {
  userId: Id<"users">;
  language: "it" | "de" | "es";
  localDate: string;
  timeZone: string;
}) {
  const now = Date.now();
  const localDate = validatedLocalDate(input.localDate, input.timeZone, now);
  const [state, plan] = await Promise.all([
    collectMasteryState(ctx, { ...input, localDate, now }),
    ctx.db.query("masteryPlans")
      .withIndex("by_userId_and_language_and_localDate", (q) =>
        q.eq("userId", input.userId).eq("language", input.language).eq("localDate", localDate),
      )
      .unique(),
  ]);
  return {
    localDate,
    battery: state.battery,
    heatmap: state.heatmap,
    daysSinceActivity: state.daysSinceActivity,
    stats: {
      termCount: state.termCount,
      activeVocabulary: state.activeVocabulary,
      masteredPhrases: state.masteredPhrases,
      completedPieces: state.completedPieces,
    },
    level: calculateLevelReadiness({
      proficiency: state.proficiency,
      activeVocabulary: state.activeVocabulary,
      masteredPhrases: state.masteredPhrases,
      completedPieces: state.completedPieces,
      activeDaysLast14: state.activeDaysLast14,
    }),
    plan: await planView(ctx, plan),
  };
}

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
      userId: input.plan.userId,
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
      selectionScore: mission.selectionScore,
      createdAt: now,
      updatedAt: now,
    });
  }
}

export const getOverview = query({
  args: dateArgs,
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    return await overview(ctx, { userId, ...args });
  },
});

export const ensureToday = mutation({
  args: dateArgs,
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const now = Date.now();
    const localDate = validatedLocalDate(args.localDate, args.timeZone, now);
    const existing = await ctx.db.query("masteryPlans")
      .withIndex("by_userId_and_language_and_localDate", (q) =>
        q.eq("userId", userId).eq("language", args.language).eq("localDate", localDate),
      )
      .unique();
    if (existing) return existing._id;
    const state = await collectMasteryState(ctx, { userId, ...args, localDate, now });
    const planned = planDailyMissions(state);
    const planId = await ctx.db.insert("masteryPlans", {
      userId,
      language: args.language,
      localDate,
      timeZone: args.timeZone,
      status: "active",
      policyVersion: MASTERY_POLICY_VERSION,
      cycle: 0,
      swapUsed: false,
      supplementalAdded: false,
      createdAt: now,
      updatedAt: now,
    });
    const plan = await ctx.db.get(planId);
    if (!plan) throw new ConvexError("Could not create today's plan");
    await insertMissions(ctx, { plan, missions: planned.missions, cycle: 0, startOrdinal: 0 });
    return planId;
  },
});

export const openMission = mutation({
  args: { missionId: v.id("masteryMissions") },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const mission = await ctx.db.get(args.missionId);
    if (!mission || mission.userId !== userId) throw new ConvexError("Mission not found");
    if (mission.status === "completed" || mission.status === "replaced") {
      throw new ConvexError("This Mission is no longer available");
    }
    if (mission.status === "blocked") throw new ConvexError("This Mission needs to be swapped");
    if (mission.status === "pending") {
      await ctx.db.patch(args.missionId, { status: "in_progress", startedAt: Date.now(), updatedAt: Date.now() });
    }
    return mission.launch;
  },
});

export const swapMission = mutation({
  args: { missionId: v.id("masteryMissions") },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const mission = await ctx.db.get(args.missionId);
    if (!mission || mission.userId !== userId) throw new ConvexError("Mission not found");
    if (mission.status !== "pending" && mission.status !== "blocked") throw new ConvexError("Only an unstarted Mission can be swapped");
    const plan = await ctx.db.get(mission.planId);
    if (!plan) throw new ConvexError("Daily Plan not found");
    const freeSwap = mission.status === "blocked";
    if (plan.swapUsed && !freeSwap) throw new ConvexError("Today's swap has already been used");
    const missions = await ctx.db.query("masteryMissions")
      .withIndex("by_planId_and_ordinal", (q) => q.eq("planId", plan._id)).take(12);
    const state = await collectMasteryState(ctx, {
      userId,
      language: plan.language,
      localDate: plan.localDate,
      timeZone: plan.timeZone,
      now: Date.now(),
    });
    const candidates = planDailyMissions(state, {
      cycle: 1,
      existingActivityIds: missions.map((item) => item.activityId),
    }).missions;
    const replacement = candidates.find((candidate) => candidate.family === mission.family) ?? candidates[0];
    if (!replacement) throw new ConvexError("No suitable replacement is available");
    const now = Date.now();
    await ctx.db.patch(mission._id, { status: "replaced", replacedAt: now, updatedAt: now });
    await insertMissions(ctx, { plan, missions: [replacement], cycle: mission.cycle, startOrdinal: mission.ordinal });
    await ctx.db.patch(plan._id, { swapUsed: freeSwap ? plan.swapUsed : true, updatedAt: now });
    return null;
  },
});

export const addMore = mutation({
  args: { planId: v.id("masteryPlans") },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const plan = await ctx.db.get(args.planId);
    if (!plan || plan.userId !== userId) throw new ConvexError("Daily Plan not found");
    if (!plan.baseCompletedAt) throw new ConvexError("Complete the base Missions first");
    if (plan.supplementalAdded) throw new ConvexError("Today's extra set is already active");
    const missions = await ctx.db.query("masteryMissions")
      .withIndex("by_planId_and_ordinal", (q) => q.eq("planId", plan._id)).take(12);
    const live = missions.filter((mission) => mission.status !== "replaced");
    const state = await collectMasteryState(ctx, {
      userId,
      language: plan.language,
      localDate: plan.localDate,
      timeZone: plan.timeZone,
      now: Date.now(),
    });
    const extra = planDailyMissions(state, {
      cycle: 1,
      existingActivityIds: live.map((mission) => mission.activityId),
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
    return null;
  },
});
