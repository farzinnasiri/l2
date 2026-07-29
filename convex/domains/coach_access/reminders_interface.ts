import { v } from "convex/values";
import { components } from "../../_generated/api";
import { internalMutation, internalQuery } from "../../_generated/server";
import type { Id } from "../../_generated/dataModel";
import { COACH_POLICY_HARD_LIMITS } from "../../../src/domains/coach-access/policy";
import { FEATURES } from "../../../src/constants/features";
import { resolveCoachEntitlement } from "./policy";
import { emitSuccess } from "../../platform/observability/wide_events";
import { sendCoachAppointmentEmail } from "../../platform/notifications/email";
import { learnerStateSnapshot } from "../learner_state/interface";
import { COACH_EMAIL_POLICY, decideCoachEmail, type CoachEmailKind } from "./reminder_policy";

const REMINDER_WINDOW_MS = 5 * 60_000;
const ONE_WEEK_MS = 7 * 24 * 60 * 60_000;

const reminderCandidateValidator = v.object({
  appointmentId: v.id("coachAppointmentOccurrences"),
  userId: v.id("users"),
  startAt: v.number(),
  offsetMinutes: v.number(),
});

const emailKindValidator = v.union(
  v.literal("steady"),
  v.literal("in_motion"),
  v.literal("reduced_pressure"),
  v.literal("final_notice"),
  v.literal("returning"),
);

const emailCopyValidator = v.object({
  subject: v.string(),
  preheader: v.string(),
  opening: v.string(),
  message: v.string(),
  ctaLabel: v.string(),
});

const momentumLevelValidator = v.union(
  v.literal("above_baseline"),
  v.literal("near_baseline"),
  v.literal("below_baseline"),
);

const momentumDirectionValidator = v.union(
  v.literal("rising"),
  v.literal("steady"),
  v.literal("falling"),
);

type ReminderCandidate = {
  appointmentId: Id<"coachAppointmentOccurrences">;
  userId: Id<"users">;
  startAt: number;
  offsetMinutes: number;
};

type ReminderPage = {
  items: ReminderCandidate[];
  isDone: boolean;
  continueCursor: string;
};

const due = internalQuery({
  args: { cursor: v.optional(v.string()), presentationNow: v.number() },
  returns: v.object({
    items: v.array(reminderCandidateValidator),
    isDone: v.boolean(),
    continueCursor: v.string(),
  }),
  handler: async (ctx, args): Promise<ReminderPage> => {
    const page = await ctx.db.query("coachAppointmentOccurrences")
      .withIndex("by_status_and_startAt", (q) => q
        .eq("status", "scheduled")
        .gte("startAt", args.presentationNow - REMINDER_WINDOW_MS)
        .lte("startAt", args.presentationNow + COACH_POLICY_HARD_LIMITS.maxReminderOffsetMinutes * 60_000 + REMINDER_WINDOW_MS))
      .paginate({ numItems: 100, cursor: args.cursor ?? null });
    const schedules = new Map(await Promise.all(
      [...new Set(page.page.map((appointment) => appointment.scheduleId))].map(async (scheduleId) => (
        [String(scheduleId), await ctx.db.get(scheduleId)] as const
      )),
    ));
    const profiles = new Map(await Promise.all(
      [...new Set([...schedules.values()].flatMap((schedule) => schedule ? [schedule.learningProfileId] : []))]
        .map(async (profileId) => [String(profileId), await ctx.db.get(profileId)] as const),
    ));
    const items: ReminderCandidate[] = [];
    for (const appointment of page.page) {
      const schedule = schedules.get(String(appointment.scheduleId));
      if (!schedule?.notificationsEnabled) continue;
      const profile = profiles.get(String(schedule.learningProfileId));
      if (!profile) continue;
      const offsetMinutes = schedule.reminderOffsetMinutes;
      if (Math.abs(appointment.startAt - args.presentationNow - offsetMinutes * 60_000) <= REMINDER_WINDOW_MS) {
        items.push({ appointmentId: appointment._id, userId: profile.userId, startAt: appointment.startAt, offsetMinutes });
      }
    }
    return { items, isDone: page.isDone, continueCursor: page.continueCursor };
  },
});

