export const L2_MESSAGE_CATEGORY = "l2_message";
export const REPLY_ACTION = "reply";

export type NotificationKind = "check_in" | "l2_reply" | "scene_ready";

export type NotificationData = {
  kind: NotificationKind;
  notificationId: string;
  coachSessionId?: string;
  replyKey?: string;
};

export function readNotificationData(data: unknown): NotificationData | null {
  if (!data || typeof data !== "object") return null;
  const value = data as Partial<NotificationData>;
  if (typeof value.notificationId !== "string" || typeof value.kind !== "string") return null;
  return value as NotificationData;
}
