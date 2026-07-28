import { LANGUAGES, type LanguageCode } from "../../../src/domains/learning-profile/languages";
import type { AppointmentEmailCopy } from "../../domains/coach_access/reminder_copy";
import type { CoachEmailKind } from "../../domains/coach_access/reminder_policy";

const L2_URL = "https://myl2.app";

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

export function coachAppointmentReminderEmail(input: {
  kind: CoachEmailKind;
  copy: AppointmentEmailCopy;
  language: LanguageCode;
  startAt: number;
  timeZone: string;
  durationMinutes: number;
}) {
  const language = LANGUAGES[input.language].label;
  const appointment = new Intl.DateTimeFormat("en", {
    timeZone: input.timeZone,
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(new Date(input.startAt));
  const durationHours = input.durationMinutes / 60;
  const durationLabel = `${durationHours} focused ${durationHours === 1 ? "hour" : "hours"} with full coach access`;
  const detail = input.kind === "final_notice"
    ? "Appointment emails paused until you return"
    : `${appointment} · ${durationLabel}`;
  const safe = {
    preheader: escapeHtml(input.copy.preheader),
    opening: escapeHtml(input.copy.opening),
    message: escapeHtml(input.copy.message),
    ctaLabel: escapeHtml(input.copy.ctaLabel),
    detail: escapeHtml(detail),
    language: escapeHtml(language),
  };
  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;background:#f4f0e8;color:#182018;font-family:Arial,sans-serif">
    <div style="display:none;max-height:0;overflow:hidden">${safe.preheader}</div>
    <main style="max-width:600px;margin:0 auto;padding:40px 20px">
      <section style="background:#fff;border:1px solid #d8d2c5;border-radius:20px;padding:32px">
        <p style="margin:0 0 20px;font-size:14px;font-weight:700;letter-spacing:.08em">L2 · ${safe.language}</p>
        <h1 style="margin:0 0 16px;font-size:28px;line-height:1.2">${safe.opening}</h1>
        <p style="margin:0 0 24px;font-size:17px;line-height:1.6">${safe.message}</p>
        <p style="margin:0 0 28px;padding:16px;background:#f4f0e8;border-radius:12px;font-size:14px;line-height:1.5">${safe.detail}</p>
        <a href="${L2_URL}" style="display:inline-block;padding:13px 20px;border-radius:999px;background:#182018;color:#fff;text-decoration:none;font-weight:700">${safe.ctaLabel}</a>
      </section>
      <p style="margin:18px 0 0;text-align:center;color:#6a7168;font-size:12px">You control appointment notifications in L2.</p>
    </main>
  </body>
</html>`;
  const text = [
    input.copy.opening,
    "",
    input.copy.message,
    "",
    detail,
    "",
    `${input.copy.ctaLabel}: ${L2_URL}`,
    "",
    "You control appointment notifications in L2.",
  ].join("\n");
  return { subject: input.copy.subject, html, text };
}
