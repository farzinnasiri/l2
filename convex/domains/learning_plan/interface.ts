import { ensureCatchUpActivity, CATCH_UP_ACTIVITY_ID } from "./catch_up";
import { ConvexError, v } from "convex/values";
import { api } from "../../_generated/api";
import { env, internalMutation, mutation, query, type MutationCtx, type QueryCtx } from "../../_generated/server";
import type { Doc } from "../../_generated/dataModel";
import { FEATURES } from "../../../src/constants/features";
import { requireCompletedLearningProfile } from "../learning_profile/interface";
import { collectLearningPlanState } from "./evidence";
import { activityMinutes, learningPlanOverview } from "./overview";
import { LEARNING_PLAN_MAX_PLANNED_ACTIVITIES, LEARNING_PLAN_POLICY_VERSION } from "./policy";
import { planDailyActivities, type PlannedActivity } from "./planner";
import { localDateAt, validatedLocalDate } from "../../platform/time/local_calendar";
import { emitSuccess } from "../../platform/observability/wide_events";
import { resolveCoachEntitlement } from "../coach_access/policy";
import { activeCoachAppointment, coachAppointmentForLocalDate } from "../coach_access/appointments";
import type { LearningActivityLaunch } from "../../../src/domains/learning-plan/model";
import { liveLearningPlanActivities } from "./activities";
import {
  ensureEverydayJourneyActivity,
  EVERYDAY_1000_ACTIVITY_ID,
} from "./everyday_activity";
import { EVERYDAY_JOURNEY_POLICY } from "../../../src/domains/vocabulary/everyday-journey";
import { learningActivityAvailability } from "./availability";
import type { Id } from "../../_generated/dataModel";
import { evidenceLaunchKind } from "./activity_identity";
import { recordPreferenceSignal } from "./preferences";
import { UNIFIED_READING_BASIS_VERSION } from "./level_readiness";
import { speakingAvailability } from "../speaking/sessions";
import { reconcileLearningPlanStatus } from "./plan_status";
import { activeLockIn, ensureLockInDay } from "./lock_in";

/** Between lock-ins the day is maintenance: about half an hour, Everyday 1000 included. */
export const MAINTENANCE_MINUTES = 30;

async function fitMaintenance(ctx: MutationCtx, learningProfileId: Id<"learningProfiles">, activities: PlannedActivity[]) {
  const journey = await ctx.db.query("everydayTermJourneys")
    .withIndex("by_learningProfileId", (q) => q.eq("learningProfileId", learningProfileId))
    .unique();
  let left = MAINTENANCE_MINUTES - (journey && journey.status !== "complete" ? EVERYDAY_JOURNEY_POLICY.termsPerStep : 0);
  const kept: PlannedActivity[] = [];
  for (const activity of activities) {
    const minutes = activityMinutes({ launch: storedActivityLaunch(activity.launch) });
    // Activities come in priority order; keep the first, then whatever still fits.
    if (kept.length && minutes > left) continue;
    kept.push(activity);
    left -= minutes;
  }
  return kept;
}

/** A lock-in owns the day; otherwise Everyday 1000 and catch-up join L2's plan. */
async function ensureDayCommitments(ctx: MutationCtx, plan: Doc<"masteryPlans">) {
  if (await ensureLockInDay(ctx, plan)) return;
  await ensureEverydayJourneyActivity(ctx, plan);
  await ensureCatchUpActivity(ctx, plan);
}

const activityStartCapabilities = {
  reading_lab: "reading_lab_start",
  roleplay: "roleplay_start",
  guided_learning: "guided_learning_start",
  scene_description: "scene_description_start",
} as const;

