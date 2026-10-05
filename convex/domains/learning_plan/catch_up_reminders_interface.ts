import { v } from "convex/values";
import { internal } from "../../_generated/api";
import {
  internalAction,
  internalMutation,
  internalQuery,
} from "../../_generated/server";
import type { Doc } from "../../_generated/dataModel";
import type { QueryCtx, MutationCtx } from "../../_generated/server";
import { FEATURES } from "../../../src/constants/features";
import {
  isoWeekday,
  localDateAt,
  localMinuteAt,
} from "../../platform/time/local_calendar";
import { sendCatchUpEmail } from "../../platform/notifications/email";
import {
  emitSuccess,
  createConvexWideEvent,
  scheduleWideEvent,
} from "../../platform/observability/wide_events";
import { catchUpsForDate } from "./catch_up";
import { dispatchReminderCandidates, type ReminderDispatchSummary } from "./commitment_reminder_dispatch";

export async function catchUpReminderEligible(
  ctx: QueryCtx | MutationCtx,
  journey: Doc<"catchUpJourneys">,
  now: number,
) {
  if (
    !FEATURES.CATCH_UP_JOURNEY_ENABLED ||
    journey.status !== "active" ||
    !journey.remindersEnabled
  )
    return false;
  const today = localDateAt(now, journey.timeZone);
  const minute = localMinuteAt(now, journey.timeZone);
  if (
    today > journey.endsOn ||
    journey.lastCompletedOn === today ||
    journey.lastReminderOn === today ||
    !journey.reminderWeekdays.includes(isoWeekday(today)) ||
    minute < journey.reminderMinute ||
    minute >= 23 * 60 + 30
  )
    return false;
  // Avoid sending another reminder close to an existing appointment or commitment email.
  const [appointmentEmails, commitmentEmails] = await Promise.all([
    ctx.db
      .query("coachEmailReminderDeliveries")
      .withIndex("by_learningProfileId_and_createdAt", (q) =>
        q.eq("learningProfileId", journey.learningProfileId),
      )
      .order("desc")
      .take(1),
    ctx.db
      .query("learningPlanReminderDeliveries")
      .withIndex("by_learningProfileId_and_createdAt", (q) =>
        q.eq("learningProfileId", journey.learningProfileId),
      )
      .order("desc")
      .take(1),
  ]);
  if (
    [...appointmentEmails, ...commitmentEmails].some(
      (email) => now - email.createdAt < 2 * 3_600_000,
    )
  )
    return false;
  const sessions = await catchUpsForDate(ctx, journey._id, today);
  if (
    sessions.some(
      (session) =>
        session.status === "completed" || now - session.updatedAt < 30 * 60_000,
    )
  )
    return false;
  return true;
}

export const due = internalQuery({
  args: { cursor: v.optional(v.string()), now: v.number() },
  handler: async (ctx, args) => {
    const page = await ctx.db
      .query("catchUpJourneys")
      .withIndex("by_status_and_remindersEnabled", (q) =>
        q.eq("status", "active").eq("remindersEnabled", true),
      )
      .paginate({ numItems: 25, cursor: args.cursor ?? null });
    const items = [];
    for (const journey of page.page)
      if (await catchUpReminderEligible(ctx, journey, args.now))
        items.push({
          learningProfileId: journey.learningProfileId,
          journeyId: journey._id,
        });
    return { items, scanned: page.page.length, isDone: page.isDone, continueCursor: page.continueCursor };
  },
});

