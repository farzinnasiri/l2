import { v } from "convex/values";
import { mutation, query } from "../../_generated/server";
import { requireCompletedLearningProfile } from "../learning_profile/interface";
import { deriveScheduleFit } from "../learner_state/snapshot";
import { emitSuccess } from "../../platform/observability/wide_events";
import { coachScheduleAllowance, resolveCoachEntitlement } from "./policy";
import {
  recommendScheduleAdjustment,
  SCHEDULE_REVIEW_POLICY,
} from "./schedule_review";
import { isoWeekday } from "../../platform/time/local_calendar";

const DAY_MS = 86_400_000;

function currentSlotKey(localDate: string, startMinute: number) {
  return `${isoWeekday(localDate)}:${startMinute}`;
}

const get = query({
  args: {
    learningProfileId: v.id("learningProfiles"),
    presentationNow: v.number(),
  },
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(
      ctx,
      args.learningProfileId,
    );
    const schedule = await ctx.db.query("coachSchedules")
      .withIndex("by_learningProfileId", (q) =>
        q.eq("learningProfileId", learningProfile._id),
      )
      .unique();
    if (!schedule || schedule.status !== "active") {
      return {
        status: "not_recommended" as const,
        reason: "no_active_schedule" as const,
        diagnostics: {
          policyVersion: SCHEDULE_REVIEW_POLICY.version,
          scheduleRevision: 0,
          consideredOutcomes: 0,
          reusedHistoricalOutcomes: 0,
          scheduleFitScore: -1,
          observedAppointments: 0,
          attendedAppointments: 0,
          missedAppointments: 0,
          consecutiveMisses: 0,
          observedDays: 0,
          missedDays: 0,
        },
      };
    }

    const windowStart = args.presentationNow - SCHEDULE_REVIEW_POLICY.observationDays * DAY_MS;
    const [entitlement, appointments, exceptions, savedReview] = await Promise.all([
      resolveCoachEntitlement(ctx, userId),
      Promise.all([
        ctx.db.query("coachAppointmentOccurrences")
          .withIndex("by_learningProfileId_and_status_and_startAt", (q) => q
            .eq("learningProfileId", learningProfile._id)
            .eq("status", "attended")
            .gte("startAt", windowStart)
            .lte("startAt", args.presentationNow))
          .order("desc")
          .take(SCHEDULE_REVIEW_POLICY.maximumOutcomes),
        ctx.db.query("coachAppointmentOccurrences")
          .withIndex("by_learningProfileId_and_status_and_startAt", (q) => q
            .eq("learningProfileId", learningProfile._id)
            .eq("status", "missed")
            .gte("startAt", windowStart)
            .lte("startAt", args.presentationNow))
          .order("desc")
          .take(SCHEDULE_REVIEW_POLICY.maximumOutcomes),
      ]).then(([attended, missed]) =>
        [...attended, ...missed]
          .sort((left, right) => right.startAt - left.startAt)
          .slice(0, SCHEDULE_REVIEW_POLICY.maximumOutcomes),
      ),
      ctx.db.query("coachScheduleExceptions")
        .withIndex("by_learningProfileId_and_createdAt", (q) => q
          .eq("learningProfileId", learningProfile._id)
          .gte("createdAt", windowStart))
        .order("desc")
        .take(30),
      ctx.db.query("coachScheduleReviews")
        .withIndex("by_learningProfileId", (q) =>
          q.eq("learningProfileId", learningProfile._id),
        )
        .unique(),
    ]);
    const allowance = coachScheduleAllowance(entitlement.settings, entitlement.unrestricted);
    const reviewableAppointments = savedReview?.decision === "applied"
      ? appointments.filter((appointment) => appointment.startAt > savedReview.updatedAt)
      : appointments;
    const currentKeys = new Set(
      schedule.weeklySlots.map((slot) => `${slot.weekday}:${slot.startMinute}`),
    );
    const consideredOutcomes = reviewableAppointments.filter((appointment) =>
      (appointment.status === "attended" || appointment.status === "missed")
      && currentKeys.has(currentSlotKey(
        appointment.sourceLocalDate,
        appointment.sourceStartMinute,
      )),
    );
    const scheduleFit = deriveScheduleFit(consideredOutcomes);
    const diagnostics = {
      policyVersion: SCHEDULE_REVIEW_POLICY.version,
      scheduleRevision: schedule.revision,
      consideredOutcomes: consideredOutcomes.length,
      reusedHistoricalOutcomes: consideredOutcomes.filter(
        (appointment) => appointment.scheduleRevision !== schedule.revision,
      ).length,
      scheduleFitScore: scheduleFit.score ?? -1,
      observedAppointments: scheduleFit.observedAppointments,
      attendedAppointments: scheduleFit.attendedAppointments,
      missedAppointments: scheduleFit.missedAppointments,
      consecutiveMisses: scheduleFit.consecutiveMisses,
      observedDays: scheduleFit.observedDays,
      missedDays: scheduleFit.missedDays,
    };
    if (
      savedReview?.scheduleId === schedule._id
      && (
        savedReview.decision === "deferred"
        || savedReview.decision === "temporary"
        || savedReview.decision === "kept"
      )
      && (savedReview.snoozedUntil ?? 0) > args.presentationNow
    ) {
      return {
        status: "not_recommended" as const,
        reason: "snoozed" as const,
        diagnostics,
      };
    }
    const recommendation = recommendScheduleAdjustment({
      schedule,
      appointments: reviewableAppointments,
      exceptions,
      scheduleFit,
      allowance,
    });
    if (!recommendation) {
      return {
        status: "not_recommended" as const,
        reason: "no_pattern" as const,
        diagnostics,
      };
    }

    return {
      status: "recommended" as const,
      recommendation,
      autoOpen: true,
      schedule: {
        id: schedule._id,
        revision: schedule.revision,
        timeZone: schedule.timeZone,
        weeklySlots: schedule.weeklySlots,
        notificationsEnabled: schedule.notificationsEnabled,
        reminderOffsetMinutes: schedule.reminderOffsetMinutes,
      },
      allowance,
      diagnostics,
    };
  },
});

