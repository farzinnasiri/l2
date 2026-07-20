import { LANGUAGES } from "../../../src/domains/learning-profile/languages";

export const COACH_APPOINTMENT_REMINDER_TEMPLATE = "coach-appointment-reminder";

const L2_URL = "https://myl2.app";

function leadTime(offsetMinutes: number) {
  if (offsetMinutes === 60) return "1 hour";
  if (offsetMinutes > 60 && offsetMinutes % 60 === 0) return `${offsetMinutes / 60} hours`;
  return `${offsetMinutes} minutes`;
}

function recipientFirstName(displayName?: string) {
  const candidate = displayName?.trim().split(/\s+/)[0] ?? "";
  return candidate.replace(/[^\p{L}\p{M}'’-]/gu, "").slice(0, 40);
}

function reminderCopy(input: {
  firstName: string;
  language: string;
  startTime: string;
  lead: string;
  offsetMinutes: number;
}) {
  if (input.offsetMinutes <= 15) {
    return {
      subject: input.firstName ? `${input.firstName}, I’m almost ready` : "I’m almost ready",
      opening: "I’m getting ready now.",
      message: `Meet me in L2 at ${input.startTime}. No preparation needed—bring whatever energy you have today.`,
    };
  }

  if (input.offsetMinutes <= 30) {
    return {
      subject: input.firstName
        ? `${input.firstName}, I’ll be ready in ${input.lead}`
        : `I’ll be ready in ${input.lead}`,
      opening: `I’ll be ready for you in ${input.lead}.`,
      message: "I’ve kept this time for us. You don’t need to prepare anything before you come in.",
    };
  }

  return {
    subject: `I’m saving ${input.startTime} for our ${input.language}`,
    opening: `I’ve saved ${input.startTime} for us.`,
    message: `You still have ${input.lead}. When it’s time, open L2 and we’ll begin from wherever you are.`,
  };
}

export function coachAppointmentReminderEmail(input: {
  displayName?: string;
  language: keyof typeof LANGUAGES;
  startAt: number;
  timeZone: string;
  offsetMinutes: number;
  durationMinutes: number;
}) {
  const firstName = recipientFirstName(input.displayName);
  const language = LANGUAGES[input.language].label;
  const date = new Date(input.startAt);
  const appointment = new Intl.DateTimeFormat("en", {
    timeZone: input.timeZone,
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(date);
  const startTime = new Intl.DateTimeFormat("en", {
    timeZone: input.timeZone,
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
  const durationHours = input.durationMinutes / 60;
  const durationLabel = `${durationHours} focused ${durationHours === 1 ? "hour" : "hours"} with full coach access`;
  const lead = leadTime(input.offsetMinutes);
  const copy = reminderCopy({ firstName, language, startTime, lead, offsetMinutes: input.offsetMinutes });

  return {
    subject: copy.subject,
    template: {
      id: COACH_APPOINTMENT_REMINDER_TEMPLATE,
      variables: {
        PREHEADER: `I’ll be ready for our ${language} time at ${startTime}.`,
        RECIPIENT_NAME: firstName || "there",
        OPENING: copy.opening,
        MESSAGE: copy.message,
        LANGUAGE: language,
        APPOINTMENT: appointment,
        DURATION_LABEL: durationLabel,
        CTA_URL: L2_URL,
      },
    },
  };
}
