"use node";

import { z } from "zod";
import { FEATURES } from "../../../src/constants/features";
import { v } from "convex/values";
import { makeFunctionReference, type FunctionReturnType } from "convex/server";
import webpush from "web-push";
import type { Id } from "../../_generated/dataModel";
import { pushDeliveryAvailable, type PushTarget } from "../../platform/notifications/push";
import { internal } from "../../_generated/api";
import { internalAction } from "../../_generated/server";
import { LANGUAGES } from "../../../src/domains/learning-profile/languages";
import { COACH_STYLES } from "../../../src/domains/learning-profile/profile-options";
import { structuredOutput } from "../../platform/ai/service";
import { withL2AiTrace } from "../../platform/observability/ai_telemetry";
import { deterministicAppointmentEmailCopy, type AppointmentEmailCopy } from "./reminder_copy";
import { appointmentReminderPrompt } from "./prompts/appointment-reminder.prompt";

const generatedCopySchema = z.object({
  opening: z.string().min(1).max(80),
  message: z.string().min(1).max(240),
});

type PreparedEmail = Extract<
  FunctionReturnType<typeof internal.domains.coach_access.reminders_interface.prepareEmail>,
  { send: true }
>;

async function resolvedCopy(plan: PreparedEmail) {
  const fallback = deterministicAppointmentEmailCopy({
    kind: plan.kind,
    displayName: plan.displayName,
    language: plan.language,
    startAt: plan.startAt,
    timeZone: plan.timeZone,
    offsetMinutes: plan.offsetMinutes,
  });
  const adaptiveKind = plan.kind;
  if (adaptiveKind === "steady" || adaptiveKind === "final_notice") {
    return { copy: fallback, source: "deterministic" as const, aiFallback: false };
  }
  const appointment = new Intl.DateTimeFormat("en", {
    timeZone: plan.timeZone,
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(new Date(plan.startAt));
  const coachStyle = COACH_STYLES.find((style) => style.id === plan.coachStyle);
  try {
    const generated = await withL2AiTrace({
      actorId: plan.learningProfileId,
      feature: "coach_appointment_email",
      sessionId: plan.appointmentId,
      properties: {
        "coach_reminder.kind": plan.kind,
        "coach_reminder.reason": plan.reason,
      },
    }, async () => await structuredOutput(
      generatedCopySchema,
      appointmentReminderPrompt({
        kind: adaptiveKind,
        language: LANGUAGES[plan.language].label,
        appointment,
        coachStyle: coachStyle ? `${coachStyle.title}: ${coachStyle.tone}` : undefined,
        learnerState: plan.learnerState,
        fallback,
      }),
      {
        model: "appointmentReminderCopy",
        accessPlanKey: plan.accessPlanKey,
        temperature: 0.5,
        maxTokens: 180,
        name: "appointment_reminder_copy",
      },
    ));
    const copy: AppointmentEmailCopy = {
      ...fallback,
      opening: generated.opening,
      message: generated.message,
    };
    return { copy, source: "ai" as const, aiFallback: false };
  } catch {
    return { copy: fallback, source: "deterministic" as const, aiFallback: true };
  }
}

const dispatchEmailDue = internalAction({
  args: { cursor: v.optional(v.string()), presentationNow: v.optional(v.number()) },
  returns: v.number(),
  handler: async (ctx, args) => {
    if (!FEATURES.CALENDAR_GATED_ACCESS_ENABLED) return 0;
    const presentationNow = args.presentationNow ?? Date.now();
    const page = await ctx.runQuery(internal.domains.coach_access.reminders_interface.due, {
      cursor: args.cursor,
      presentationNow,
    });
    let enqueued = 0;
    for (const item of page.items) {
      const prepared = await ctx.runQuery(internal.domains.coach_access.reminders_interface.prepareEmail, {
        appointmentId: item.appointmentId,
        offsetMinutes: item.offsetMinutes,
        presentationNow,
      });
      if (!prepared.send) continue;
      const plan: PreparedEmail = prepared;
      const { copy, source, aiFallback } = await resolvedCopy(plan);
      const latestAttendedAt = plan.learnerState.scheduleFit.recentAppointmentOutcomes
        .find((outcome) => outcome.status === "attended")?.startAt ?? 0;
      const emailId = await ctx.runMutation(internal.domains.coach_access.reminders_interface.enqueueEmail, {
        appointmentId: item.appointmentId,
        offsetMinutes: item.offsetMinutes,
        presentationNow,
        kind: plan.kind,
        copy,
        copySource: source,
        decisionReason: plan.reason,
        momentumLevel: plan.learnerState.momentum.level,
        momentumDirection: plan.learnerState.momentum.direction,
        learnerStatePolicyVersion: plan.learnerState.policyVersion,
        aiFallback,
        expectedLastRelationshipActivityAt: Math.max(
          plan.learnerState.lastMeaningfulActivityAt ?? 0,
          latestAttendedAt,
        ) || null,
      });
      if (emailId) enqueued += 1;
    }
    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.domains.coach_access.reminder_actions_interface.dispatchEmailDue, {
        cursor: page.continueCursor,
        presentationNow,
      });
    }
    return enqueued;
  },
});

const claimCheckInPush = makeFunctionReference<
  "mutation",
  { deliveryId: Id<"checkInDeliveries"> },
  (PushTarget & { message: string }) | null
>("domains/coach_access/check_in_interface:claimCheckInPush");

const finishCheckInPush = makeFunctionReference<
  "mutation",
  { deliveryId: Id<"checkInDeliveries">; sent: boolean },
  null
>("domains/coach_access/check_in_interface:finishCheckInPush");

export const deliverCheckInPush = internalAction({
  args: { deliveryId: v.id("checkInDeliveries") },
  returns: v.null(),
  handler: async (ctx, { deliveryId }): Promise<null> => {
    const target = await ctx.runMutation(claimCheckInPush, { deliveryId });
    if (!target) return null;
    let sent = false;
    try {
      if (pushDeliveryAvailable()) {
        await webpush.sendNotification(
          { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } },
          JSON.stringify({ title: "Your L2 check-in", body: target.message, url: "/" }),
          { TTL: 300 },
        );
        sent = true;
      }
    } catch {
      // The provider can accept a request without returning a response.
    }
    await ctx.runMutation(finishCheckInPush, { deliveryId, sent });
    return null;
  },
});

export {
  dispatchEmailDue,
};