async function onDemandActivityDenial(
  ctx: QueryCtx | MutationCtx,
  learningProfileId: Id<"learningProfiles">,
  kind: Doc<"masteryMissions">["launch"]["kind"],
  now: number,
): Promise<{ code: string; availableAt?: number } | null> {
  if (kind === "speaking") {
    const available = await speakingAvailability(ctx, learningProfileId);
    return available.canStart || ("canUseCycleAllowance" in available && available.canUseCycleAllowance)
      ? null : { code: "COACH_CAPABILITY_UNAVAILABLE" };
  }
  if (kind === "reading_lab" || kind === "roleplay" || kind === "guided_learning" || kind === "scene_description") {
    const { capabilities } = await ctx.runQuery(api.domains.coach_access.availability_interface.getStatus, {
      learningProfileId,
      presentationNow: now,
    });
    const decision = capabilities[activityStartCapabilities[kind]];
    if (!decision.allowed) {
      return {
        code: decision.code ?? "COACH_CAPABILITY_UNAVAILABLE",
        ...(decision.availableAt == null ? {} : { availableAt: decision.availableAt }),
      };
    }
  }
  return null;
}

const dateArgs = {
  learningProfileId: v.id("learningProfiles"),
  localDate: v.string(),
  timeZone: v.string(),
};

/** Unstarted activities from retired features: daily readings and the Catch-up Journey. */
function retiredReadingSuggestion(activity: { activityId: string; status: Doc<"masteryMissions">["status"] }) {
  const retired = (!FEATURES.DAILY_DELIVERY_ENABLED && activity.activityId === "digest_unread")
    || (!FEATURES.CATCH_UP_JOURNEY_ENABLED && activity.activityId === CATCH_UP_ACTIVITY_ID);
  return retired && (activity.status === "pending" || activity.status === "blocked");
}

async function removeRetiredReadingSuggestions(ctx: MutationCtx, planId: Id<"masteryPlans">) {
  const retired = (await liveLearningPlanActivities(ctx, planId)).filter(retiredReadingSuggestion);
  if (retired.length === 0) return;
  const now = Date.now();
  for (const activity of retired) {
    await ctx.db.patch(activity._id, { status: "replaced", replacedAt: now, updatedAt: now });
  }
  await reconcileLearningPlanStatus(ctx, planId, now);
}

async function insertActivities(ctx: MutationCtx, input: {
  plan: Doc<"masteryPlans">;
  activities: Array<PlannedActivity & { slotKey?: string }>;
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
      slotKey: activity.slotKey
        ?? `${activity.slotKind ?? (input.cycle === 0 ? "capability" : "supplemental")}:${activity.family}:${input.startOrdinal + index}`,
      slotKind: activity.slotKind ?? (input.cycle === 0 ? "capability" : "supplemental"),
      selectionScore: activity.selectionScore,
      createdAt: now,
      updatedAt: now,
    });
  }
}

async function linkPlanAppointment(
  ctx: MutationCtx,
  plan: Doc<"masteryPlans">,
  appointmentOccurrenceId: Id<"coachAppointmentOccurrences">,
) {
  const existing = await ctx.db
    .query("learningPlanAppointments")
    .withIndex("by_planId_and_appointmentOccurrenceId", (q) =>
      q.eq("planId", plan._id).eq("appointmentOccurrenceId", appointmentOccurrenceId),
    )
    .unique();
  const now = Date.now();
  if (existing) {
    await ctx.db.patch(existing._id, { updatedAt: now });
    return existing._id;
  }
  return await ctx.db.insert("learningPlanAppointments", {
    planId: plan._id,
    learningProfileId: plan.learningProfileId,
    appointmentOccurrenceId,
    localDate: plan.localDate,
    createdAt: now,
    updatedAt: now,
  });
}

