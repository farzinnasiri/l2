import {
  LANGUAGES,
  type LanguageCode,
} from "../../../src/domains/learning-profile/languages";

export type LearningPlanReminderKind = "due" | "overdue";

const L2_URL = "https://myl2.app/home";

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

export function learningPlanReminderEmail(input: {
  kind: LearningPlanReminderKind;
  displayName?: string;
  language: LanguageCode;
  learningProfileId: string;
  goalId: string;
  commitmentId: string;
  commitmentTitle: string;
}) {
  const language = LANGUAGES[input.language].label;
  const params = new URLSearchParams({
    planProfile: input.learningProfileId,
    planCommitment: input.commitmentId,
    planGoal: input.goalId,
    planIntent: "check_in",
  });
  const href = `${L2_URL}?${params.toString()}`;
  const opening =
    input.kind === "due"
      ? input.displayName
        ? `${input.displayName}, your next ${language} step is here.`
        : `Your next ${language} step is here.`
      : input.displayName
        ? `${input.displayName}, how did this step go?`
        : "How did this step go?";
  const message =
    input.kind === "due"
      ? "Today is the date you chose. Try it if the moment fits, then tell L2 what happened."
      : "If you tried it, share what happened. If the moment passed, L2 can make the step smaller or help choose a better date.";
  const subject =
    input.kind === "due"
      ? `Your next ${language} step is due today`
      : `A quick check-in on your ${language} plan`;
  const safe = {
    commitmentTitle: escapeHtml(input.commitmentTitle),
    language: escapeHtml(language),
    opening: escapeHtml(opening),
    message: escapeHtml(message),
  };
  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;background:#f4f0e8;color:#182018;font-family:Arial,sans-serif">
    <div style="display:none;max-height:0;overflow:hidden">${safe.message}</div>
    <main style="max-width:600px;margin:0 auto;padding:40px 20px">
      <section style="background:#fff;border:1px solid #d8d2c5;border-radius:20px;padding:32px">
        <p style="margin:0 0 20px;font-size:14px;font-weight:700;letter-spacing:.08em">L2 · ${safe.language}</p>
        <h1 style="margin:0 0 16px;font-size:28px;line-height:1.2">${safe.opening}</h1>
        <p style="margin:0 0 20px;font-size:17px;line-height:1.6">${safe.message}</p>
        <p style="margin:0 0 28px;padding:16px;background:#f4f0e8;border-radius:12px;font-size:15px;line-height:1.5">${safe.commitmentTitle}</p>
        <a href="${href}" style="display:inline-block;padding:13px 20px;border-radius:999px;background:#182018;color:#fff;text-decoration:none;font-weight:700">Check in with L2</a>
      </section>
      <p style="margin:18px 0 0;text-align:center;color:#6a7168;font-size:12px">You control email reminders in your L2 schedule settings.</p>
    </main>
  </body>
</html>`;
  const text = [
    opening,
    "",
    message,
    "",
    input.commitmentTitle,
    "",
    `Check in with L2: ${href}`,
    "",
    "You control email reminders in your L2 schedule settings.",
  ].join("\n");
  return { subject, html, text };
}
