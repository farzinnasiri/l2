import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import type { ExposureChannel, TrainingRhythm } from "../../../src/types/mastery";
import { calculateBattery, type MasteryActivity } from "./battery";
import { defaultExposure, defaultRhythm } from "./policy";
import type { MasteryState } from "./state";
import { localDateAt, recentLocalDates } from "./time";
import { emitSuccess } from "../observability";

type ReadCtx = QueryCtx | MutationCtx;
const DAY_MS = 86_400_000;
const SRS_INTERVAL_DAYS = [0, 1, 3, 7, 30];

export type MasteryEvidenceSnapshot = {
  terms: Doc<"terms">[];
  digests: Doc<"digestItems">[];
};

function daysSince(timestamp: number | null | undefined, now: number) {
  return timestamp ? Math.max(0, Math.floor((now - timestamp) / DAY_MS)) : null;
}

function profileGoals(profile: Doc<"learningProfiles">) {
  return {
    learningGoals: profile.learningGoals ?? [],
    rhythm: defaultRhythm(profile.trainingRhythm as TrainingRhythm | undefined),
    exposureChannels: defaultExposure(profile.exposureChannels as ExposureChannel[] | undefined),
  };
}

export async function collectMasteryState(ctx: ReadCtx, input: {
  userId: Id<"users">;
  learningProfileId: Id<"learningProfiles">;
  localDate: string;
  timeZone: string;
  now: number;
  evidence?: MasteryEvidenceSnapshot;
}): Promise<MasteryState> {
  const [profile, terms, digests, readings, roleplays, sessions, actions, recentPlans] = await Promise.all([
    ctx.db.get(input.learningProfileId),
    input.evidence?.terms ?? ctx.db.query("terms")
      .withIndex("by_learningProfileId_and_createdAt", (q) => q.eq("learningProfileId", input.learningProfileId))
      .order("desc").take(500),
    input.evidence?.digests ?? ctx.db.query("digestItems")
      .withIndex("by_learningProfileId_and_isDeleted_and_createdAt", (q) => q.eq("learningProfileId", input.learningProfileId).eq("isDeleted", false))
      .order("desc").take(200),
    ctx.db.query("readingLabPieces")
      .withIndex("by_learningProfileId_and_status_and_createdAt", (q) => q.eq("learningProfileId", input.learningProfileId).eq("status", "ready"))
      .order("desc").take(100),
    ctx.db.query("roleplaySessions")
      .withIndex("by_learningProfileId_and_status_and_createdAt", (q) => q.eq("learningProfileId", input.learningProfileId).eq("status", "completed"))
      .order("desc").take(100),
    ctx.db.query("practiceSessions")
      .withIndex("by_learningProfileId_and_startedAt", (q) => q.eq("learningProfileId", input.learningProfileId))
      .order("desc").take(100),
    ctx.db.query("learningActions")
      .withIndex("by_learningProfileId_and_lastSeenAt", (q) => q.eq("learningProfileId", input.learningProfileId))
      .order("desc").take(50),
    ctx.db.query("masteryPlans")
      .withIndex("by_learningProfileId_and_createdAt", (q) => q.eq("learningProfileId", input.learningProfileId))
      .order("desc").take(8),
  ]);
  if (!profile || profile.userId !== input.userId) throw new Error("Learning profile not found");

  const activeTerms = terms.filter((term) => !term.isArchived);
  const activities: MasteryActivity[] = [];
  for (const term of activeTerms) {
    activities.push({ date: localDateAt(term.createdAt, input.timeZone), credits: 1 });
    if (term.lastReviewedAt && !term.lastPracticeSessionId) {
      activities.push({ date: localDateAt(term.lastReviewedAt, input.timeZone), credits: 2 });
    }
  }
  for (const session of sessions) {
    if (session.status === "completed" && session.completedAt) {
      activities.push({
        date: localDateAt(session.completedAt, input.timeZone),
        credits: session.requestedSize === 10 ? 3 : 2,
      });
    }
  }
  for (const digest of digests) {
    if (digest.status === "complete" && digest.completedAt) {
      activities.push({ date: localDateAt(digest.completedAt, input.timeZone), credits: 3 });
    }
  }
  for (const reading of readings) {
    if (reading.consumedAt) {
      const credits = reading.request.length === "long" ? 5 : reading.request.length === "medium" ? 4 : 3;
      activities.push({ date: localDateAt(reading.consumedAt, input.timeZone), credits });
    }
  }
  for (const roleplay of roleplays) {
    if (roleplay.review && roleplay.completedAt) {
      activities.push({ date: localDateAt(roleplay.completedAt, input.timeZone), credits: 4 });
    }
  }

  const dates = recentLocalDates(input.now, input.timeZone, 112);
  const battery = calculateBattery(activities, dates);
  const now = input.now;
  const mostRecentInput = Math.max(
    0,
    ...digests.filter((item) => item.status === "complete").map((item) => item.completedAt ?? 0),
    ...readings.map((item) => item.consumedAt ?? 0),
  );
  const mostRecentProduction = Math.max(0, ...roleplays.filter((item) => item.review).map((item) => item.completedAt ?? 0));
  const recentPlan = recentPlans.find((plan) => plan.localDate !== input.localDate);
  let previousDeepPulseCompleted = false;
  const recentActivityIds: string[] = [];
  for (const plan of recentPlans) {
    const missions = await ctx.db.query("masteryMissions")
      .withIndex("by_planId_and_ordinal", (q) => q.eq("planId", plan._id))
      .take(8);
    recentActivityIds.push(...missions.filter((mission) => mission.status === "completed").map((mission) => mission.activityId));
    if (plan._id === recentPlan?._id && plan.baseCompletedAt && now - plan.baseCompletedAt <= 2 * DAY_MS) {
      previousDeepPulseCompleted = missions.filter((mission) => mission.cycle === 0 && mission.status === "completed").length >= 4;
    }
  }

  const profileConfig = profileGoals(profile);
  return {
    userId: String(input.userId),
    language: profile.language,
    localDate: input.localDate,
    timeZone: input.timeZone,
    proficiency: profile.proficiency ?? 1,
    learningGoals: profileConfig.learningGoals,
    domains: profile.domains ?? [],
    rhythm: profileConfig.rhythm,
    exposureChannels: profileConfig.exposureChannels,
    battery: battery.battery,
    heatmap: battery.heatmap,
    daysSinceActivity: battery.daysSinceActivity,
    activeDaysLast14: battery.activeDays,
    termCount: activeTerms.length,
    activeVocabulary: activeTerms.filter((term) => term.status >= 1 || term.reviewCount > 0).length,
    masteredPhrases: activeTerms.filter((term) => term.status >= 4).length,
    overdueTerms: activeTerms.filter((term) => {
      if (!term.lastReviewedAt) return true;
      return now - term.lastReviewedAt >= (SRS_INTERVAL_DAYS[term.status] ?? 0) * DAY_MS;
    }).length,
    freshTerms: activeTerms.filter((term) => now - term.createdAt <= 2 * DAY_MS).length,
    hardTerms: activeTerms.filter((term) => term.reviewCount >= 2 && term.status <= 2).length,
    completedPieces: digests.filter((item) => item.status === "complete").length,
    unreadDigests: digests.filter((item) => item.status !== "complete").map((item) => ({
      id: String(item._id), title: item.title, topic: item.topic,
    })),
    consumedReadingCount: readings.filter((item) => item.consumedAt).length,
    reviewedRoleplayCount: roleplays.filter((item) => item.review).length,
    daysSinceInput: daysSince(mostRecentInput, now),
    daysSinceProduction: daysSince(mostRecentProduction, now),
    recurringActions: actions.map((action) => ({
      id: String(action._id), title: action.title, detail: action.detail, count: action.occurrenceCount,
    })),
    recentActivityIds,
    previousDeepPulseCompleted,
  };
}

