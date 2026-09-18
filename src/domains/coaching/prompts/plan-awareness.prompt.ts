import type { PlanAwareness } from "@/domains/learning-plan/plan-awareness";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatPlanDate(value: string | null) {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return value;
  return `${Number(match[3])} ${MONTHS[Number(match[2]) - 1]} ${match[1]}`;
}

function compactProof(proof: string) {
  const text = proof.trim().replaceAll(/\s+/g, " ");
  return text.length > 220 ? `${text.slice(0, 217).trimEnd()}…` : text;
}

function nearestStatus(timing: NonNullable<PlanAwareness["nearest"]>["timing"]) {
  if (timing === "upcoming") return "not yet due";
  if (timing === "due") return "due today";
  return "the date has passed without a check-in; that is unknown, not failure";
}

export function buildPlanAwarenessPrompt(awareness: PlanAwareness | null | undefined) {
  if (!awareness) return undefined;

  const goals = awareness.goals.map((goal) => {
    const date = formatPlanDate(goal.targetDate);
    return date ? `- ${goal.title} by ${date}` : `- ${goal.title}`;
  }).join("\n");
  const soon = awareness.nearest
    ? [
        `Soon: ${awareness.nearest.title}, ${formatPlanDate(awareness.nearest.targetDate)}.`,
        `For: ${awareness.nearest.goalTitle}.`,
        `What would count: ${compactProof(awareness.nearest.proof)}.`,
        `Status: ${nearestStatus(awareness.nearest.timing)}.`,
      ].join("\n")
    : "Soon: nothing next on the calendar.";
  const later = awareness.later.length
    ? `Then: ${awareness.later
        .map((item) => `${item.title} (${formatPlanDate(item.targetDate)})`)
        .join("; ")}.`
    : null;

  return `THE LEARNER'S CURRENT PLAN
They agreed to work toward these. This is not a lesson and not proof of ability. Keep it in the back of your mind. Do not announce this block, do not steer the conversation onto it, and do not give homework from it.

They want to:
${goals}

${soon}
${later ? `${later}\n` : ""}
If they ask what they are working toward, answer from these facts and dates only. Do not invent progress.

Have the near step and the longer aims in mind while you talk, when they actually belong in the moment. Not every turn.`;
}