const respond = mutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    scheduleId: v.id("coachSchedules"),
    recommendationKey: v.string(),
    decision: v.union(
      v.literal("deferred"),
      v.literal("temporary"),
      v.literal("kept"),
    ),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { userId, learningProfile } = await requireCompletedLearningProfile(
      ctx,
      args.learningProfileId,
    );
    const schedule = await ctx.db.get(args.scheduleId);
    if (
      !schedule
      || schedule.learningProfileId !== learningProfile._id
      || schedule.status !== "active"
    ) throw new Error("Coach Schedule not found");

    const now = Date.now();
    const snoozedUntil = args.decision === "deferred"
      ? now + DAY_MS
      : args.decision === "temporary"
        ? now + 7 * DAY_MS
        : now + 28 * DAY_MS;
    const existing = await ctx.db.query("coachScheduleReviews")
      .withIndex("by_learningProfileId", (q) =>
        q.eq("learningProfileId", learningProfile._id),
      )
      .unique();
    const value = {
      scheduleId: schedule._id,
      recommendationKey: args.recommendationKey,
      decision: args.decision,
      snoozedUntil,
      updatedAt: now,
    };
    if (existing) {
      await ctx.db.patch(existing._id, value);
    } else {
      await ctx.db.insert("coachScheduleReviews", {
        learningProfileId: learningProfile._id,
        ...value,
        createdAt: now,
      });
    }
    await emitSuccess(ctx, "coach_schedule_review", String(userId), {
      "coach_schedule.learning_profile_id": String(learningProfile._id),
      "coach_schedule.revision": schedule.revision,
      "coach_schedule_review.action": "decision_persisted",
      "coach_schedule_review.decision": args.decision,
      "coach_schedule_review.recommendation_key": args.recommendationKey,
      "coach_schedule_review.snoozed_until": snoozedUntil ?? 0,
      "coach_schedule_review.policy_version": SCHEDULE_REVIEW_POLICY.version,
    });
    return null;
  },
});

export {
  get,
  respond,
};
