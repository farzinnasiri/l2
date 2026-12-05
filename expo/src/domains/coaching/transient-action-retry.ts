const TRANSIENT_ACTION_ERROR = /network|failed to fetch|fetch failed|timeout|timed out|connection|server error|internal error|temporarily|overloaded/i;
const NON_TRANSIENT_ACTION_ERROR = /ArgumentValidationError|COACH_TURN_CONFLICT|BUDGET_EXHAUSTED|DAILY_SESSION_BUDGET|unauthorized|forbidden|not found|no longer available|limit reached|too (?:large|long)|cannot be empty/i;
const COACH_TURN_CONFLICT = /COACH_TURN_CONFLICT/;

export function isCoachTurnConflict(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return COACH_TURN_CONFLICT.test(message);
}

const COACH_ALLOWANCE_EXHAUSTED = /BUDGET_EXHAUSTED|DAILY_SESSION_BUDGET|daily.*limit/i;

/** The learner's coach allowance is used up; retrying cannot succeed. */
export function isCoachAllowanceExhausted(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return COACH_ALLOWANCE_EXHAUSTED.test(message);
}

export function isTransientActionError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return !NON_TRANSIENT_ACTION_ERROR.test(message) && TRANSIENT_ACTION_ERROR.test(message);
}

export async function runWithOneTransientRetry<T>(
  action: () => Promise<T>,
  delayMs = 500,
) {
  try {
    return await action();
  } catch (error) {
    if (!isTransientActionError(error)) throw error;
    await new Promise((resolve) => globalThis.setTimeout(resolve, delayMs));
    return await action();
  }
}

export function tryStartActionFlight(flight: { current: boolean }) {
  if (flight.current) return false;
  flight.current = true;
  return true;
}

export function finishActionFlight(flight: { current: boolean }) {
  flight.current = false;
}
