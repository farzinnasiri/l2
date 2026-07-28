import { LANGUAGES, type LanguageCode } from "../../../src/domains/learning-profile/languages";
import type { CoachEmailKind } from "./reminder_policy";

export type AppointmentEmailCopy = {
  subject: string;
  preheader: string;
  opening: string;
  message: string;
  ctaLabel: string;
};

function firstName(displayName?: string) {
  const candidate = displayName?.trim().split(/\s+/)[0] ?? "";
  return candidate.replace(/[^\p{L}\p{M}'’-]/gu, "").slice(0, 40);
}

function leadTime(offsetMinutes: number) {
  if (offsetMinutes === 60) return "1 hour";
  if (offsetMinutes > 60 && offsetMinutes % 60 === 0) return `${offsetMinutes / 60} hours`;
  return `${offsetMinutes} minutes`;
}

export function deterministicAppointmentEmailCopy(input: {
  kind: CoachEmailKind;
  displayName?: string;
  language: LanguageCode;
  startAt: number;
  timeZone: string;
  offsetMinutes: number;
}): AppointmentEmailCopy {
  const name = firstName(input.displayName);
  const language = LANGUAGES[input.language].label;
  const startTime = new Intl.DateTimeFormat("en", {
    timeZone: input.timeZone,
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(input.startAt));
  const lead = leadTime(input.offsetMinutes);

  if (input.kind === "final_notice") {
    return {
      subject: "I’m going quiet on appointment emails",
      preheader: "I’ll stop the appointment emails and wait until you return.",
      opening: name ? `${name}, these reminders don’t seem useful right now.` : "These reminders don’t seem useful right now.",
      message: "I won’t keep emailing you about appointments. When you come back, we can restart smaller or adjust the schedule inside L2. No lecture.",
      ctaLabel: "Open L2 when ready",
    };
  }
  if (input.kind === "returning") {
    return {
      subject: name ? `${name}, good to see you moving again` : "Good to see you moving again",
      preheader: `Your next ${language} appointment is at ${startTime}.`,
      opening: "Look who’s back.",
      message: `Your next ${language} time is at ${startTime}. We restart from where you are—no catching up required.`,
      ctaLabel: "Open L2",
    };
  }
  if (input.kind === "reduced_pressure") {
    return {
      subject: `A smaller ${language} session at ${startTime}`,
      preheader: `Your appointment starts in ${lead}.`,
      opening: "Tiny version today. Same mission.",
      message: `Meet me in L2 at ${startTime}. No preparation and no heroic session required—we’ll choose one useful thing and begin there.`,
      ctaLabel: "Open L2",
    };
  }
  if (input.kind === "in_motion") {
    return {
      subject: name ? `${name}, let’s use this momentum` : "Let’s use this momentum",
      preheader: `Your ${language} appointment starts in ${lead}.`,
      opening: "Good. More.",
      message: `I’ve saved ${startTime} for us. Open L2 when it’s time and we’ll put the work you’ve already done to use.`,
      ctaLabel: "Open L2",
    };
  }
  if (input.offsetMinutes <= 15) {
    return {
      subject: name ? `${name}, I’m almost ready` : "I’m almost ready",
      preheader: `Your ${language} appointment is at ${startTime}.`,
      opening: "I’m getting ready now.",
      message: `Meet me in L2 at ${startTime}. No preparation needed—bring whatever energy you have today.`,
      ctaLabel: "Open L2",
    };
  }
  return {
    subject: name ? `${name}, I’ll be ready in ${lead}` : `I’ll be ready in ${lead}`,
    preheader: `Your ${language} appointment is at ${startTime}.`,
    opening: `I’ve saved ${startTime} for us.`,
    message: "You don’t need to prepare anything before you come in.",
    ctaLabel: "Open L2",
  };
}
