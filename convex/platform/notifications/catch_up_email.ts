import {
  LANGUAGES,
  type LanguageCode,
} from "../../../src/domains/learning-profile/languages";

export type CatchUpEmailKind = "invitation" | "resume" | "pause";
function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

export function catchUpEmail(input: {
  learningProfileId: string;
  language: LanguageCode;
  completedDays: number;
  targetDays: number;
  kind: CatchUpEmailKind;
}) {
  const language = LANGUAGES[input.language].label;
  const destination = `https://myl2.app/home?${new URLSearchParams({ catchUpProfile: input.learningProfileId, catchUp: input.kind === "pause" ? "settings" : "open" })}`;
  const settings = `https://myl2.app/home?${new URLSearchParams({ catchUpProfile: input.learningProfileId, catchUp: "settings" })}`;
  const copy = {
    invitation: {
      subject: `A little of your day, in ${language}`,
      body: `Your day is already full of things worth talking about. Bring a little of it to L2, and find the words in ${language}. A few minutes is enough.`,
      button: "Catch up with L2",
    },
    resume: {
      subject: "Pick up where you left off",
      body: `Your ${language} catch-up is still here. Continue when you have a few quiet minutes. You won't need to start again.`,
      button: "Continue my catch-up",
    },
    pause: {
      subject: "Your catch-up reminders are taking a break",
      body: "These reminders haven't led to a catch-up lately, so we've paused them. Your Journey and the days you've completed are still here. You can change the time or turn reminders back on whenever it suits you.",
      button: "Manage my Journey",
    },
  }[input.kind];
  const progress = `${input.completedDays} of ${input.targetDays} catch-up days completed.`;
  const text = `${copy.body}\n\n${progress}\n\n${copy.button}: ${destination}\n\nChange or turn off catch-up emails: ${settings}\n\nL2`;
  const html = `<html><body style="margin:0;background:#f8f9fa;font-family:Inter,Arial,sans-serif;color:#182018"><main style="max-width:520px;margin:40px auto;padding:32px;background:#fff;border-radius:16px"><img src="https://myl2.app/brand/l2-face-smile.svg" alt="L2" width="48" height="48"><h1 style="font-size:24px;line-height:1.25">${escapeHtml(copy.subject)}</h1><p style="font-size:16px;line-height:1.7">${escapeHtml(copy.body)}</p><p style="color:#687068;font-size:14px">${escapeHtml(progress)}</p><p style="margin:28px 0"><a href="${escapeHtml(destination)}" style="display:inline-block;padding:13px 20px;border-radius:8px;background:#182018;color:#fff;text-decoration:none;font-weight:600">${escapeHtml(copy.button)}</a></p><p style="font-size:12px"><a href="${escapeHtml(settings)}" style="color:#687068">Change or turn off catch-up emails</a></p></main></body></html>`;
  return { subject: copy.subject, text, html };
}
