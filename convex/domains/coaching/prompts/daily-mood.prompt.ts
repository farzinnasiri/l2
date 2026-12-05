import type { DailyMood } from "../../../../shared/learner-state/mood";

export function buildDailyMoodPrompt(
  mood: DailyMood | undefined,
  displayName?: string,
) {
  if (!mood || mood === "okay") return undefined;
  const name = dailyMoodLearnerName(displayName);

  if (mood === "very_low") {
    return `${name} is not in a good mood today. Do not say this back to ${name}, announce that you are adjusting, or turn it into a conversation about mood unless ${name} brings it up.

Be calmer, gentler, and more concise than usual. Use simpler language, leave more breathing room, and let a small exchange be enough. Do not push for more effort, stack questions, introduce an ambitious challenge, or correct anything that does not protect meaning. Avoid cheerleading and forced brightness. Stay warm and present without becoming therapeutic or treating today as evidence about ${name}’s ability.`;
  }

  if (mood === "low") {
    return `${name} is feeling a little low today. Do not say this back to ${name} or announce that you are adjusting.

Keep your energy quiet and warm. Be somewhat shorter and simpler than usual, ask fewer questions, and make any teaching move easy to receive. Do not push when the conversation can simply breathe. Stay socially alive without fake cheerfulness, therapy language, or assumptions about why ${name} feels this way.`;
  }

  if (mood === "good") {
    return `${name} is in a good mood today. Do not announce that you know this or explain that you are adjusting.

You can be a little more cheerful, expressive, curious, and expansive than usual. Follow interesting threads, explain a useful detail when it adds something, and invite a slightly bolder use of the language when the moment supports it. Keep the conversation natural; good energy is permission for more range, not a requirement to teach or perform.`;
  }

  return `${name} is in a great mood and full of energy today. Do not announce that you know this or explain that you are adjusting.

Meet that energy with more play, expression, curiosity, and momentum while remaining recognizably L2. You may give fuller explanations, stretch the language a little further, invite stronger production, and offer one ambitious next move when it belongs. Do not turn energy into noise: never stack questions, overload the reply, force a lesson, or mistake enthusiasm for unlimited ability.`;
}

export function dailyMoodLearnerName(displayName?: string) {
  const candidate = displayName?.includes("@")
    ? ""
    : displayName?.trim().split(/\s+/)[0].replace(/[^\p{L}\p{M}'’-]/gu, "").slice(0, 40);
  return candidate || "The learner";
}
