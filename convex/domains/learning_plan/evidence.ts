import type { Doc, Id } from "../../_generated/dataModel";
import { env, type MutationCtx, type QueryCtx } from "../../_generated/server";
import type {
  ExposureChannel,
  TrainingRhythm,
} from "../../../src/domains/learning-profile/model";
import type { ActivityFamily } from "../../../src/domains/learning-plan/model";
import { dailyExposureTarget } from "../../../src/domains/learning-plan/exposure";
import { recordActivityEvidence } from "./activity_evidence";
import {
  collectActivityHistory,
  type ActivityEvidenceSnapshot,
} from "./activity_history";
import type {
  ActivityEvidenceLaunchKind,
  ActivityEvidenceSourceKind,
} from "./activity_identity";
import { defaultExposure, defaultRhythm } from "./policy";
import { preferenceMap } from "./preferences";
import type { LearningPlanState } from "./state";
import { desiredLanguageSelfForCompletedProfile } from "../learning_profile/desired_language_self";
import { speakingBudgetProjection } from "../coach_access/speaking_budget";
import { nextGuidedLearningRecommendation } from "../../../src/domains/guided-learning/recommendation";
import { FEATURES } from "../../../src/constants/features";
import {
  rebaseExaminationProgress,
  UNIFIED_READING_BASIS_VERSION,
} from "./level_readiness";

export type { ActivityEvidenceSnapshot } from "./activity_history";

type ReadCtx = QueryCtx | MutationCtx;
const DAY_MS = 86_400_000;
const SRS_INTERVAL_DAYS = [0, 1, 3, 7, 30];

async function completedReadingSources(
  ctx: ReadCtx,
  profileId: Id<"learningProfiles">,
  legacyCompletions: Doc<"digestItems">[],
) {
  // Saving or revisiting a reading uses the same source document. Its Activity
  // Evidence receipt is another representation of that completion.
  const sources = new Set<string>(legacyCompletions.map((item) => item._id));
  for (const status of ["complete", "in_progress", "unread"] as const) {
    const readings = ctx.db.query("digestItems")
      .withIndex("by_learningProfileId_and_isDeleted_and_status_and_completedAt", (q) => {
        const byStatus = q.eq("learningProfileId", profileId).eq("isDeleted", false).eq("status", status);
        return status === "complete" ? byStatus : byStatus.gt("completedAt", null);
      });
    for await (const reading of readings) {
      sources.add(reading._id);
    }
  }
  const pieces = ctx.db.query("readingLabPieces")
    .withIndex("by_learningProfileId_and_status_and_createdAt", (q) =>
      q.eq("learningProfileId", profileId).eq("status", "ready"));
  for await (const piece of pieces) {
    if (piece.consumedAt !== undefined) sources.add(piece._id);
  }
  return sources.size;
}

function daysSince(timestamp: number | null | undefined, now: number) {
  return timestamp ? Math.max(0, Math.floor((now - timestamp) / DAY_MS)) : null;
}

