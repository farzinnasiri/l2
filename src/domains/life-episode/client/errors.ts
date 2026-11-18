/** Server error text belongs in telemetry. The game exposes only actionable, authored messages. */
export function episodeServiceError(error: unknown): { message: string; reload: boolean } {
  const detail = error instanceof Error ? error.message : String(error);
  if (/Day changed|Conversation changed|another tab/i.test(detail)) return { message: "Your day changed in another tab. Reload to pick up the saved day.", reload: true };
  if (/COACH_CAPABILITY_UNAVAILABLE|COACH_SCHEDULE_REQUIRED/.test(detail)) return { message: "Your coach is away right now. You can explore, then talk during your next appointment.", reload: false };
  if (/BUDGET_EXHAUSTED|RATE_LIMIT/.test(detail)) return { message: "That's all the conversation time available for now. Your day is saved.", reload: false };
  return { message: "Couldn't connect just now. Your words are still here; try again in a moment.", reload: false };
}
