import { v } from "convex/values";
import { internalMutation, internalQuery, mutation } from "../../_generated/server";
import { requireUserId } from "../../domains/identity/interface";
import { internal } from "../../_generated/api";

const MAX_DELIVERY_ATTEMPTS = 3;
const RETRY_DELAYS_MS = [60_000, 5 * 60_000] as const;

const save = mutation({
  args: {
    endpointHash: v.string(),
    endpoint: v.string(),
    p256dh: v.string(),
    auth: v.string(),
    expirationTime: v.optional(v.number()),
    userAgentCategory: v.optional(v.string()),
  },
  returns: v.id("pushSubscriptions"),
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const existing = await ctx.db.query("pushSubscriptions").withIndex("by_endpointHash", (q) => q.eq("endpointHash", args.endpointHash)).unique();
    const now = Date.now();
    if (existing) {
      if (existing.userId !== userId) throw new Error("Push subscription conflict");
      await ctx.db.patch(existing._id, { ...args, enabled: true, updatedAt: now });
      return existing._id;
    }
    return await ctx.db.insert("pushSubscriptions", { userId, ...args, enabled: true, createdAt: now, updatedAt: now });
  },
});

const disable = mutation({
  args: { endpointHash: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const item = await ctx.db.query("pushSubscriptions").withIndex("by_endpointHash", (q) => q.eq("endpointHash", args.endpointHash)).unique();
    if (item?.userId === userId) await ctx.db.patch(item._id, { enabled: false, updatedAt: Date.now() });
    return null;
  },
});

const subscriptionsForUser = internalQuery({
  args: { userId: v.id("users") },
  returns: v.array(v.object({
    _id: v.id("pushSubscriptions"),
    _creationTime: v.number(),
    userId: v.id("users"),
    endpointHash: v.string(),
    endpoint: v.string(),
    p256dh: v.string(),
    auth: v.string(),
    expirationTime: v.optional(v.number()),
    userAgentCategory: v.optional(v.string()),
    enabled: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })),
  handler: async (ctx, args) => await ctx.db.query("pushSubscriptions").withIndex("by_userId_and_enabled", (q) => q.eq("userId", args.userId).eq("enabled", true)).take(10),
});

const claimDelivery = internalMutation({
  args: { appointmentId: v.id("coachAppointmentOccurrences"), subscriptionId: v.id("pushSubscriptions"), offsetMinutes: v.number() },
  returns: v.union(v.id("coachReminderDeliveries"), v.null()),
  handler: async (ctx, args) => {
    const existing = await ctx.db.query("coachReminderDeliveries").withIndex("by_occurrenceId_and_subscriptionId_and_offsetMinutes", (q) => q.eq("occurrenceId", args.appointmentId).eq("subscriptionId", args.subscriptionId).eq("offsetMinutes", args.offsetMinutes)).unique();
    if (existing) return null;
    const now = Date.now();
    return await ctx.db.insert("coachReminderDeliveries", {
      occurrenceId: args.appointmentId,
      subscriptionId: args.subscriptionId,
      offsetMinutes: args.offsetMinutes,
      status: "pending",
      attemptCount: 0,
      createdAt: now,
      updatedAt: now,
    });
  },
});

const finishDelivery = internalMutation({
  args: {
    id: v.id("coachReminderDeliveries"),
    delivered: v.boolean(),
    errorCode: v.optional(v.string()),
    disableSubscriptionId: v.optional(v.id("pushSubscriptions")),
    retryable: v.optional(v.boolean()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const delivery = await ctx.db.get(args.id);
    if (!delivery || delivery.status !== "pending") return null;
    const now = Date.now();
    const attemptCount = delivery.attemptCount + 1;
    let nextAttemptAt: number | undefined;
    if (!args.delivered && args.retryable && !args.disableSubscriptionId && attemptCount < MAX_DELIVERY_ATTEMPTS) {
      const appointment = await ctx.db.get(delivery.occurrenceId);
      const delay = RETRY_DELAYS_MS[attemptCount - 1];
      if (appointment?.status === "scheduled" && delay !== undefined && now + delay < appointment.startAt) {
        nextAttemptAt = now + delay;
        await ctx.scheduler.runAfter(delay, internal.platform.notifications.push_notifications_interface.retryDelivery, { deliveryId: delivery._id });
      }
    }
    await ctx.db.patch(delivery._id, {
      status: args.delivered ? "delivered" : "failed",
      attemptCount,
      errorCode: args.errorCode,
      nextAttemptAt,
      updatedAt: now,
    });
    if (args.disableSubscriptionId) {
      await ctx.db.patch(args.disableSubscriptionId, { enabled: false, updatedAt: now });
    }
    return null;
  },
});

const claimRetry = internalMutation({
  args: { deliveryId: v.id("coachReminderDeliveries") },
  returns: v.union(v.null(), v.object({
    deliveryId: v.id("coachReminderDeliveries"),
    userId: v.id("users"),
    offsetMinutes: v.number(),
    subscriptionId: v.id("pushSubscriptions"),
    endpoint: v.string(),
    p256dh: v.string(),
    auth: v.string(),
  })),
  handler: async (ctx, args) => {
    const delivery = await ctx.db.get(args.deliveryId);
    const now = Date.now();
    if (!delivery
      || delivery.status !== "failed"
      || delivery.attemptCount >= MAX_DELIVERY_ATTEMPTS
      || delivery.nextAttemptAt === undefined
      || delivery.nextAttemptAt > now) return null;
    const [appointment, subscription] = await Promise.all([
      ctx.db.get(delivery.occurrenceId),
      ctx.db.get(delivery.subscriptionId),
    ]);
    if (!appointment || appointment.status !== "scheduled" || appointment.startAt <= now || !subscription?.enabled) return null;
    await ctx.db.patch(delivery._id, {
      status: "pending",
      errorCode: undefined,
      nextAttemptAt: undefined,
      updatedAt: now,
    });
    return {
      deliveryId: delivery._id,
      userId: subscription.userId,
      offsetMinutes: delivery.offsetMinutes,
      subscriptionId: subscription._id,
      endpoint: subscription.endpoint,
      p256dh: subscription.p256dh,
      auth: subscription.auth,
    };
  },
});

export {
  save,
  disable,
  subscriptionsForUser,
  claimDelivery,
  finishDelivery,
  claimRetry,
};
