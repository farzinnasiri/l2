import { ConvexError, v } from "convex/values";
import { internal } from "../../_generated/api";
import { internalAction, internalMutation, internalQuery, mutation } from "../../_generated/server";
import { boundedText, MAX_CHAT_MESSAGE_CHARACTERS } from "../../platform/ai/access";
import { createConvexWideEvent, scheduleWideEvent } from "../../platform/observability/wide_events";
import { deviceIsGone, isExpoPushToken, sendExpoPush, type PushTicket } from "../../platform/push/expo";
import { L2_MESSAGE_CATEGORY, type NotificationData } from "../../../shared/notifications/model";
import { requireUserId } from "../identity/interface";
import { acceptReply, activeDevices, NOTIFICATION_KINDS } from "./delivery";

const platformValidator = v.union(v.literal("ios"), v.literal("android"));

export const registerDevice = mutation({
  args: { token: v.string(), platform: platformValidator },
  returns: v.null(),
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    if (!isExpoPushToken(args.token)) throw new ConvexError("Not a push token");
    const now = Date.now();
    const existing = await ctx.db.query("pushDevices").withIndex("by_token", (q) => q.eq("token", args.token)).unique();
    if (existing) {
      await ctx.db.patch(existing._id, { userId, platform: args.platform, seenAt: now, disabledAt: undefined });
    } else {
      await ctx.db.insert("pushDevices", { userId, token: args.token, platform: args.platform, seenAt: now });
    }
    return null;
  },
});

export const forgetDevice = mutation({
  args: { token: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const existing = await ctx.db.query("pushDevices").withIndex("by_token", (q) => q.eq("token", args.token)).unique();
    if (existing?.userId === userId) await ctx.db.patch(existing._id, { disabledAt: Date.now() });
    return null;
  },
});

export const reply = mutation({
  args: { notificationId: v.id("notifications"), replyKey: v.string(), text: v.string() },
  returns: v.union(v.literal("sent"), v.literal("not_found"), v.literal("expired"), v.literal("already_replied")),
  handler: async (ctx, args) => {
    const text = boundedText(args.text, "Reply", MAX_CHAT_MESSAGE_CHARACTERS);
    const accepted = await acceptReply(ctx, { notificationId: args.notificationId, replyKey: args.replyKey, now: Date.now() });
    const event = createConvexWideEvent("notification_reply")
      .set("notification.id", String(args.notificationId))
      .set("message.length", text.length);
    if ("refused" in accepted) {
      await scheduleWideEvent(ctx, event.set("notification.reply_refused", accepted.refused).failure(accepted.refused, `notification-reply-${accepted.refused}`));
      return accepted.refused;
    }
    const { notification } = accepted;
    await ctx.scheduler.runAfter(0, internal.domains.coaching.notification_reply_actions_interface.answer, {
      learningProfileId: notification.learningProfileId,
      coachSessionId: notification.coachSessionId,
      clientTurnId: `notification:${notification._id}`,
      content: text,
    });
    await scheduleWideEvent(ctx, event.setUser(String(notification.learningProfileId)).set("notification.kind", notification.kind).success());
    return "sent";
  },
});

export const forPush = internalQuery({
  args: { notificationId: v.id("notifications") },
  handler: async (ctx, args) => {
    const notification = await ctx.db.get(args.notificationId);
    if (!notification || notification.status !== "pending") return null;
    return { notification, tokens: (await activeDevices(ctx, notification.userId)).map((device) => device.token) };
  },
});

export const recordPush = internalMutation({
  args: {
    notificationId: v.id("notifications"),
    sent: v.boolean(),
    error: v.optional(v.string()),
    goneTokens: v.array(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const now = Date.now();
    const notification = await ctx.db.get(args.notificationId);
    if (!notification) return null;
    await ctx.db.patch(notification._id, args.sent
      ? { status: "sent", sentAt: now, error: args.error }
      : { status: "failed", error: args.error ?? "unknown" });
    for (const token of args.goneTokens) {
      const device = await ctx.db.query("pushDevices").withIndex("by_token", (q) => q.eq("token", token)).unique();
      if (device) await ctx.db.patch(device._id, { disabledAt: now });
    }
    const event = createConvexWideEvent("notification_send")
      .setUser(String(notification.learningProfileId))
      .set("notification.id", String(notification._id))
      .set("notification.kind", notification.kind)
      .set("notification.gone_devices", args.goneTokens.length);
    await scheduleWideEvent(ctx, args.sent ? event.success() : event.failure(args.error ?? "unknown", "notification-push-failed"));
    return null;
  },
});

export const push = internalAction({
  args: { notificationId: v.id("notifications"), replyKey: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const target = await ctx.runQuery(internal.domains.notifications.interface.forPush, { notificationId: args.notificationId });
    if (!target) return null;
    const { notification, tokens } = target;
    const replyable = NOTIFICATION_KINDS[notification.kind].replyable && Boolean(args.replyKey);
    const data: NotificationData = {
      kind: notification.kind,
      notificationId: notification._id,
      coachSessionId: notification.coachSessionId,
      replyKey: replyable ? args.replyKey : undefined,
    };
    let tickets: PushTicket[] = [];
    let error: string | undefined;
    try {
      tickets = await sendExpoPush(tokens.map((to) => ({
        to,
        title: "L2",
        body: notification.body,
        data,
        sound: "default",
        categoryId: replyable ? L2_MESSAGE_CATEGORY : undefined,
      })));
    } catch (caught) {
      error = caught instanceof Error ? caught.message : String(caught);
    }
    const failures = tickets.filter((ticket) => ticket.status === "error");
    await ctx.runMutation(internal.domains.notifications.interface.recordPush, {
      notificationId: notification._id,
      sent: !error && tickets.length > failures.length,
      error: error ?? (failures.length ? failures.map((ticket) => ticket.status === "error" ? ticket.details?.error ?? ticket.message : "").join("; ") : undefined),
      goneTokens: tokens.filter((_, index) => tickets[index] && deviceIsGone(tickets[index])),
    });
    return null;
  },
});