export const send = internalMutation({
  args: {
    journeyId: v.id("catchUpJourneys"),
    learningProfileId: v.id("learningProfiles"),
  },
  returns: v.union(
    v.literal("enqueued"),
    v.literal("already_enqueued"),
    v.literal("skipped"),
  ),
  handler: async (ctx, args) => {
    const journey = await ctx.db.get(args.journeyId);
    if (!journey || journey.learningProfileId !== args.learningProfileId)
      return "skipped";
    const now = Date.now();
    const today = localDateAt(now, journey.timeZone);
    const existing = await ctx.db
      .query("catchUpReminderDeliveries")
      .withIndex("by_journeyId_and_localDate", (q) =>
        q.eq("journeyId", journey._id).eq("localDate", today),
      )
      .unique();
    if (existing) return "already_enqueued";
    if (!(await catchUpReminderEligible(ctx, journey, now)))
      return "skipped";
    const profile = await ctx.db.get(journey.learningProfileId);
    const user = profile ? await ctx.db.get(profile.userId) : null;
    if (!profile || !user?.email) return "skipped";
    const sessions = await catchUpsForDate(ctx, journey._id, today);
    const kind =
      journey.remindersWithoutReturn >= 3
        ? "pause"
        : sessions.some(
              (session) =>
                session.status === "active" || session.status === "paused",
            )
          ? "resume"
          : "invitation";
    const resendEmailId = await sendCatchUpEmail(ctx, {
      learningProfileId: String(profile._id),
      recipient: user.email,
      localDate: today,
      language: profile.language,
      completedDays: journey.completedDays,
      targetDays: journey.targetDays,
      kind,
    });
    await ctx.db.insert("catchUpReminderDeliveries", {
      journeyId: journey._id,
      learningProfileId: profile._id,
      localDate: today,
      kind,
      resendEmailId,
      createdAt: now,
    });
    await ctx.db.patch(journey._id, {
      lastReminderOn: today,
      remindersWithoutReturn: journey.remindersWithoutReturn + 1,
      ...(kind === "pause" ? { remindersEnabled: false } : {}),
      updatedAt: now,
    });
    await emitSuccess(ctx, "catch_up_reminder_enqueued", String(user._id), {
      "learning_profile.id": String(profile._id),
      "catch_up.journey_id": String(journey._id),
      "catch_up.reminder_kind": kind,
      "catch_up.local_date": today,
      "reminder.email_id": resendEmailId,
    });
    return "enqueued";
  },
});

export const dispatch = internalAction({
  args: { cursor: v.optional(v.string()), now: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const now = args.now ?? Date.now();
    const event = createConvexWideEvent("catch_up_reminder_dispatch")
      .set("reminder.continuation_page", Boolean(args.cursor));
    let phase = "candidate_lookup";
    let summary: ReminderDispatchSummary = {
      attempted: 0, enqueued: 0, skipped: 0, alreadyEnqueued: 0, failed: 0,
    };
    try {
      const page = await ctx.runQuery(
        internal.domains.learning_plan.catch_up_reminders_interface.due,
        { cursor: args.cursor, now },
      );
      event.set("reminder.scanned", page.scanned).set("reminder.page_done", page.isDone);
      phase = "send";
      summary = await dispatchReminderCandidates(page.items, (item) =>
        ctx.runMutation(
          internal.domains.learning_plan.catch_up_reminders_interface.send,
          item,
        ),
      );
      phase = "schedule_next_page";
      if (!page.isDone) {
        await ctx.scheduler.runAfter(
          0,
          internal.domains.learning_plan.catch_up_reminders_interface.dispatch,
          { cursor: page.continueCursor, now },
        );
      }
      event.set("reminder.continued", !page.isDone);
      if (summary.failed)
        event.failure(summary.firstError ?? "Reminder enqueue failed", "catch-up-reminder-failed");
      else event.success();
    } catch (error) {
      event
        .set("reminder.dispatch_failed_phase", phase)
        .failure(error instanceof Error ? error : String(error), "catch-up-reminder-dispatch-failed");
      throw error;
    } finally {
      event
        .set("reminder.attempted", summary.attempted)
        .set("reminder.enqueued", summary.enqueued)
        .set("reminder.skipped", summary.skipped)
        .set("reminder.already_enqueued", summary.alreadyEnqueued)
        .set("reminder.failed", summary.failed);
      if (summary.firstFailedProfileId)
        event.set("reminder.first_failed_profile_id", summary.firstFailedProfileId);
      if (summary.firstFailedPhase)
        event.set("reminder.first_failed_phase", summary.firstFailedPhase);
      await scheduleWideEvent(ctx, event);
    }
    return null;
  },
});