async function publishLearningPlan(
  ctx: MutationCtx,
  plan: Doc<"masteryPlans">,
  userId: Id<"users">,
  now: number,
) {
  if (plan.publishedAt !== undefined) return;
  await ctx.db.patch(plan._id, { publishedAt: now, updatedAt: now });
  const activities = await liveLearningPlanActivities(ctx, plan._id);
  await emitSuccess(ctx, "learning_plan_policy_decision", String(userId), {
    "mastery.plan_id": String(plan._id),
    "mastery.policy_version": plan.policyVersion,
    "mastery.recovery": plan.recovery ?? false,
    "mastery.required_families": plan.requiredFamilies ?? [],
    "mastery.selected_activity_ids": activities.map((activity) => activity.activityId),
    "mastery.selected_families": activities.map((activity) => activity.family),
    "mastery.selected_formats": activities.map((activity) => evidenceLaunchKind(activity.launch)),
    "mastery.selection_scores": activities.map((activity) => String(activity.selectionScore)),
    "mastery.fixed_commitment_count": activities.filter((activity) =>
      activity.slotKind === "fixed_commitment").length,
    "mastery.exploration_activity_id": plan.explorationActivityId ?? "none",
  });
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

export async function ensureLearningPlan(ctx: MutationCtx, input: {
  userId: Doc<"users">["_id"];
  learningProfile: Doc<"learningProfiles">;
  localDate: string;
  timeZone: string;
  refreshExistingBefore?: number;
}) {
  const { userId, learningProfile, localDate, timeZone, refreshExistingBefore } = input;
  const existing = await ctx.db.query("masteryPlans")
    .withIndex("by_learningProfileId_and_localDate", (q) =>
      q.eq("learningProfileId", learningProfile._id).eq("localDate", localDate),
    )
    .unique();
  if (
    existing
    && (
      existing.publishedAt !== undefined
      || existing.completedAt !== undefined
      || refreshExistingBefore === undefined
      || (
        existing.policyVersion === LEARNING_PLAN_POLICY_VERSION
        && existing.createdAt >= refreshExistingBefore
      )
    )
  ) {
    if ((learningProfile.readinessBasisVersion ?? 0) < UNIFIED_READING_BASIS_VERSION) {
      await collectLearningPlanState(ctx, {
        userId, learningProfileId: learningProfile._id, localDate, timeZone, now: Date.now(),
      });
    }
    await ensureDayCommitments(ctx, existing);
    await removeRetiredReadingSuggestions(ctx, existing._id);
    return existing._id;
  }

  const now = Date.now();
  const [state, entitlement, appointment] = await Promise.all([
    collectLearningPlanState(ctx, {
      userId,
      learningProfileId: learningProfile._id,
      localDate,
      timeZone,
      now,
    }),
    resolveCoachEntitlement(ctx, userId),
    FEATURES.CALENDAR_GATED_ACCESS_ENABLED
      ? coachAppointmentForLocalDate(ctx, learningProfile._id, localDate, timeZone)
      : null,
  ]);
  const lockedIn = await activeLockIn(ctx, learningProfile._id, localDate);
  const suggested = planDailyActivities(state, {
    coachWindow: !FEATURES.CALENDAR_GATED_ACCESS_ENABLED || Boolean(appointment) || entitlement.unrestricted,
    coachActivityCount: !FEATURES.CALENDAR_GATED_ACCESS_ENABLED || appointment
      ? entitlement.settings.appointmentMissionCounts[state.trainingRhythm]
      : 0,
  });
  const planned = {
    ...suggested,
    activities: lockedIn ? [] : await fitMaintenance(ctx, learningProfile._id, suggested.activities),
  };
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
    const preservedPlannedCount = preserved.filter(
      (activity) => activity.activityId !== EVERYDAY_1000_ACTIVITY_ID && activity.activityId !== CATCH_UP_ACTIVITY_ID,
    ).length;
    const replacements = planned.activities
      .filter((activity) => !preservedActivityIds.has(activity.activityId))
      .slice(0, LEARNING_PLAN_MAX_PLANNED_ACTIVITIES - preservedPlannedCount);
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
      recovery: planned.recovery,
      requiredFamilies: planned.requiredFamilies,
      explorationActivityId: planned.explorationActivityId,
      updatedAt: refreshAt,
    });
    const refreshed = await ctx.db.get(existing._id);
    if (refreshed) await ensureDayCommitments(ctx, refreshed);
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
    recovery: planned.recovery,
    requiredFamilies: planned.requiredFamilies,
    explorationActivityId: planned.explorationActivityId,
    createdAt: now,
    updatedAt: now,
    appointmentOccurrenceId: appointment?._id,
    scheduleRevision: appointment?.scheduleRevision,
  });
  const plan = await ctx.db.get(planId);
  if (!plan) throw new ConvexError("Could not create today's plan");
  if (appointment) await linkPlanAppointment(ctx, plan, appointment._id);
  await insertActivities(ctx, {
    plan,
    activities: planned.activities,
    cycle: 0,
    startOrdinal: 0,
  });
  await ensureDayCommitments(ctx, plan);
  await emitSuccess(ctx, "mastery_plan_create", String(userId), {
    "mastery.plan_id": String(planId),
    "mastery.language": learningProfile.language,
    "mastery.mission_count": planned.activities.length,
  });
  return planId;
}

