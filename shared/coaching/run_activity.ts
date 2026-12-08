export const L2_RUN_ACTIVITIES = {
  replying: "L2 is thinking",
  preparing_phrases: "L2 is gathering phrases",
  drafting_challenge: "L2 is drafting your Challenge",
  changing_plan: "L2 is adjusting today's plan",
  checking_in: "L2 is writing to you",
} as const;

export type L2RunActivity = keyof typeof L2_RUN_ACTIVITIES;

export function runActivityLine(activity: L2RunActivity) {
  return L2_RUN_ACTIVITIES[activity];
}