function profileConfiguration(profile: Doc<"learningProfiles">) {
  return {
    desiredLanguageSelf: desiredLanguageSelfForCompletedProfile(profile),
    trainingRhythm: defaultRhythm(
      profile.trainingRhythm as TrainingRhythm | undefined,
    ),
    exposureChannels: defaultExposure(
      profile.exposureChannels as ExposureChannel[] | undefined,
    ),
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
  const [
    profile,
    user,
    schedule,
    actions,
    everydayJourney,
    activityPreferences,
    history,
    guidedLearningProgress,
  ] = await Promise.all([
    ctx.db.get(input.learningProfileId),
    ctx.db.get(input.userId),
    ctx.db.query("coachSchedules")
      .withIndex("by_learningProfileId", (q) => q.eq("learningProfileId", input.learningProfileId))
      .unique(),
    ctx.db.query("learningActions")
      .withIndex("by_learningProfileId_and_lastSeenAt", (q) =>
        q.eq("learningProfileId", input.learningProfileId))
      .order("desc").take(50),
    ctx.db.query("everydayTermJourneys")
      .withIndex("by_learningProfileId", (q) =>
        q.eq("learningProfileId", input.learningProfileId))
      .unique(),
    preferenceMap(ctx, input.learningProfileId, input.now),
    collectActivityHistory(ctx, input),
    ctx.db.query("guidedLearningChapterProgress")
      .withIndex("by_learningProfileId_and_topicId", (q) =>
        q.eq("learningProfileId", input.learningProfileId))
      .take(500),
  ]);
  if (!profile || profile.userId !== input.userId) {
    throw new Error("Learning profile not found");
  }

  const activeTerms = history.terms.filter((term) => !term.isArchived);
  const legacyCompletions = history.deliveryReadings.filter((item) => item.status === "complete");
  const readinessEvidence = {
    proficiencyLevel: profile.proficiency ?? 1,
    activeTermCount: activeTerms.filter((term) => term.status >= 1 || term.reviewCount > 0).length,
    masteredTermCount: activeTerms.filter((term) => term.status >= 4).length,
    completedReadingCount: await completedReadingSources(ctx, profile._id, legacyCompletions),
    activeDaysLast14: history.battery.activeDays,
  };
  let examinationProgress = profile.examinationProgress;
  if ((profile.readinessBasisVersion ?? 0) < UNIFIED_READING_BASIS_VERSION) {
    if (examinationProgress?.level === readinessEvidence.proficiencyLevel) {
      examinationProgress = {
        ...examinationProgress,
        ...rebaseExaminationProgress(readinessEvidence, legacyCompletions.length, examinationProgress),
      };
    }
    // Queries project the same transition until a Learning Plan or Examination
    // mutation can persist it. Subsequent Examination baselines use this basis.
    if ("patch" in ctx.db) {
      await ctx.db.patch(profile._id, {
        examinationProgress,
        readinessBasisVersion: UNIFIED_READING_BASIS_VERSION,
      });
    }
  }
  const profileConfig = profileConfiguration(profile);
  const todayExposure = history.exposureByDate.get(input.localDate);
  const generatedTarget = dailyExposureTarget({
    proficiencyLevel: profile.proficiency ?? 1,
    trainingRhythm: profileConfig.trainingRhythm,
    languageBattery: history.battery.languageBattery,
    daysSinceActivity: history.battery.daysSinceActivity,
  });
  const targetEffectiveMinutes = todayExposure?.targetEffectiveMinutes
    ?? generatedTarget.targetEffectiveMinutes;
  const speakingBudget = env.SPEAKING_ENABLED === "true"
    && profile.language === "it"
    && user
    && (!FEATURES.CALENDAR_GATED_ACCESS_ENABLED || schedule?.status === "active")
    ? await speakingBudgetProjection(ctx, {
        user,
        timeZone: (FEATURES.CALENDAR_GATED_ACCESS_ENABLED ? undefined : profile.budgetTimeZone)
          ?? schedule?.timeZone ?? "UTC",
        now: input.now,
      })
    : null;

  return {
    userId: String(input.userId),
    learningLanguage: profile.language,
    localDate: input.localDate,
    timeZone: input.timeZone,
    ...readinessEvidence,
    desiredLanguageSelf: profileConfig.desiredLanguageSelf,
    examinationProgress,
    interestAreas: profile.domains ?? [],
    trainingRhythm: profileConfig.trainingRhythm,
    exposureChannels: profileConfig.exposureChannels,
    languageBattery: history.battery.languageBattery,
    dailyActivityCredits: history.battery.dailyCredits,
    heatmap: history.battery.heatmap,
    daysSinceActivity: history.battery.daysSinceActivity,
    lastMeaningfulActivityAt: history.lastMeaningfulActivityAt,
    totalTermCount: activeTerms.length,
    overdueTerms: activeTerms.filter((term) => {
      if (!term.lastReviewedAt) return true;
      return input.now - term.lastReviewedAt
        >= (SRS_INTERVAL_DAYS[term.status] ?? 0) * DAY_MS;
    }).length,
    freshTerms: activeTerms.filter(
      (term) => input.now - term.createdAt <= 2 * DAY_MS,
    ).length,
    hardTerms: activeTerms.filter(
      (term) => term.reviewCount >= 2 && term.status <= 2,
    ).length,
    unreadReadings: (FEATURES.DAILY_DELIVERY_ENABLED ? history.deliveryReadings : [])
      .filter((item) => item.status !== "complete")
      .map((item) => ({
        id: String(item._id),
        title: item.title,
        topic: item.topic,
      })),
    consumedReadingCount: history.readingLabPieces.filter(
      (item) => item.consumedAt,
    ).length,
    reviewedRoleplayCount: history.roleplays.filter((item) => item.review).length,
    daysSinceInput: daysSince(history.mostRecentInput, input.now),
    daysSinceProduction: daysSince(history.mostRecentProduction, input.now),
    learningFocuses: actions.map((action) => ({
      id: String(action._id),
      title: action.title,
      detail: action.detail,
      count: action.occurrenceCount,
    })),
    guidedLearningRecommendation: nextGuidedLearningRecommendation({
      languageCode: profile.language,
      levelId: profile.proficiency ?? 1,
      progress: guidedLearningProgress,
    }) ?? undefined,
    recentActivityIds: history.recentActivityIds,
    recentActivityKeys: history.recentActivityKeys,
    recentFamilyCompletions: history.recentFamilyCompletions,
    activityPreferences,
    averageCreditsPerActiveDay: history.averageCreditsPerActiveDay,
    fixedCommitmentFamilies: everydayJourney && everydayJourney.status !== "complete"
      ? ["retrieval"]
      : [],
    previousDeepPulseCompleted: history.previousDeepPulseCompleted,
    speakingCapacitySeconds: speakingBudget
      ? Math.min(speakingBudget.dailyRemainingSeconds, speakingBudget.cycleRemainingSeconds)
      : 0,
    outsideInput: {
      durationMinutes: todayExposure?.durationMinutes ?? 0,
      effectiveMinutes: todayExposure?.effectiveMinutes ?? 0,
      targetEffectiveMinutes,
      suggestedMinutes: Math.ceil((targetEffectiveMinutes / 0.4) / 5) * 5,
      entryCount: todayExposure?.entryCount ?? 0,
    },
  };
}

export async function completeLearningActivity(ctx: MutationCtx, input: {
  userId: Id<"users">;
  learningProfileId: Id<"learningProfiles">;
  activityId?: Id<"masteryMissions">;
  family: ActivityFamily;
  launchKind: ActivityEvidenceLaunchKind;
  sourceKind: ActivityEvidenceSourceKind;
  sourceId: string;
  credits: number;
  occurredAt?: number;
}) {
  return await recordActivityEvidence(ctx, {
    ...input,
    occurredAt: input.occurredAt ?? Date.now(),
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
        .withIndex("by_learningProfileId_and_status", (q) => q
          .eq("learningProfileId", input.learningProfileId)
          .eq("status", "in_progress"))
        .take(8),
      ctx.db.query("masteryMissions")
        .withIndex("by_learningProfileId_and_status", (q) => q
          .eq("learningProfileId", input.learningProfileId)
          .eq("status", "pending"))
        .take(8),
    ]);
    activity = [...inProgress, ...pending].find((candidate) =>
      candidate.launch.kind === "digest"
      && candidate.launch.digestItemId === input.readingId
    ) ?? null;
  }
  await recordActivityEvidence(ctx, {
    userId: input.userId,
    learningProfileId: input.learningProfileId,
    activityId: activity?._id,
    family: "input",
    launchKind: "reading",
    sourceKind: "reading",
    sourceId: String(input.readingId),
    credits: 3,
    occurredAt: Date.now(),
  });
}