export async function todayLearningPlanOverview(
  ctx: QueryCtx,
  input: Parameters<typeof learningPlanOverview>[1],
): Promise<Awaited<ReturnType<typeof learningPlanOverview>>> {
  const overview = await learningPlanOverview(ctx, input);
  const plan = overview.plan;
  if (!plan || (FEATURES.DAILY_DELIVERY_ENABLED && FEATURES.CALENDAR_GATED_ACCESS_ENABLED)) return overview;

  const now = input.now ?? Date.now();
  const visible = plan.activities.filter((activity) => !retiredReadingSuggestion(activity));
  const activities = await Promise.all(visible.map(async (activity) => {
    if (FEATURES.CALENDAR_GATED_ACCESS_ENABLED || activity.availability !== "coach_window"
      || activity.status === "completed") return activity;
    const denial = await onDemandActivityDenial(ctx, input.learningProfileId,
      activity.launchKind === "reading" ? "digest" : activity.launchKind, now);
    return {
      ...activity,
      availability: "anytime" as const,
      status: denial ? "blocked" as const : activity.status === "blocked" ? "pending" as const : activity.status,
    };
  }));
  const base = activities.filter((activity) => activity.cycle === 0);
  return {
    ...overview,
    plan: {
      ...plan,
      needsPublish: plan.needsPublish || visible.length !== plan.activities.length,
      activities,
      totalCount: activities.length,
      baseComplete: base.length > 0 && base.every((activity) => activity.status === "completed"),
    },
  };
}

const getOverview = query({
  args: dateArgs,
  handler: async (ctx, args) => {
    const { userId } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    return await todayLearningPlanOverview(ctx, { userId, ...args });
  },
});

