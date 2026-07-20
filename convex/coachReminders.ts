import { Resend } from "@convex-dev/resend";
import { v } from "convex/values";
import { components, internal } from "./_generated/api";
import { env, internalAction, internalMutation, internalQuery } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { COACH_POLICY_HARD_LIMITS } from "../src/domains/coach-access/policy";
import { coachAppointmentReminderEmail } from "./emailTemplates/coachAppointmentReminder";
import { resolveCoachEntitlement } from "./domains/coach_access/policy";
import { emitSuccess } from "./lib/observability";

const REMINDER_WINDOW_MS = 5 * 60_000;
const ONE_WEEK_MS = 7 * 24 * 60 * 60_000;

const reminderCandidateValidator = v.object({
  appointmentId: v.id("coachAppointmentOccurrences"),
  userId: v.id("users"),
  startAt: v.number(),
  offsetMinutes: v.number(),
});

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

const resend = new Resend(components.resend, {
  apiKey: env.RESEND_API_KEY,
  testMode: false,
});

export const due = internalQuery({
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

export const enqueueEmail = internalMutation({
  args: {
    appointmentId: v.id("coachAppointmentOccurrences"),
    offsetMinutes: v.number(),
    presentationNow: v.number(),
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
    const email = coachAppointmentReminderEmail({
      displayName: user.displayName,
      language: profile.language,
      startAt: appointment.startAt,
      timeZone: appointment.timeZone,
      offsetMinutes,
      durationMinutes: entitlement.settings.slotMinutes,
    });
    const emailId = await resend.sendEmail(ctx, {
      from: env.COACH_REMINDER_FROM_EMAIL,
      to: user.email,
      subject: email.subject,
      template: email.template,
      headers: [{ name: "X-Entity-Ref-ID", value: String(appointment._id) }],
    });
    await ctx.db.insert("coachEmailReminderDeliveries", {
      occurrenceId: appointment._id,
      userId: profile.userId,
      offsetMinutes,
      recipient: user.email,
      resendEmailId: emailId,
      createdAt: Date.now(),
    });
    await emitSuccess(ctx, "coach_reminder_email_enqueue", String(profile.userId), {
      "coach_reminder.occurrence_id": String(appointment._id),
      "coach_reminder.offset_minutes": offsetMinutes,
      "coach_reminder.start_at": appointment.startAt,
    });
    return emailId;
  },
});

export const dispatchEmailDue = internalAction({
  args: { cursor: v.optional(v.string()), presentationNow: v.optional(v.number()) },
  returns: v.number(),
  handler: async (ctx, args) => {
    const presentationNow = args.presentationNow ?? Date.now();
    const page: ReminderPage = await ctx.runQuery(internal.coachReminders.due, {
      cursor: args.cursor,
      presentationNow,
    });
    let enqueued = 0;
    for (const item of page.items) {
      const emailId: string | null = await ctx.runMutation(internal.coachReminders.enqueueEmail, {
        appointmentId: item.appointmentId,
        offsetMinutes: item.offsetMinutes,
        presentationNow,
      });
      if (emailId) enqueued += 1;
    }
    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.coachReminders.dispatchEmailDue, {
        cursor: page.continueCursor,
        presentationNow,
      });
    }
    return enqueued;
  },
});

export const cleanupDeliveredEmails = internalMutation({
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