async function reconcilePlan(ctx: MutationCtx, planId: Id<"masteryPlans">, now: number) {
  const plan = await ctx.db.get(planId);
  if (!plan) return;
  const missions = await ctx.db.query("masteryMissions")
    .withIndex("by_planId_and_ordinal", (q) => q.eq("planId", planId))
    .take(8);
  const liveBase = missions.filter((mission) => mission.cycle === 0 && mission.status !== "replaced");
  const baseComplete = liveBase.length > 0 && liveBase.every((mission) => mission.status === "completed");
  const liveAll = missions.filter((mission) => mission.status !== "replaced");
  const allComplete = liveAll.length > 0 && liveAll.every((mission) => mission.status === "completed");
  await ctx.db.patch(planId, {
    status: allComplete ? "completed" : "active",
    baseCompletedAt: baseComplete ? plan.baseCompletedAt ?? now : plan.baseCompletedAt,
    completedAt: allComplete ? now : undefined,
    updatedAt: now,
  });
}

export async function completeMasteryMission(ctx: MutationCtx, input: {
  userId: Id<"users">;
  learningProfileId: Id<"learningProfiles">;
  missionId?: Id<"masteryMissions">;
  sourceId: string;
}) {
  if (!input.missionId) return;
  const mission = await ctx.db.get(input.missionId);
  if (!mission || mission.learningProfileId !== input.learningProfileId || mission.status === "completed" || mission.status === "replaced") return;
  const now = Date.now();
  await ctx.db.patch(input.missionId, {
    status: "completed",
    sourceId: input.sourceId,
    completedAt: now,
    updatedAt: now,
  });
  await reconcilePlan(ctx, mission.planId, now);
  const brief = await ctx.db.query("coachBriefs").withIndex("by_learningProfileId", (q) => q.eq("learningProfileId", input.learningProfileId)).unique();
  if (brief && !brief.dirty) await ctx.db.patch(brief._id, { dirty: true, updatedAt: now });
  await emitSuccess(ctx, "mastery_mission_complete", String(input.userId), {
    "mastery.mission_id": String(mission._id),
    "mastery.plan_id": String(mission.planId),
    "mastery.activity_id": mission.activityId,
    "mastery.family": mission.family,
  });
}
