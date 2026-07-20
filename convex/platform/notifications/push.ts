"use node";

import webpush from "web-push";
import { env } from "../../_generated/server";

export type PushTarget = {
  endpoint: string;
  p256dh: string;
  auth: string;
};

export function pushDeliveryAvailable() {
  const publicKey = env.WEB_PUSH_VAPID_PUBLIC_KEY;
  const privateKey = env.WEB_PUSH_VAPID_PRIVATE_KEY;
  const subject = env.WEB_PUSH_VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject) return false;
  webpush.setVapidDetails(subject, publicKey, privateKey);
  return true;
}

export async function sendCoachAppointmentPush(target: PushTarget, offsetMinutes: number) {
  const payload = JSON.stringify({
    title: offsetMinutes === 0 ? "L2 is available now" : "Your L2 appointment starts soon",
    body: offsetMinutes === 0
      ? "Your full coach window is open."
      : `Your full coach window opens in ${offsetMinutes} minutes.`,
    url: "/",
  });
  await webpush.sendNotification(
    { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } },
    payload,
  );
}

export function classifyPushFailure(error: unknown) {
  const statusCode = typeof error === "object" && error && "statusCode" in error
    ? Number(error.statusCode)
    : undefined;
  return {
    errorCode: statusCode ? String(statusCode) : "push_failed",
    expired: statusCode === 404 || statusCode === 410,
    retryable: statusCode === undefined
      || statusCode === 408
      || statusCode === 425
      || statusCode === 429
      || statusCode >= 500,
  };
}
