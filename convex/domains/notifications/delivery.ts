import type { Infer } from "convex/values";
import { internal } from "../../_generated/api";
import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import type { notificationKindValidator } from "./tables";

export type NotificationKind = Infer<typeof notificationKindValidator>;

export const NOTIFICATION_KINDS: Record<NotificationKind, { replyable: boolean }> = {
  check_in: { replyable: true },
  l2_reply: { replyable: true },
  scene_ready: { replyable: false },
};

export const REPLY_WINDOW_MS = 48 * 60 * 60 * 1000;
const MAX_DEVICES_PER_USER = 10;

function hex(bytes: Uint8Array) {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function replyKeyHash(replyKey: string) {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(replyKey))));
}

export async function activeDevices(ctx: Pick<QueryCtx, "db">, userId: Id<"users">) {
  const devices = await ctx.db.query("pushDevices").withIndex("by_userId", (q) => q.eq("userId", userId)).take(MAX_DEVICES_PER_USER);
  return devices.filter((device) => device.disabledAt === undefined);
}

export async function lastSeenAt(ctx: Pick<QueryCtx, "db">, userId: Id<"users">) {
  const devices = await ctx.db.query("pushDevices").withIndex("by_userId", (q) => q.eq("userId", userId)).take(MAX_DEVICES_PER_USER);
  return devices.reduce((latest, device) => Math.max(latest, device.seenAt), 0);
}

export async function notify(ctx: MutationCtx, input: {
  learningProfileId: Id<"learningProfiles">;
  kind: NotificationKind;
  body: string;
  coachSessionId?: Id<"coachSessions">;
  now: number;
}) {
  const learningProfile = await ctx.db.get(input.learningProfileId);
  if (!learningProfile) return null;
  const devices = await activeDevices(ctx, learningProfile.userId);
  const replyKey = devices.length && input.coachSessionId && NOTIFICATION_KINDS[input.kind].replyable
    ? hex(crypto.getRandomValues(new Uint8Array(24)))
    : undefined;
  const notificationId = await ctx.db.insert("notifications", {
    userId: learningProfile.userId,
    learningProfileId: learningProfile._id,
    kind: input.kind,
    body: input.body.trim().slice(0, 400),
    coachSessionId: input.coachSessionId,
    replyKeyHash: replyKey ? await replyKeyHash(replyKey) : undefined,
    status: devices.length ? "pending" : "no_device",
    createdAt: input.now,
  });
  if (devices.length) {
    await ctx.scheduler.runAfter(0, internal.domains.notifications.interface.push, { notificationId, replyKey });
  }
  return notificationId;
}

export type ReplyRefusal = "not_found" | "expired" | "already_replied";

export async function acceptReply(ctx: MutationCtx, input: { notificationId: Id<"notifications">; replyKey: string; now: number }):
  Promise<{ notification: Doc<"notifications"> & { coachSessionId: Id<"coachSessions"> } } | { refused: ReplyRefusal }> {
  const notification = await ctx.db.get(input.notificationId);
  if (!notification?.replyKeyHash || !notification.coachSessionId || notification.replyKeyHash !== await replyKeyHash(input.replyKey)) {
    return { refused: "not_found" };
  }
  if (notification.repliedAt !== undefined) return { refused: "already_replied" };
  if (input.now - notification.createdAt > REPLY_WINDOW_MS) return { refused: "expired" };
  await ctx.db.patch(notification._id, { repliedAt: input.now });
  return { notification: { ...notification, coachSessionId: notification.coachSessionId } };
}
