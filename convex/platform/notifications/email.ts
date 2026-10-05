import { Resend } from "@convex-dev/resend";
import { components } from "../../_generated/api";
import { env, type MutationCtx } from "../../_generated/server";
import type { Id } from "../../_generated/dataModel";
import type { LanguageCode } from "../../../src/domains/learning-profile/languages";
import type { AppointmentEmailCopy } from "../../domains/coach_access/reminder_copy";
import type { CoachEmailKind } from "../../domains/coach_access/reminder_policy";
import { catchUpEmail } from "./catch_up_email";
import { coachAppointmentReminderEmail } from "./coach_appointment_email";
import {
  learningPlanReminderEmail,
  type LearningPlanReminderKind,
} from "./learning_plan_reminder_email";

const resend = new Resend(components.resend, {
  apiKey: env.RESEND_API_KEY,
  testMode: false,
});

export async function sendCoachAppointmentEmail(
  ctx: MutationCtx,
  input: {
    appointmentId: Id<"coachAppointmentOccurrences">;
    recipient: string;
    kind: CoachEmailKind;
    copy: AppointmentEmailCopy;
    language: LanguageCode;
    startAt: number;
    timeZone: string;
    offsetMinutes: number;
    durationMinutes: number;
  },
) {
  const email = coachAppointmentReminderEmail(input);
  return await resend.sendEmail(ctx, {
    from: env.COACH_REMINDER_FROM_EMAIL,
    to: input.recipient,
    subject: email.subject,
    html: email.html,
    text: email.text,
    headers: [{ name: "X-Entity-Ref-ID", value: String(input.appointmentId) }],
  });
}

export async function sendLearningPlanReminderEmail(
  ctx: MutationCtx,
  input: {
    learningProfileId: Id<"learningProfiles">;
    recipient: string;
    kind: LearningPlanReminderKind;
    displayName?: string;
    language: LanguageCode;
    goalId: string;
    commitmentId: string;
    commitmentTitle: string;
    targetDate: string;
  },
) {
  const email = learningPlanReminderEmail(input);
  return await resend.sendEmail(ctx, {
    from: env.COACH_REMINDER_FROM_EMAIL,
    to: input.recipient,
    subject: email.subject,
    html: email.html,
    text: email.text,
    headers: [
      {
        name: "X-Entity-Ref-ID",
        value: `${input.learningProfileId}:${input.commitmentId}:${input.targetDate}:${input.kind}`,
      },
    ],
  });
}

export async function sendCatchUpEmail(ctx: MutationCtx, input: Parameters<typeof catchUpEmail>[0] & { recipient: string; localDate: string }) {
  const email = catchUpEmail(input);
  return await resend.sendEmail(ctx, {
    from: env.COACH_REMINDER_FROM_EMAIL, to: input.recipient, ...email,
    headers: [{ name: "X-Entity-Ref-ID", value: `catch-up:${input.learningProfileId}:${input.localDate}` }],
  });
}
