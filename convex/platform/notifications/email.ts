import { Resend } from "@convex-dev/resend";
import { components } from "../../_generated/api";
import { env, type MutationCtx } from "../../_generated/server";
import type { Id } from "../../_generated/dataModel";
import type { LanguageCode } from "../../../src/domains/learning-profile/languages";
import type { AppointmentEmailCopy } from "../../domains/coach_access/reminder_copy";
import type { CoachEmailKind } from "../../domains/coach_access/reminder_policy";
import { coachAppointmentReminderEmail } from "./coach_appointment_email";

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