const ensureToday = mutation({
  args: dateArgs,
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const now = Date.now();
    const localDate = validatedLocalDate(args.localDate, args.timeZone, now);
    const planId = await ensureLearningPlan(ctx, {
      userId,
      learningProfile,
      localDate,
      timeZone: args.timeZone,
    });
    const plan = await ctx.db.get(planId);
    if (plan && plan.publishedAt === undefined) {
      await publishLearningPlan(ctx, plan, userId, now);
    }
    return planId;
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
    const timeZone = (FEATURES.CALENDAR_GATED_ACCESS_ENABLED ? undefined : learningProfile.budgetTimeZone)
      ?? schedule?.timeZone ?? "UTC";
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
    if (!FEATURES.CALENDAR_GATED_ACCESS_ENABLED) return null;
    const appointment = await ctx.db.get(args.appointmentId);
    if (!appointment || (appointment.status !== "scheduled" && appointment.status !== "attended")) return null;
    if (appointment.localDate !== localDateAt(Date.now(), appointment.timeZone)) return null;
    const learningProfile = await ctx.db.get(appointment.learningProfileId);
    if (!learningProfile || learningProfile.setupStatus !== "completed") return null;
    const [existing, state, entitlement] = await Promise.all([
      ctx.db.query("masteryPlans").withIndex("by_learningProfileId_and_localDate", (q) => q.eq("learningProfileId", learningProfile._id).eq("localDate", appointment.localDate)).unique(),
      collectLearningPlanState(ctx, { userId: learningProfile.userId, learningProfileId: learningProfile._id, localDate: appointment.localDate, timeZone: appointment.timeZone, now: Date.now() }),
      resolveCoachEntitlement(ctx, learningProfile.userId),
    ]);
    if (existing) {
      const live = await liveLearningPlanActivities(ctx, existing._id);
      const now = Date.now();
      for (const activity of live) {
        if (
          activity.status === "blocked"
          && learningActivityAvailability(activity) === "coach_window"
        ) {
          await ctx.db.patch(activity._id, { status: "pending", updatedAt: now });
        }
      }
      const coachQuota = entitlement.settings.appointmentMissionCounts[state.trainingRhythm];
      const existingCoachCount = live.filter((activity) => learningActivityAvailability(activity) === "coach_window").length;
      const missingCoachCount = Math.max(0, coachQuota - existingCoachCount);
      const plannedCount = live.filter((activity) => activity.activityId !== EVERYDAY_1000_ACTIVITY_ID && activity.activityId !== CATCH_UP_ACTIVITY_ID).length;
      const planned = !existing.publishedAt
        && existing.policyVersion === LEARNING_PLAN_POLICY_VERSION
        && missingCoachCount > 0
        ? planDailyActivities(state, {
            existingActivityIds: live.map((activity) => activity.activityId),
            coachWindow: true,
            coachActivityCount: missingCoachCount,
          })
        : { activities: [] };
      const additions = planned.activities
        .filter((activity) => activity.availability === "coach_window")
        .slice(0, Math.min(missingCoachCount, LEARNING_PLAN_MAX_PLANNED_ACTIVITIES - plannedCount));
      await ctx.db.patch(existing._id, { appointmentOccurrenceId: appointment._id, scheduleRevision: appointment.scheduleRevision, updatedAt: now });
      const updated = await ctx.db.get(existing._id);
      if (updated) await linkPlanAppointment(ctx, updated, appointment._id);
      if (updated && additions.length) await insertActivities(ctx, {
        plan: updated,
        activities: additions,
        cycle: existing.cycle,
        startOrdinal: live.reduce((next, activity) => Math.max(next, activity.ordinal + 1), 0),
      });
      if (updated) await ensureDayCommitments(ctx, updated);
      return existing._id;
    }
    const now = Date.now();
    const planned = planDailyActivities(state, {
      coachWindow: true,
      coachActivityCount: entitlement.settings.appointmentMissionCounts[state.trainingRhythm],
    });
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
      recovery: planned.recovery,
      requiredFamilies: planned.requiredFamilies,
      explorationActivityId: planned.explorationActivityId,
      appointmentOccurrenceId: appointment._id,
      scheduleRevision: appointment.scheduleRevision,
      createdAt: now,
      updatedAt: now,
    });
    const plan = await ctx.db.get(planId);
    if (plan) {
      await linkPlanAppointment(ctx, plan, appointment._id);
      await insertActivities(ctx, { plan, activities: planned.activities, cycle: 0, startOrdinal: 0 });
      await ensureDayCommitments(ctx, plan);
    }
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
      throw new ConvexError("This learning activity is no longer available");
    }
    const availability = learningActivityAvailability(activity);
    const onDemand = !FEATURES.CALENDAR_GATED_ACCESS_ENABLED && availability === "coach_window";
    if (activity.status === "blocked" && !onDemand) throw new ConvexError("This learning activity needs to be swapped");
    if (activity.launch.kind === "speaking" && env.SPEAKING_ENABLED !== "true") {
      throw new ConvexError("Speaking is not available");
    }
    const now = Date.now();
    if (onDemand) {
      const denial = await onDemandActivityDenial(ctx, learningProfile._id, activity.launch.kind, now);
      if (denial) throw new ConvexError(denial);
    } else if (availability === "coach_window") {
      const entitlement = await resolveCoachEntitlement(ctx, userId);
      if (activity.launch.kind === "speaking" || !entitlement.unrestricted) {
        if (!await activeCoachAppointment(ctx, learningProfile._id, now)) {
          throw new ConvexError({ code: "COACH_CAPABILITY_UNAVAILABLE" });
        }
      }
    }
    const starting = activity.status === "pending" || activity.status === "blocked";
    if (starting || !activity.preferenceOpenedAt) {
      await ctx.db.patch(args.activityId, {
        ...(starting ? { status: "in_progress" as const, startedAt: now } : {}),
        preferenceOpenedAt: activity.preferenceOpenedAt ?? now,
        updatedAt: now,
      });
    }
    if (!activity.preferenceOpenedAt) {
      await recordPreferenceSignal(ctx, {
        learningProfileId: activity.learningProfileId,
        family: activity.family,
        launchKind: evidenceLaunchKind(activity.launch),
        signal: "opened",
        now,
      });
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

const swapActivity = mutation({
  args: { learningProfileId: v.id("learningProfiles"), activityId: v.id("masteryMissions") },
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const activity = await ctx.db.get(args.activityId);
    if (!activity || activity.learningProfileId !== learningProfile._id) throw new ConvexError("Activity not found");
    if (activity.status !== "pending" && activity.status !== "in_progress" && activity.status !== "blocked") throw new ConvexError("Only an unfinished Activity can be swapped");
    if (activity.activityId === CATCH_UP_ACTIVITY_ID) throw new ConvexError("Pause the Catch-up Journey to remove this activity");
    if (activity.activityId === EVERYDAY_1000_ACTIVITY_ID) throw new ConvexError("The Everyday 1000 Activity follows the active Journey");
    if (activity.slotKind === "fixed_commitment") throw new ConvexError("This activity is part of your lock-in");
    const plan = await ctx.db.get(activity.planId);
    if (!plan) throw new ConvexError("Learning Plan not found");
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
    const hasCoachWindow = !FEATURES.CALENDAR_GATED_ACCESS_ENABLED
      || (Boolean(plan.appointmentOccurrenceId) && !freeSwap);
    const candidates = planDailyActivities(state, {
      cycle: 1,
      existingActivityIds: activities.map((item) => item.activityId),
      coachWindow: hasCoachWindow,
      coachActivityCount: hasCoachWindow ? entitlement.settings.appointmentMissionCounts[state.trainingRhythm] : 0,
      replacementFamily: activity.family,
    }).activities;
    const replacement = candidates[0];
    if (!replacement) {
      throw new ConvexError(`No suitable ${activity.family} replacement is available`);
    }
    const now = Date.now();
    await ctx.db.patch(activity._id, { status: "replaced", replacedAt: now, updatedAt: now });
    await recordPreferenceSignal(ctx, {
      learningProfileId: activity.learningProfileId,
      family: activity.family,
      launchKind: evidenceLaunchKind(activity.launch),
      signal: "swapped_away",
      now,
    });
    await insertActivities(ctx, {
      plan,
      activities: [{
        ...replacement,
        slotKey: activity.slotKey,
        slotKind: activity.slotKind === "supplemental" ? "supplemental" : "capability",
      }],
      cycle: activity.cycle,
      startOrdinal: activity.ordinal,
    });
    await ctx.db.patch(plan._id, { swapUsed: freeSwap ? plan.swapUsed : true, updatedAt: now });
    await emitSuccess(ctx, "mastery_mission_swap", String(userId), {
      "mastery.plan_id": String(plan._id),
      "mastery.previous_activity_id": activity.activityId,
      "mastery.replacement_activity_id": replacement.activityId,
      "mastery.free_swap": freeSwap,
      "mastery.mutation_reason": "learner_swap",
    });
    return null;
  },
});

