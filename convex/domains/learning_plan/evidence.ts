import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import type { ExposureChannel, TrainingRhythm } from "../../../src/domains/learning-profile/model";
import { calculateLanguageBattery, type ActivityCredit } from "../learner_state/battery";
import { defaultExposure, defaultRhythm } from "./policy";
import type { LearningPlanState } from "./state";
import { localDateAt, recentLocalDates } from "./time";
import { emitSuccess } from "../../platform/observability/wide_events";
import { liveLearningPlanActivities } from "./activities";
import {
  dailyExposureCredits,
  dailyExposureTarget,
  effectiveExposureMinutes,
} from "../../../src/domains/learning-plan/exposure";

type ReadCtx = QueryCtx | MutationCtx;
const DAY_MS = 86_400_000;
const SRS_INTERVAL_DAYS = [0, 1, 3, 7, 30];

export type ActivityEvidenceSnapshot = {
  terms: Doc<"terms">[];
  deliveryReadings: Doc<"digestItems">[];
};

type ExposureDay = {
  durationMinutes: number;
  effectiveMinutes: number;
  targetEffectiveMinutes: number;
  entryCount: number;
};

function daysSince(timestamp: number | null | undefined, now: number) {
  return timestamp ? Math.max(0, Math.floor((now - timestamp) / DAY_MS)) : null;
}

function profileGoals(profile: Doc<"learningProfiles">) {
  return {
    learningGoals: profile.learningGoals ?? [],
    trainingRhythm: defaultRhythm(profile.trainingRhythm as TrainingRhythm | undefined),
    exposureChannels: defaultExposure(profile.exposureChannels as ExposureChannel[] | undefined),
  };
}

