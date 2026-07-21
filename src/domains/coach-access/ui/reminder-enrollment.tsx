"use client";

import { useEffect, useState } from "react";
import { useMutation } from "convex/react";
import { BellRing, Check, TriangleAlert } from "lucide-react";
import { api } from "../../../../convex/_generated/api";
import { Button } from "@/components/ui/button";
import { createWideEvent } from "@/platform/observability/wide-events";

function applicationServerKey(value: string) {
  const padding = "=".repeat((4 - value.length % 4) % 4);
  const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
}

async function endpointHash(endpoint: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(endpoint));
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function captureEnrollment(outcome: "enabled" | "denied" | "unsupported" | "error") {
  createWideEvent("coach_push_enrollment")
    .set("coach_reminder.outcome", outcome)
    .set("device.category", /Mobile/i.test(navigator.userAgent) ? "mobile" : "desktop")
    .set("success", outcome === "enabled")
    .set("error", outcome === "error")
    .emit();
}

export function ReminderEnrollment() {
  const save = useMutation(api.platform.notifications.push_subscriptions_interface.save);
  const [state, setState] = useState<"checking" | "idle" | "working" | "enabled" | "unsupported" | "denied" | "error">("checking");
  const publicKey = process.env.NEXT_PUBLIC_WEB_PUSH_VAPID_PUBLIC_KEY;

  useEffect(() => {
    if (!publicKey || !("serviceWorker" in navigator) || !("PushManager" in window)) {
      setState("unsupported");
      captureEnrollment("unsupported");
      return;
    }
    let active = true;
    void navigator.serviceWorker.getRegistration("/")
      .then((registration) => registration?.pushManager.getSubscription())
      .then((subscription) => {
        if (active) setState(subscription ? "enabled" : Notification.permission === "denied" ? "denied" : "idle");
      })
      .catch(() => {
        if (active) setState("idle");
      });
    return () => {
      active = false;
    };
  }, [publicKey]);

  const enable = async () => {
    if (!publicKey || !("serviceWorker" in navigator) || !("PushManager" in window)) {
      setState("unsupported");
      return;
    }
    try {
      setState("working");
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState("denied");
        captureEnrollment("denied");
        return;
      }
      const registration = await navigator.serviceWorker.register("/sw.js");
      const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: applicationServerKey(publicKey) });
      const json = subscription.toJSON();
      if (!json.endpoint || !json.keys?.p256dh || !json.keys.auth) throw new Error("Browser did not return a usable push subscription");
      await save({
        endpointHash: await endpointHash(json.endpoint),
        endpoint: json.endpoint,
        p256dh: json.keys.p256dh,
        auth: json.keys.auth,
        expirationTime: json.expirationTime ?? undefined,
        userAgentCategory: /Mobile/i.test(navigator.userAgent) ? "mobile" : "desktop",
      });
      setState("enabled");
      captureEnrollment("enabled");
    } catch {
      setState("error");
      captureEnrollment("error");
    }
  };

  const message = state === "enabled"
    ? "This browser is ready for appointment reminders."
    : state === "denied"
      ? "Notifications are blocked. Allow them in your browser settings to continue."
      : state === "unsupported"
        ? "This browser cannot receive L2 reminders."
        : state === "error"
          ? "We couldn’t enable reminders on this browser. You can try again."
          : "Allow this browser to notify you before an appointment.";

  const StatusIcon = state === "enabled" ? Check : state === "denied" || state === "unsupported" || state === "error" ? TriangleAlert : BellRing;

  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex min-w-0 gap-3">
        <StatusIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
        <div>
          <div className="text-sm font-semibold">This browser</div>
          <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{message}</p>
        </div>
      </div>
      {(state === "idle" || state === "working" || state === "error") && (
        <Button type="button" variant="outline" size="sm" disabled={state === "working"} onClick={() => void enable()}>
          {state === "working" ? "Enabling…" : state === "error" ? "Try again" : "Enable"}
        </Button>
      )}
    </div>
  );
}
