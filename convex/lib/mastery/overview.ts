import type { Doc, Id } from "../../_generated/dataModel";
import type { QueryCtx } from "../../_generated/server";
import { collectMasteryState, type MasteryEvidenceSnapshot } from "./evidence_adapters";
import { calculateLevelReadiness } from "./level_readiness";
import { MASTERY_MAX_DAILY_MISSIONS } from "./policy";
import { validatedLocalDate } from "./time";

function missionHref(mission: Doc<"masteryMissions">) {
  const route = mission.launch.kind === "practice"
    ? "/practice"
    : mission.launch.kind === "digest"
      ? "/feed"
      : mission.launch.kind === "capture"
        ? "/library"
        : "/chat";
  return `${route}?mission=${mission._id}`;
}

function missionView(mission: Doc<"masteryMissions">) {
  const availability = mission.availability ?? (mission.launch.kind === "practice" || mission.launch.kind === "digest" || mission.launch.kind === "capture" ? "anytime" : "coach_window");
  return {
    id: mission._id,
    activityId: mission.activityId,
    family: mission.family,
    title: mission.title,
    detail: mission.detail,
    status: mission.status,
    cycle: mission.cycle,
    href: missionHref(mission),
    availability,
    launchKind: mission.launch.kind,
  };
}

async function planView(ctx: QueryCtx, plan: Doc<"masteryPlans"> | null) {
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

export async function masteryOverview(ctx: QueryCtx, input: {
  userId: Id<"users">;
  learningProfileId: Id<"learningProfiles">;
  localDate: string;
  timeZone: string;
  now?: number;
  evidence?: MasteryEvidenceSnapshot;
}) {
  const now = input.now ?? Date.now();
  const localDate = validatedLocalDate(input.localDate, input.timeZone, now);
  const [state, plan] = await Promise.all([
    collectMasteryState(ctx, { ...input, localDate, now }),
    ctx.db.query("masteryPlans")
      .withIndex("by_learningProfileId_and_localDate", (q) =>
        q.eq("learningProfileId", input.learningProfileId).eq("localDate", localDate),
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