const prepareEmail = internalQuery({
  args: {
    appointmentId: v.id("coachAppointmentOccurrences"),
    offsetMinutes: v.number(),
    presentationNow: v.number(),
  },
  handler: async (ctx, args) => {
    const appointment = await ctx.db.get(args.appointmentId);
    if (!appointment || appointment.status !== "scheduled") {
      return { send: false as const, reason: "appointment_unavailable" };
    }
    const schedule = await ctx.db.get(appointment.scheduleId);
    if (!schedule?.notificationsEnabled
      || schedule.reminderOffsetMinutes !== args.offsetMinutes
      || Math.abs(appointment.startAt - args.presentationNow - args.offsetMinutes * 60_000) > REMINDER_WINDOW_MS) {
      return { send: false as const, reason: "appointment_not_due" };
    }
    const profile = await ctx.db.get(schedule.learningProfileId);
    if (!profile) return { send: false as const, reason: "profile_unavailable" };
    const [user, entitlement, learnerState, latestDelivery, latestFinalNotice, latestReturning] = await Promise.all([
      ctx.db.get(profile.userId),
      resolveCoachEntitlement(ctx, profile.userId),
      learnerStateSnapshot(ctx, {
        learningProfileId: profile._id,
        presentationNow: args.presentationNow,
        timeZone: appointment.timeZone,
      }),
      ctx.db.query("coachEmailReminderDeliveries")
        .withIndex("by_learningProfileId_and_createdAt", (q) => q.eq("learningProfileId", profile._id))
        .order("desc")
        .first(),
      ctx.db.query("coachEmailReminderDeliveries")
        .withIndex("by_learningProfileId_and_kind_and_createdAt", (q) => q
          .eq("learningProfileId", profile._id)
          .eq("kind", "final_notice"))
        .order("desc")
        .first(),
      ctx.db.query("coachEmailReminderDeliveries")
        .withIndex("by_learningProfileId_and_kind_and_createdAt", (q) => q
          .eq("learningProfileId", profile._id)
          .eq("kind", "returning"))
        .order("desc")
        .first(),
    ]);
    if (!user?.email) return { send: false as const, reason: "recipient_unavailable" };
    const decision = decideCoachEmail({
      enabled: FEATURES.ADAPTIVE_COACH_EMAILS_ENABLED,
      learnerState,
      latestDelivery: latestDelivery
        ? { kind: latestDelivery.kind as CoachEmailKind | undefined, createdAt: latestDelivery.createdAt }
        : null,
      latestFinalNotice: latestFinalNotice
        ? { kind: latestFinalNotice.kind as CoachEmailKind, createdAt: latestFinalNotice.createdAt }
        : null,
      latestReturning: latestReturning
        ? { kind: latestReturning.kind as CoachEmailKind, createdAt: latestReturning.createdAt }
        : null,
    });
    if (!decision.send) return decision;
    return {
      ...decision,
      appointmentId: appointment._id,
      learningProfileId: profile._id,
      userId: profile.userId,
      recipient: user.email,
      displayName: user.displayName,
      coachStyle: profile.persona ?? 1,
      language: profile.language,
      startAt: appointment.startAt,
      timeZone: appointment.timeZone,
      offsetMinutes: args.offsetMinutes,
      durationMinutes: Math.round((appointment.endAt - appointment.startAt) / 60_000),
      accessPlanKey: entitlement.planKey,
      learnerState,
    };
  },
});

