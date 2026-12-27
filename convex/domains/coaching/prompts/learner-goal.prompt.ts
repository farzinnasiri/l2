import { destinationById, minutesInWords, monthInWords, PASSIVE_SOURCES, PRIORITIES, type LearningGoal } from "../../../../shared/learning-profile/goal";

function named<T extends string>(options: readonly { id: T; guidance: string }[], ids: readonly T[]) {
  return options.filter((option) => ids.includes(option.id)).map((option) => option.guidance).join(", ");
}

export function grammarGuidance(goal: LearningGoal) {
  return goal.priorities.includes("grammar")
    ? "They want to know the grammar rules. When a correction rests on a rule, say the rule in one plain sentence."
    : "They do not care about grammar rules. Teach through examples and use. Explain a rule only when they ask, or when one short sentence unlocks what they are trying to say.";
}

export function learnerGoalPrompt(goal: LearningGoal) {
  const skills = named(PRIORITIES.filter((priority) => priority.id !== "grammar"), goal.priorities);
  const passive = named(PASSIVE_SOURCES, goal.passive);
  return `They are working towards ${destinationById(goal.destination).phrase} by ${monthInWords(goal.targetDate)}, with about ${minutesInWords(goal.minutesPerDay)} a day.
That means ${destinationById(goal.destination).guidance}.
${skills ? `What matters most to them: ${skills}.\n` : ""}${passive ? `They also meet the language outside L2 through ${passive}.\n` : ""}${grammarGuidance(goal)}
Let this decide which situations, examples and corrections are worth their time. Do not bring up the goal, the date or their daily time unless they do.`;
}