const addMore = mutation({
  args: { learningProfileId: v.id("learningProfiles"), planId: v.id("masteryPlans") },
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const plan = await ctx.db.get(args.planId);
    if (!plan || plan.learningProfileId !== learningProfile._id) throw new ConvexError("Learning Plan not found");
    if (!plan.baseCompletedAt) throw new ConvexError("Complete the base learning activities first");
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
    const hasCoachWindow = !FEATURES.CALENDAR_GATED_ACCESS_ENABLED || Boolean(plan.appointmentOccurrenceId);
    const plannedCount = live.filter((activity) => activity.activityId !== EVERYDAY_1000_ACTIVITY_ID && activity.activityId !== CATCH_UP_ACTIVITY_ID).length;
    const extra = planDailyActivities(state, {
      cycle: 1,
      existingActivityIds: live.map((activity) => activity.activityId),
      coachWindow: hasCoachWindow,
      coachActivityCount: hasCoachWindow ? entitlement.settings.appointmentMissionCounts[state.trainingRhythm] : 0,
    }).activities.slice(0, LEARNING_PLAN_MAX_PLANNED_ACTIVITIES - plannedCount);
    if (!extra.length) throw new ConvexError("No additional learning activities are available today");
    await insertActivities(ctx, {
      plan,
      activities: extra,
      cycle: 1,
      startOrdinal: live.reduce((next, activity) => Math.max(next, activity.ordinal + 1), 0),
    });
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
      "mastery.mutation_reason": "learner_add_more",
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
  swapActivity,
  addMore,
};
