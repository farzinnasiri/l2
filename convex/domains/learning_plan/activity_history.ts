import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import type { ActivityFamily } from "../../../src/domains/learning-plan/model";
import {
  dailyExposureCredits,
  effectiveExposureMinutes,
} from "../../../src/domains/learning-plan/exposure";
import {
  calculateLanguageBattery,
  type ActivityCredit,
} from "../learner_state/battery";
import { evidenceLaunchKind, learningActivityKey } from "./activity_identity";
import { LEARNING_PLAN_MAX_DAILY_ACTIVITIES } from "./policy";
import { localDateAt, recentLocalDates } from "../../platform/time/local_calendar";

type ReadCtx = QueryCtx | MutationCtx;
const DAY_MS = 86_400_000;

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

function addExposure(
  days: Map<string, ExposureDay>,
  entry: Doc<"exposureEntries">,
) {
  const day = days.get(entry.localDate) ?? {
    durationMinutes: 0,
    effectiveMinutes: 0,
    targetEffectiveMinutes: entry.targetEffectiveMinutes,
    entryCount: 0,
  };
  day.durationMinutes += entry.durationMinutes;
  day.effectiveMinutes += effectiveExposureMinutes(
    entry.durationMinutes,
    entry.comprehensionLevel,
  );
  day.entryCount += 1;
  days.set(entry.localDate, day);
}

function familyCount(
  evidence: Doc<"activityEvidence">[],
  family: ActivityFamily,
  cutoff: number,
) {
  return evidence.filter(
    (item) => item.family === family && item.occurredAt >= cutoff,
  ).length;
}

function completedGuidedLearningFamily(
  session: Doc<"guidedLearningSessions">,
): ActivityFamily | null {
  if (session.endedEarly) return null;
  if (!session.request.mode) return "repair";
  if (!session.review?.passed) return null;
  return session.request.mode === "lesson" ? "input" : "production";
}