const enqueueEmail = internalMutation({
  args: {
    appointmentId: v.id("coachAppointmentOccurrences"),
    offsetMinutes: v.number(),
    presentationNow: v.number(),
    kind: emailKindValidator,
    copy: emailCopyValidator,
    copySource: v.union(v.literal("deterministic"), v.literal("ai")),
    decisionReason: v.string(),
    momentumLevel: momentumLevelValidator,
    momentumDirection: momentumDirectionValidator,
    learnerStatePolicyVersion: v.number(),
    aiFallback: v.boolean(),
    expectedLastRelationshipActivityAt: v.union(v.number(), v.null()),
  },
  returns: v.union(v.string(), v.null()),
  handler: async (ctx, args) => {
    const appointment = await ctx.db.get(args.appointmentId);
    if (!appointment || appointment.status !== "scheduled") return null;
    const schedule = await ctx.db.get(appointment.scheduleId);
    if (!schedule?.notificationsEnabled) return null;
    const profile = await ctx.db.get(schedule.learningProfileId);
    if (!profile) return null;
    const [user, entitlement] = await Promise.all([
      ctx.db.get(profile.userId),
      resolveCoachEntitlement(ctx, profile.userId),
    ]);
    const offsetMinutes = schedule.reminderOffsetMinutes;
    if (offsetMinutes !== args.offsetMinutes
      || Math.abs(appointment.startAt - args.presentationNow - offsetMinutes * 60_000) > REMINDER_WINDOW_MS
      || !user?.email) return null;
    const existing = await ctx.db.query("coachEmailReminderDeliveries")
      .withIndex("by_occurrenceId_and_offsetMinutes", (q) => q
        .eq("occurrenceId", appointment._id)
        .eq("offsetMinutes", offsetMinutes))
      .unique();
    if (existing) return existing.resendEmailId;
    const [latestFinalNotice, latestReturning] = await Promise.all([
      ctx.db.query("coachEmailReminderDeliveries")
        .withIndex("by_learningProfileId_and_kind_and_createdAt", (q) => q
          .eq("learningProfileId", profile._id)
          .eq("kind", "final_notice"))
        .order("desc")
        .first(),
      ctx.db.query("coachEmailReminderDeliveries")
        .withIndex("by_learningProfileId_and_kind_and_createdAt", (q) => q
          .eq("learningProfileId", profile._id)
          .eq("kind", "returning"))
        .order("desc")
        .first(),
    ]);
    if (latestFinalNotice) {
      const lastActivityAt = args.expectedLastRelationshipActivityAt ?? 0;
      const recoveredAfterFinal = Boolean(
        latestReturning && latestReturning.createdAt > latestFinalNotice.createdAt,
      );
      if ((args.kind === "final_notice" && !recoveredAfterFinal)
        || (args.kind === "returning" && lastActivityAt <= latestFinalNotice.createdAt)
        || (args.kind !== "returning" && args.kind !== "final_notice"
          && lastActivityAt <= latestFinalNotice.createdAt)) {
        return null;
      }
    }
    const emailId = await sendCoachAppointmentEmail(ctx, {
      appointmentId: appointment._id,
      recipient: user.email,
      kind: args.kind,
      copy: args.copy,
      language: profile.language,
      startAt: appointment.startAt,
      timeZone: appointment.timeZone,
      offsetMinutes,
      durationMinutes: entitlement.settings.slotMinutes,
    });
    await ctx.db.insert("coachEmailReminderDeliveries", {
      occurrenceId: appointment._id,
      userId: profile.userId,
      learningProfileId: profile._id,
      offsetMinutes,
      recipient: user.email,
      resendEmailId: emailId,
      kind: args.kind,
      createdAt: Date.now(),
    });
    await emitSuccess(ctx, "coach_reminder_email_enqueue", String(profile.userId), {
      "coach_reminder.occurrence_id": String(appointment._id),
      "coach_reminder.offset_minutes": offsetMinutes,
      "coach_reminder.start_at": appointment.startAt,
      "coach_reminder.kind": args.kind,
      "coach_reminder.decision_reason": args.decisionReason,
      "coach_reminder.momentum_level": args.momentumLevel,
      "coach_reminder.momentum_direction": args.momentumDirection,
      "coach_reminder.learner_state_policy_version": args.learnerStatePolicyVersion,
      "coach_reminder.email_policy_version": COACH_EMAIL_POLICY.version,
      "coach_reminder.copy_source": args.copySource,
      "coach_reminder.ai_fallback": args.aiFallback,
    });
    return emailId;
  },
});

const cleanupDeliveredEmails = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    await Promise.all([
      ctx.scheduler.runAfter(0, components.resend.lib.cleanupOldEmails, { olderThan: ONE_WEEK_MS }),
      ctx.scheduler.runAfter(0, components.resend.lib.cleanupAbandonedEmails, { olderThan: 4 * ONE_WEEK_MS }),
    ]);
    return null;
  },
});

export {
  due,
  prepareEmail,
  enqueueEmail,
  cleanupDeliveredEmails,
};