export async function collectLearningPlanState(ctx: ReadCtx, input: {
  userId: Id<"users">;
  learningProfileId: Id<"learningProfiles">;
  localDate: string;
  timeZone: string;
  now: number;
  evidence?: ActivityEvidenceSnapshot;
}): Promise<LearningPlanState> {
  const [profile, terms, deliveryReadings, readings, roleplays, sessions, guidedLearning, actions, recentPlans, exposureEntries] = await Promise.all([
    ctx.db.get(input.learningProfileId),
    input.evidence?.terms ?? ctx.db.query("terms")
      .withIndex("by_learningProfileId_and_createdAt", (q) => q.eq("learningProfileId", input.learningProfileId))
      .order("desc").take(500),
    input.evidence?.deliveryReadings ?? ctx.db.query("digestItems")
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
    ctx.db.query("guidedLearningSessions")
      .withIndex("by_learningProfileId_and_status_and_updatedAt", (q) => q
        .eq("learningProfileId", input.learningProfileId)
        .eq("status", "completed"))
      .order("desc").take(100),
    ctx.db.query("learningActions")
      .withIndex("by_learningProfileId_and_lastSeenAt", (q) => q.eq("learningProfileId", input.learningProfileId))
      .order("desc").take(50),
    ctx.db.query("masteryPlans")
      .withIndex("by_learningProfileId_and_createdAt", (q) => q.eq("learningProfileId", input.learningProfileId))
      .order("desc").take(8),
    ctx.db.query("exposureEntries")
      .withIndex("by_learningProfileId_and_createdAt", (q) => q.eq("learningProfileId", input.learningProfileId))
      .order("desc").take(500),
  ]);
  if (!profile || profile.userId !== input.userId) throw new Error("Learning profile not found");

  const activeTerms = terms.filter((term) => !term.isArchived);
  const activities: ActivityCredit[] = [];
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
  for (const reading of deliveryReadings) {
    if (reading.status === "complete" && reading.completedAt) {
      activities.push({ date: localDateAt(reading.completedAt, input.timeZone), credits: 3 });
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
  for (const session of guidedLearning) {
    if (session.completedAt) {
      activities.push({ date: localDateAt(session.completedAt, input.timeZone), credits: 4 });
    }
  }

  const exposureByDate = new Map<string, ExposureDay>();
  for (const entry of exposureEntries) {
    const day = exposureByDate.get(entry.localDate) ?? {
      durationMinutes: 0,
      effectiveMinutes: 0,
      targetEffectiveMinutes: entry.targetEffectiveMinutes,
      entryCount: 0,
    };
    day.durationMinutes += entry.durationMinutes;
    day.effectiveMinutes += effectiveExposureMinutes(entry.durationMinutes, entry.comprehensionLevel);
    day.entryCount += 1;
    exposureByDate.set(entry.localDate, day);
  }
  for (const [date, exposure] of exposureByDate) {
    activities.push({
      date,
      credits: dailyExposureCredits(exposure.effectiveMinutes, exposure.targetEffectiveMinutes),
    });
  }

  const dates = recentLocalDates(input.now, input.timeZone, 112);
  const languageBattery = calculateLanguageBattery(activities, dates);
  const todayExposure = exposureByDate.get(input.localDate);
  const generatedTarget = dailyExposureTarget({
    proficiencyLevel: profile.proficiency ?? 1,
    trainingRhythm: profileGoals(profile).trainingRhythm,
    languageBattery: languageBattery.languageBattery,
    daysSinceActivity: languageBattery.daysSinceActivity,
  });
  const targetEffectiveMinutes = todayExposure?.targetEffectiveMinutes ?? generatedTarget.targetEffectiveMinutes;
  const now = input.now;
  const mostRecentInput = Math.max(
    0,
    ...deliveryReadings.filter((item) => item.status === "complete").map((item) => item.completedAt ?? 0),
    ...readings.map((item) => item.consumedAt ?? 0),
    ...exposureEntries.map((entry) => entry.createdAt),
  );
  const mostRecentProduction = Math.max(0, ...roleplays.filter((item) => item.review).map((item) => item.completedAt ?? 0));
  const lastMeaningfulActivityAt = Math.max(
    0,
    ...activeTerms.flatMap((term) => [term.createdAt, term.lastReviewedAt ?? 0]),
    ...sessions.filter((session) => session.status === "completed").map((session) => session.completedAt ?? 0),
    ...deliveryReadings.filter((item) => item.status === "complete").map((item) => item.completedAt ?? item.lastReadAt ?? 0),
    ...readings.map((item) => item.consumedAt ?? 0),
    ...roleplays.filter((item) => item.review).map((item) => item.completedAt ?? 0),
    ...guidedLearning.map((item) => item.completedAt ?? 0),
    ...exposureEntries.map((entry) => entry.createdAt),
  );
  const recentPlan = recentPlans.find((plan) => plan.localDate !== input.localDate);
  let previousDeepPulseCompleted = false;
  const recentActivityIds: string[] = [];
  for (const plan of recentPlans) {
    const activities = await ctx.db.query("masteryMissions")
      .withIndex("by_planId_and_ordinal", (q) => q.eq("planId", plan._id))
      .take(8);
    recentActivityIds.push(...activities.filter((activity) => activity.status === "completed").map((activity) => activity.activityId));
    if (plan._id === recentPlan?._id && plan.baseCompletedAt && now - plan.baseCompletedAt <= 2 * DAY_MS) {
      previousDeepPulseCompleted = activities.filter((activity) => activity.cycle === 0 && activity.status === "completed").length >= 4;
    }
  }

  const profileConfig = profileGoals(profile);
  return {
    userId: String(input.userId),
    learningLanguage: profile.language,
    localDate: input.localDate,
    timeZone: input.timeZone,
    proficiencyLevel: profile.proficiency ?? 1,
    learningGoals: profileConfig.learningGoals,
    interestAreas: profile.domains ?? [],
    trainingRhythm: profileConfig.trainingRhythm,
    exposureChannels: profileConfig.exposureChannels,
    languageBattery: languageBattery.languageBattery,
    dailyActivityCredits: languageBattery.dailyCredits,
    heatmap: languageBattery.heatmap,
    daysSinceActivity: languageBattery.daysSinceActivity,
    activeDaysLast14: languageBattery.activeDays,
    lastMeaningfulActivityAt: lastMeaningfulActivityAt || null,
    totalTermCount: activeTerms.length,
    activeTermCount: activeTerms.filter((term) => term.status >= 1 || term.reviewCount > 0).length,
    masteredTermCount: activeTerms.filter((term) => term.status >= 4).length,
    overdueTerms: activeTerms.filter((term) => {
      if (!term.lastReviewedAt) return true;
      return now - term.lastReviewedAt >= (SRS_INTERVAL_DAYS[term.status] ?? 0) * DAY_MS;
    }).length,
    freshTerms: activeTerms.filter((term) => now - term.createdAt <= 2 * DAY_MS).length,
    hardTerms: activeTerms.filter((term) => term.reviewCount >= 2 && term.status <= 2).length,
    completedReadingCount: deliveryReadings.filter((item) => item.status === "complete").length,
    unreadReadings: deliveryReadings.filter((item) => item.status !== "complete").map((item) => ({
      id: String(item._id), title: item.title, topic: item.topic,
    })),
    consumedReadingCount: readings.filter((item) => item.consumedAt).length,
    reviewedRoleplayCount: roleplays.filter((item) => item.review).length,
    daysSinceInput: daysSince(mostRecentInput, now),
    daysSinceProduction: daysSince(mostRecentProduction, now),
    learningFocuses: actions.map((action) => ({
      id: String(action._id), title: action.title, detail: action.detail, count: action.occurrenceCount,
    })),
    recentActivityIds,
    previousDeepPulseCompleted,
    outsideInput: {
      durationMinutes: todayExposure?.durationMinutes ?? 0,
      effectiveMinutes: todayExposure?.effectiveMinutes ?? 0,
      targetEffectiveMinutes,
      suggestedMinutes: Math.ceil((targetEffectiveMinutes / 0.4) / 5) * 5,
      entryCount: todayExposure?.entryCount ?? 0,
    },
  };
}

async function reconcilePlan(ctx: MutationCtx, planId: Id<"masteryPlans">, now: number) {
  const plan = await ctx.db.get(planId);
  if (!plan) return;
  const activities = await liveLearningPlanActivities(ctx, planId);
  const liveBase = activities.filter((activity) => activity.cycle === 0);
  const baseComplete = liveBase.length > 0 && liveBase.every((activity) => activity.status === "completed");
  const liveAll = activities;
  const allComplete = liveAll.length > 0 && liveAll.every((activity) => activity.status === "completed");
  await ctx.db.patch(planId, {
    status: allComplete ? "completed" : "active",
    baseCompletedAt: baseComplete ? plan.baseCompletedAt ?? now : plan.baseCompletedAt,
    completedAt: allComplete ? now : undefined,
    updatedAt: now,
  });
}

export async function completeLearningActivity(ctx: MutationCtx, input: {
  userId: Id<"users">;
  learningProfileId: Id<"learningProfiles">;
  activityId?: Id<"masteryMissions">;
  sourceId: string;
}) {
  if (!input.activityId) return;
  const activity = await ctx.db.get(input.activityId);
  if (!activity || activity.learningProfileId !== input.learningProfileId || activity.status === "completed" || activity.status === "replaced") return;
  const now = Date.now();
  await ctx.db.patch(input.activityId, {
    status: "completed",
    sourceId: input.sourceId,
    completedAt: now,
    updatedAt: now,
  });
  await reconcilePlan(ctx, activity.planId, now);
  const brief = await ctx.db.query("coachBriefs").withIndex("by_learningProfileId", (q) => q.eq("learningProfileId", input.learningProfileId)).unique();
  if (brief && !brief.dirty) await ctx.db.patch(brief._id, { dirty: true, updatedAt: now });
  await emitSuccess(ctx, "mastery_mission_complete", String(input.userId), {
    "mastery.mission_id": String(activity._id),
    "mastery.plan_id": String(activity.planId),
    "mastery.activity_id": activity.activityId,
    "mastery.family": activity.family,
  });
}

export async function completeReadingLearningActivity(ctx: MutationCtx, input: {
  userId: Id<"users">;
  learningProfileId: Id<"learningProfiles">;
  readingId: Id<"digestItems">;
  activityId?: Id<"masteryMissions">;
}) {
  let activity = input.activityId ? await ctx.db.get(input.activityId) : null;
  if (
    activity
    && (
      activity.learningProfileId !== input.learningProfileId
      || activity.launch.kind !== "digest"
      || activity.launch.digestItemId !== input.readingId
    )
  ) {
    activity = null;
  }
  if (!activity) {
    const [inProgress, pending] = await Promise.all([
      ctx.db.query("masteryMissions")
        .withIndex("by_learningProfileId_and_status", (q) => q.eq("learningProfileId", input.learningProfileId).eq("status", "in_progress"))
        .take(8),
      ctx.db.query("masteryMissions")
        .withIndex("by_learningProfileId_and_status", (q) => q.eq("learningProfileId", input.learningProfileId).eq("status", "pending"))
        .take(8),
    ]);
    activity = [...inProgress, ...pending].find(
      (candidate) => candidate.launch.kind === "digest" && candidate.launch.digestItemId === input.readingId,
    ) ?? null;
  }
  await completeLearningActivity(ctx, {
    userId: input.userId,
    learningProfileId: input.learningProfileId,
    activityId: activity?._id,
    sourceId: String(input.readingId),
  });
}

export async function learningActivityCompletionEvidence(
  ctx: ReadCtx,
  activity: Doc<"masteryMissions">,
): Promise<string | null> {
  if (activity.launch.kind === "digest") {
    const reading = await ctx.db.get(activity.launch.digestItemId);
    return reading?.learningProfileId === activity.learningProfileId && reading.status === "complete"
      ? String(reading._id)
      : null;
  }
  if (activity.launch.kind === "practice") {
    const session = await ctx.db.query("practiceSessions")
      .withIndex("by_masteryMissionId", (q) => q.eq("masteryMissionId", activity._id))
      .unique();
    return session?.status === "completed" ? String(session._id) : null;
  }
  if (activity.launch.kind === "reading_lab") {
    const sessions = await ctx.db.query("readingLabPieces")
      .withIndex("by_learningProfileId_and_status_and_createdAt", (q) => q.eq("learningProfileId", activity.learningProfileId).eq("status", "ready"))
      .order("desc")
      .take(20);
    const session = sessions.find((candidate) => candidate.masteryMissionId === activity._id && candidate.consumedAt);
    return session ? String(session._id) : null;
  }
  if (activity.launch.kind === "guided_learning") {
    const sessions = await ctx.db.query("guidedLearningSessions")
      .withIndex("by_learningProfileId_and_status_and_updatedAt", (q) => q.eq("learningProfileId", activity.learningProfileId).eq("status", "completed"))
      .order("desc")
      .take(20);
    const session = sessions.find((candidate) => candidate.masteryMissionId === activity._id);
    return session ? String(session._id) : null;
  }
  if (activity.launch.kind === "roleplay") {
    const sessions = await ctx.db.query("roleplaySessions")
      .withIndex("by_learningProfileId_and_status_and_createdAt", (q) => q.eq("learningProfileId", activity.learningProfileId).eq("status", "completed"))
      .order("desc")
      .take(20);
    const session = sessions.find((candidate) => candidate.masteryMissionId === activity._id && candidate.review);
    return session ? String(session._id) : null;
  }
  const terms = await ctx.db.query("terms")
    .withIndex("by_learningProfileId_and_createdAt", (q) => q.eq("learningProfileId", activity.learningProfileId))
    .order("desc")
    .take(activity.launch.targetCount);
  const startedAt = activity.startedAt ?? activity.createdAt;
  return terms.length >= activity.launch.targetCount && terms.every((term) => term.createdAt >= startedAt)
    ? `capture:${terms.map((term) => term._id).join(",")}`
    : null;
}