export async function collectActivityHistory(ctx: ReadCtx, input: {
  learningProfileId: Id<"learningProfiles">;
  localDate: string;
  timeZone: string;
  now: number;
  evidence?: ActivityEvidenceSnapshot;
}) {
  // Activity History is a Learning Plan projection. The direct reads below are
  // legacy-source adapters used until every completion source emits Activity
  // Evidence; the callers receive only canonical Learning Plan state.
  const [
    terms,
    deliveryReadings,
    readingLabPieces,
    roleplays,
    practiceSessions,
    guidedLearningSessions,
    sceneDescriptionSessions,
    recentPlans,
    exposureEntries,
    recordedEvidence,
    lifeEngagement,
  ] = await Promise.all([
    input.evidence?.terms ?? ctx.db.query("terms")
      .withIndex("by_learningProfileId_and_createdAt", (q) =>
        q.eq("learningProfileId", input.learningProfileId))
      .collect(),
    input.evidence?.deliveryReadings ?? ctx.db.query("digestItems")
      .withIndex("by_learningProfileId_and_isDeleted_and_createdAt", (q) => q
        .eq("learningProfileId", input.learningProfileId)
        .eq("isDeleted", false))
      .order("desc").take(200),
    ctx.db.query("readingLabPieces")
      .withIndex("by_learningProfileId_and_status_and_createdAt", (q) => q
        .eq("learningProfileId", input.learningProfileId)
        .eq("status", "ready"))
      .order("desc").take(100),
    ctx.db.query("roleplaySessions")
      .withIndex("by_learningProfileId_and_status_and_createdAt", (q) => q
        .eq("learningProfileId", input.learningProfileId)
        .eq("status", "completed"))
      .order("desc").take(100),
    ctx.db.query("practiceSessions")
      .withIndex("by_learningProfileId_and_startedAt", (q) =>
        q.eq("learningProfileId", input.learningProfileId))
      .order("desc").take(100),
    ctx.db.query("guidedLearningSessions")
      .withIndex("by_learningProfileId_and_status_and_updatedAt", (q) => q
        .eq("learningProfileId", input.learningProfileId)
        .eq("status", "completed"))
      .order("desc").take(100),
    ctx.db.query("sceneDescriptionSessions")
      .withIndex("by_learningProfileId_and_status_and_createdAt", (q) => q
        .eq("learningProfileId", input.learningProfileId)
        .eq("status", "completed"))
      .order("desc").take(100),
    ctx.db.query("masteryPlans")
      .withIndex("by_learningProfileId_and_createdAt", (q) =>
        q.eq("learningProfileId", input.learningProfileId))
      .order("desc").take(8),
    ctx.db.query("exposureEntries")
      .withIndex("by_learningProfileId_and_createdAt", (q) =>
        q.eq("learningProfileId", input.learningProfileId))
      .order("desc").take(500),
    ctx.db.query("activityEvidence")
      .withIndex("by_learningProfileId_and_occurredAt", (q) => q
        .eq("learningProfileId", input.learningProfileId)
        .gte("occurredAt", input.now - 112 * DAY_MS))
      .order("desc")
      .take(500),
    ctx.db.query("lifeDailyEngagement")
      .withIndex("by_profile_date", (q) => q
        .eq("learningProfileId", input.learningProfileId)
        .eq("localDate", input.localDate))
      .take(32),
  ]);

  const activeTerms = terms.filter((term) => !term.isArchived);
  const recordedSources = new Set(
    recordedEvidence.map((item) => `${item.sourceKind}:${item.sourceId}`),
  );
  const activityCredits: ActivityCredit[] = recordedEvidence.map((item) => ({
    date: item.localDate,
    credits: item.credits,
  }));
  for (const term of activeTerms) {
    if (!recordedSources.has(`term:${term._id}`)) {
      activityCredits.push({
        date: localDateAt(term.createdAt, input.timeZone),
        credits: 1,
      });
    }
    if (term.lastReviewedAt && !term.lastPracticeSessionId) {
      activityCredits.push({
        date: localDateAt(term.lastReviewedAt, input.timeZone),
        credits: 2,
      });
    }
  }
  for (const session of practiceSessions) {
    if (
      session.status === "completed"
      && session.completedAt
      && !recordedSources.has(`practice_session:${session._id}`)
    ) {
      activityCredits.push({
        date: localDateAt(session.completedAt, input.timeZone),
        credits: session.requestedSize === 10 ? 3 : 2,
      });
    }
  }
  for (const reading of deliveryReadings) {
    if (
      reading.status === "complete"
      && reading.completedAt
      && !recordedSources.has(`reading:${reading._id}`)
    ) {
      activityCredits.push({
        date: localDateAt(reading.completedAt, input.timeZone),
        credits: 3,
      });
    }
  }
  for (const reading of readingLabPieces) {
    if (
      reading.consumedAt
      && !recordedSources.has(`reading_lab_session:${reading._id}`)
    ) {
      const credits = reading.request.length === "long"
        ? 5
        : reading.request.length === "medium"
          ? 4
          : 3;
      activityCredits.push({
        date: localDateAt(reading.consumedAt, input.timeZone),
        credits,
      });
    }
  }
  for (const roleplay of roleplays) {
    if (
      roleplay.review
      && roleplay.completedAt
      && !recordedSources.has(`roleplay_session:${roleplay._id}`)
    ) {
      activityCredits.push({
        date: localDateAt(roleplay.completedAt, input.timeZone),
        credits: 4,
      });
    }
  }
  for (const session of guidedLearningSessions) {
    if (
      session.completedAt
      && completedGuidedLearningFamily(session)
      && !recordedSources.has(`guided_learning_session:${session._id}`)
    ) {
      activityCredits.push({
        date: localDateAt(session.completedAt, input.timeZone),
        credits: 4,
      });
    }
  }
  for (const session of sceneDescriptionSessions) {
    if (
      session.completedAt
      && !recordedSources.has(`scene_description_session:${session._id}`)
    ) {
      activityCredits.push({
        date: localDateAt(session.completedAt, input.timeZone),
        credits: 4,
      });
    }
  }

  const exposureByDate = new Map<string, ExposureDay>();
  const legacyExposureByDate = new Map<string, ExposureDay>();
  for (const entry of exposureEntries) {
    addExposure(exposureByDate, entry);
    if (!recordedSources.has(`exposure_entry:${entry._id}`)) {
      addExposure(legacyExposureByDate, entry);
    }
  }
  for (const [date, exposure] of legacyExposureByDate) {
    activityCredits.push({
      date,
      credits: dailyExposureCredits(
        exposure.effectiveMinutes,
        exposure.targetEffectiveMinutes,
      ),
    });
  }

  for (const engagement of lifeEngagement) {
    activityCredits.push({
      date: engagement.localDate,
      credits: 0,
      immersionMinutes: engagement.activeSeconds / 60,
    });
  }

  const battery = calculateLanguageBattery(
    activityCredits,
    recentLocalDates(input.now, input.timeZone, 112),
  );
  const recentCutoff = input.now - 14 * DAY_MS;
  const recentActivityIds: string[] = [];
  const recentActivityKeys: string[] = [];
  const recentPlan = recentPlans.find((plan) => plan.localDate !== input.localDate);
  let previousDeepPulseCompleted = false;
  for (const plan of recentPlans) {
    const activities = await ctx.db.query("masteryMissions")
      .withIndex("by_planId_and_ordinal", (q) => q.eq("planId", plan._id))
      .take(LEARNING_PLAN_MAX_DAILY_ACTIVITIES);
    recentActivityIds.push(...activities
      .filter((activity) => activity.status === "completed")
      .map((activity) => activity.activityId));
    recentActivityKeys.push(...activities
      .filter((activity) =>
        activity.status === "completed"
        && (activity.completedAt ?? 0) >= recentCutoff)
      .map((activity) => learningActivityKey(
        activity.family,
        evidenceLaunchKind(activity.launch),
      )));
    if (
      plan._id === recentPlan?._id
      && plan.baseCompletedAt
      && input.now - plan.baseCompletedAt <= 2 * DAY_MS
    ) {
      previousDeepPulseCompleted = activities.filter((activity) =>
        activity.cycle === 0 && activity.status === "completed").length >= 4;
    }
  }
  recentActivityKeys.push(...recordedEvidence
    .filter((item) => item.occurredAt >= recentCutoff)
    .map((item) => learningActivityKey(item.family, item.launchKind)));

  const mostRecentInput = Math.max(
    0,
    ...deliveryReadings
      .filter((item) => item.status === "complete")
      .map((item) => item.completedAt ?? 0),
    ...readingLabPieces.map((item) => item.consumedAt ?? 0),
    ...exposureEntries.map((entry) => entry.createdAt),
    ...recordedEvidence
      .filter((item) => item.family === "input")
      .map((item) => item.occurredAt),
  );
  const mostRecentProduction = Math.max(
    0,
    ...roleplays.filter((item) => item.review).map((item) => item.completedAt ?? 0),
    ...guidedLearningSessions.map((item) => item.completedAt ?? 0),
    ...sceneDescriptionSessions.map((item) => item.completedAt ?? 0),
    ...recordedEvidence
      .filter((item) => item.family === "production" || item.family === "repair")
      .map((item) => item.occurredAt),
  );
  const lastMeaningfulActivityAt = Math.max(
    0,
    ...activeTerms.flatMap((term) => [term.createdAt, term.lastReviewedAt ?? 0]),
    ...practiceSessions
      .filter((session) => session.status === "completed")
      .map((session) => session.completedAt ?? 0),
    ...deliveryReadings
      .filter((item) => item.status === "complete")
      .map((item) => item.completedAt ?? item.lastReadAt ?? 0),
    ...readingLabPieces.map((item) => item.consumedAt ?? 0),
    ...roleplays.filter((item) => item.review).map((item) => item.completedAt ?? 0),
    ...guidedLearningSessions.map((item) => item.completedAt ?? 0),
    ...sceneDescriptionSessions.map((item) => item.completedAt ?? 0),
    ...exposureEntries.map((entry) => entry.createdAt),
    ...recordedEvidence.map((item) => item.occurredAt),
  );
  const recentFamilyCompletions: Partial<Record<ActivityFamily, number>> = {
    retrieval: familyCount(recordedEvidence, "retrieval", recentCutoff)
      + practiceSessions.filter((session) => session.status === "completed"
        && (session.completedAt ?? 0) >= recentCutoff
        && !recordedSources.has(`practice_session:${session._id}`)).length,
    input: familyCount(recordedEvidence, "input", recentCutoff)
      + deliveryReadings.filter((item) => item.status === "complete"
        && (item.completedAt ?? 0) >= recentCutoff
        && !recordedSources.has(`reading:${item._id}`)).length
      + readingLabPieces.filter((item) => (item.consumedAt ?? 0) >= recentCutoff
        && !recordedSources.has(`reading_lab_session:${item._id}`)).length
      + exposureEntries.filter((entry) => entry.createdAt >= recentCutoff
        && !recordedSources.has(`exposure_entry:${entry._id}`)).length
      + guidedLearningSessions.filter((item) =>
        completedGuidedLearningFamily(item) === "input"
        && (item.completedAt ?? 0) >= recentCutoff
        && !recordedSources.has(`guided_learning_session:${item._id}`)).length,
    production: familyCount(recordedEvidence, "production", recentCutoff)
      + roleplays.filter((item) => item.review
        && (item.completedAt ?? 0) >= recentCutoff
        && !recordedSources.has(`roleplay_session:${item._id}`)).length
      + sceneDescriptionSessions.filter((item) =>
        (item.completedAt ?? 0) >= recentCutoff
        && !recordedSources.has(`scene_description_session:${item._id}`)).length
      + guidedLearningSessions.filter((item) =>
        completedGuidedLearningFamily(item) === "production"
        && (item.completedAt ?? 0) >= recentCutoff
        && !recordedSources.has(`guided_learning_session:${item._id}`)).length,
    repair: familyCount(recordedEvidence, "repair", recentCutoff)
      + guidedLearningSessions.filter((item) =>
        completedGuidedLearningFamily(item) === "repair"
        &&
        (item.completedAt ?? 0) >= recentCutoff
        && !recordedSources.has(`guided_learning_session:${item._id}`)).length,
    capture: familyCount(recordedEvidence, "capture", recentCutoff)
      + activeTerms.filter((term) => term.createdAt >= recentCutoff
        && !recordedSources.has(`term:${term._id}`)).length,
  };
  const activeCreditDays = battery.dailyCredits.filter((credits) => credits > 0);

  return {
    terms,
    deliveryReadings,
    readingLabPieces,
    roleplays,
    practiceSessions,
    exposureByDate,
    battery,
    mostRecentInput,
    mostRecentProduction,
    lastMeaningfulActivityAt: lastMeaningfulActivityAt || null,
    recentActivityIds,
    recentActivityKeys,
    recentFamilyCompletions,
    averageCreditsPerActiveDay: activeCreditDays.length
      ? activeCreditDays.reduce((sum, credits) => sum + credits, 0)
        / activeCreditDays.length
      : 0,
    previousDeepPulseCompleted,
  };
}
