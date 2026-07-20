"use node";

import { v } from "convex/values";
import webpush from "web-push";
import { env, internalAction } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { createConvexWideEvent, scheduleWideEvent } from "./lib/observability";

type PushTarget = {
  endpoint: string;
  p256dh: string;
  auth: string;
};

function configureWebPush() {
  const publicKey = env.WEB_PUSH_VAPID_PUBLIC_KEY;
  const privateKey = env.WEB_PUSH_VAPID_PRIVATE_KEY;
  const subject = env.WEB_PUSH_VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject) return false;
  webpush.setVapidDetails(subject, publicKey, privateKey);
  return true;
}

function notificationPayload(offsetMinutes: number) {
  return JSON.stringify({
    title: offsetMinutes === 0 ? "L2 is available now" : "Your L2 appointment starts soon",
    body: offsetMinutes === 0 ? "Your full coach window is open." : `Your full coach window opens in ${offsetMinutes} minutes.`,
    url: "/",
  });
}

async function sendNotification(target: PushTarget, offsetMinutes: number) {
  await webpush.sendNotification(
    { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } },
    notificationPayload(offsetMinutes),
  );
}

function pushFailure(error: unknown) {
  const statusCode = typeof error === "object" && error && "statusCode" in error
    ? Number(error.statusCode)
    : undefined;
  return {
    errorCode: statusCode ? String(statusCode) : "push_failed",
    expired: statusCode === 404 || statusCode === 410,
    retryable: statusCode === undefined || statusCode === 408 || statusCode === 425 || statusCode === 429 || statusCode >= 500,
  };
}

export const dispatchDue = internalAction({
  args: { cursor: v.optional(v.string()), presentationNow: v.optional(v.number()) },
  returns: v.number(),
  handler: async (ctx, args) => {
    if (!configureWebPush()) return 0;
    const presentationNow = args.presentationNow ?? Date.now();
    const due = await ctx.runQuery(internal.coachReminders.due, { cursor: args.cursor, presentationNow });
    const subscriptionsByUser = new Map<string, Doc<"pushSubscriptions">[]>();
    let sent = 0;
    for (const item of due.items) {
      const userKey = String(item.userId);
      let subscriptions = subscriptionsByUser.get(userKey);
      if (!subscriptions) {
        subscriptions = await ctx.runQuery(internal.pushSubscriptions.subscriptionsForUser, { userId: item.userId });
        subscriptionsByUser.set(userKey, subscriptions);
      }
      for (const subscription of subscriptions) {
        const deliveryId = await ctx.runMutation(internal.pushSubscriptions.claimDelivery, { appointmentId: item.appointmentId, subscriptionId: subscription._id, offsetMinutes: item.offsetMinutes });
        if (!deliveryId) continue;
        try {
          await sendNotification(subscription, item.offsetMinutes);
          await ctx.runMutation(internal.pushSubscriptions.finishDelivery, { id: deliveryId, delivered: true });
          await scheduleWideEvent(ctx, createConvexWideEvent("coach_reminder_push_delivery")
            .setUser(String(item.userId))
            .set("coach_reminder.occurrence_id", String(item.appointmentId))
            .set("coach_reminder.offset_minutes", item.offsetMinutes)
            .set("coach_reminder.delivery_id", String(deliveryId))
            .success());
          sent += 1;
        } catch (error) {
          const failure = pushFailure(error);
          await ctx.runMutation(internal.pushSubscriptions.finishDelivery, {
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
    if (!due.isDone) await ctx.scheduler.runAfter(0, internal.pushNotifications.dispatchDue, { cursor: due.continueCursor, presentationNow });
    return sent;
  },
});

export const retryDelivery = internalAction({
  args: { deliveryId: v.id("coachReminderDeliveries") },
  returns: v.null(),
  handler: async (ctx, args) => {
    if (!configureWebPush()) return null;
    const retry = await ctx.runMutation(internal.pushSubscriptions.claimRetry, args);
    if (!retry) return null;
    try {
      await sendNotification(retry, retry.offsetMinutes);
      await ctx.runMutation(internal.pushSubscriptions.finishDelivery, {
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
      const failure = pushFailure(error);
      await ctx.runMutation(internal.pushSubscriptions.finishDelivery, {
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
