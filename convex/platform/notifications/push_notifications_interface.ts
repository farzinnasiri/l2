"use node";

import { FEATURES } from "../../../src/constants/features";
import { v } from "convex/values";
import { internalAction } from "../../_generated/server";
import { internal } from "../../_generated/api";
import type { Doc } from "../../_generated/dataModel";
import { createConvexWideEvent, scheduleWideEvent } from "../observability/wide_events";
import {
  classifyPushFailure,
  pushDeliveryAvailable,
  sendCoachAppointmentPush,
} from "./push";

const dispatchDue = internalAction({
  args: { cursor: v.optional(v.string()), presentationNow: v.optional(v.number()) },
  returns: v.number(),
  handler: async (ctx, args) => {
    if (!FEATURES.CALENDAR_GATED_ACCESS_ENABLED) return 0;
    if (!pushDeliveryAvailable()) return 0;
    const presentationNow = args.presentationNow ?? Date.now();
    const due = await ctx.runQuery(internal.domains.coach_access.reminders_interface.due, { cursor: args.cursor, presentationNow });
    const subscriptionsByUser = new Map<string, Doc<"pushSubscriptions">[]>();
    let sent = 0;
    for (const item of due.items) {
      const userKey = String(item.userId);
      let subscriptions = subscriptionsByUser.get(userKey);
      if (!subscriptions) {
        subscriptions = await ctx.runQuery(internal.platform.notifications.push_subscriptions_interface.subscriptionsForUser, { userId: item.userId });
        subscriptionsByUser.set(userKey, subscriptions);
      }
      for (const subscription of subscriptions) {
        const deliveryId = await ctx.runMutation(internal.platform.notifications.push_subscriptions_interface.claimDelivery, { appointmentId: item.appointmentId, subscriptionId: subscription._id, offsetMinutes: item.offsetMinutes });
        if (!deliveryId) continue;
        try {
          await sendCoachAppointmentPush(subscription, item.offsetMinutes);
          await ctx.runMutation(internal.platform.notifications.push_subscriptions_interface.finishDelivery, { id: deliveryId, delivered: true });
          await scheduleWideEvent(ctx, createConvexWideEvent("coach_reminder_push_delivery")
            .setUser(String(item.userId))
            .set("coach_reminder.occurrence_id", String(item.appointmentId))
            .set("coach_reminder.offset_minutes", item.offsetMinutes)
            .set("coach_reminder.delivery_id", String(deliveryId))
            .success());
          sent += 1;
        } catch (error) {
          const failure = classifyPushFailure(error);
          await ctx.runMutation(internal.platform.notifications.push_subscriptions_interface.finishDelivery, {
            id: deliveryId,
            delivered: false,
            errorCode: failure.errorCode,
            disableSubscriptionId: failure.expired ? subscription._id : undefined,
            retryable: failure.retryable,
          });
          await scheduleWideEvent(ctx, createConvexWideEvent("coach_reminder_push_delivery")
            .setUser(String(item.userId))
            .set("coach_reminder.occurrence_id", String(item.appointmentId))
            .set("coach_reminder.offset_minutes", item.offsetMinutes)
            .set("coach_reminder.delivery_id", String(deliveryId))
            .set("coach_reminder.retryable", failure.retryable)
            .failure(failure.errorCode, "coach-push-delivery-failed"));
        }
      }
    }
    if (!due.isDone) await ctx.scheduler.runAfter(0, internal.platform.notifications.push_notifications_interface.dispatchDue, { cursor: due.continueCursor, presentationNow });
    return sent;
  },
});

const retryDelivery = internalAction({
  args: { deliveryId: v.id("coachReminderDeliveries") },
  returns: v.null(),
  handler: async (ctx, args) => {
    if (!FEATURES.CALENDAR_GATED_ACCESS_ENABLED) return null;
    if (!pushDeliveryAvailable()) return null;
    const retry = await ctx.runMutation(internal.platform.notifications.push_subscriptions_interface.claimRetry, args);
    if (!retry) return null;
    try {
      await sendCoachAppointmentPush(retry, retry.offsetMinutes);
      await ctx.runMutation(internal.platform.notifications.push_subscriptions_interface.finishDelivery, {
        id: retry.deliveryId,
        delivered: true,
      });
      await scheduleWideEvent(ctx, createConvexWideEvent("coach_reminder_push_delivery")
        .setUser(String(retry.userId))
        .set("coach_reminder.delivery_id", String(retry.deliveryId))
        .set("coach_reminder.offset_minutes", retry.offsetMinutes)
        .set("coach_reminder.retry", true)
        .success());
    } catch (error) {
      const failure = classifyPushFailure(error);
      await ctx.runMutation(internal.platform.notifications.push_subscriptions_interface.finishDelivery, {
        id: retry.deliveryId,
        delivered: false,
        errorCode: failure.errorCode,
        disableSubscriptionId: failure.expired ? retry.subscriptionId : undefined,
        retryable: failure.retryable,
      });
      await scheduleWideEvent(ctx, createConvexWideEvent("coach_reminder_push_delivery")
        .setUser(String(retry.userId))
        .set("coach_reminder.delivery_id", String(retry.deliveryId))
        .set("coach_reminder.offset_minutes", retry.offsetMinutes)
        .set("coach_reminder.retry", true)
        .set("coach_reminder.retryable", failure.retryable)
        .failure(failure.errorCode, "coach-push-delivery-failed"));
    }
    return null;
  },
});

export {
  dispatchDue,
  retryDelivery,
};
