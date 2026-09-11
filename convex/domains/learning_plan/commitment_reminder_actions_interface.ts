import { v } from "convex/values";
import { internal } from "../../_generated/api";
import { internalAction } from "../../_generated/server";
import {
  createConvexWideEvent,
  scheduleWideEvent,
} from "../../platform/observability/wide_events";
import {
  dispatchReminderCandidates,
  type ReminderDispatchSummary,
} from "./commitment_reminder_dispatch";

const dispatchDue = internalAction({
  args: {
    cursor: v.optional(v.string()),
    presentationNow: v.optional(v.number()),
  },
  returns: v.number(),
  handler: async (ctx, args) => {
    const presentationNow = args.presentationNow ?? Date.now();
    const event = createConvexWideEvent("learning_plan_reminder_dispatch").set(
      "plan.reminder_page_cursor",
      args.cursor ?? "",
    );
    let pageDone = true;
    let continued = false;
    let failedPhase = "due";
    let summary: ReminderDispatchSummary = {
      attempted: 0,
      enqueued: 0,
      skipped: 0,
      alreadyEnqueued: 0,
      failed: 0,
    };
    let dispatchError: unknown;
    try {
      const page = await ctx.runQuery(
        internal.domains.learning_plan.commitment_reminders_interface.due,
        { cursor: args.cursor, presentationNow },
      );
      pageDone = page.isDone;
      failedPhase = "send";
      summary = await dispatchReminderCandidates(
        page.items,
        async (item) =>
          await ctx.runMutation(
            internal.domains.learning_plan.commitment_reminders_interface.send,
            { ...item, presentationNow },
          ),
      );
      if (!page.isDone) {
        continued = true;
        await ctx.scheduler.runAfter(
          0,
          internal.domains.learning_plan.commitment_reminder_actions_interface
            .dispatchDue,
          { cursor: page.continueCursor, presentationNow },
        );
      }
    } catch (error) {
      dispatchError = error;
      summary.failed += 1;
      if (!summary.firstFailedProfileId) {
        summary.firstFailedPhase = failedPhase;
        summary.firstError =
          error instanceof Error ? error.message : "Unknown reminder dispatch error";
      }
    }

    event
      .set("plan.reminder_attempted", summary.attempted)
      .set("plan.reminder_enqueued", summary.enqueued)
      .set("plan.reminder_skipped", summary.skipped)
      .set("plan.reminder_already_enqueued", summary.alreadyEnqueued)
      .set("plan.reminder_failed", summary.failed)
      .set("plan.reminder_page_done", pageDone)
      .set("plan.reminder_continued", continued);
    if (summary.firstFailedProfileId) {
      event.set("learning_profile.id", summary.firstFailedProfileId);
    }
    if (summary.firstFailedPhase ?? (dispatchError ? failedPhase : undefined)) {
      event.set(
        "plan.reminder_failed_phase",
        summary.firstFailedPhase ?? failedPhase,
      );
    }
    if (summary.failed > 0 || dispatchError) {
      await scheduleWideEvent(
        ctx,
        event.failure(
          summary.firstError ??
            (dispatchError instanceof Error
              ? dispatchError
              : "Reminder dispatch failed"),
          "learning-plan-reminder-dispatch-failed",
        ),
      );
    } else {
      await scheduleWideEvent(ctx, event.success());
    }
    if (dispatchError) throw dispatchError;
    return summary.enqueued;
  },
});

export { dispatchDue };
