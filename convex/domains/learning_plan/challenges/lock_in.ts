import { isFinalStep, isRoleplayStep, type AuthoredChallenge, type AuthoredChallengeStep, type ChallengeSession } from "./model";

/**
 * Lock-in rules shared by the backend and the app. See
 * docs/product/lock-in-challenges.md.
 */

/** `session` is a prep step's Practice session; `exam` is the talk with L2 that decides a prep Challenge. */
export type LockInPart = "words" | "learn" | "roleplay" | "session" | "exam";
export type LockInStatus = "active" | "completed" | "expired" | "stopped";

export const LOCK_IN_EXTENSION_DAYS = 3;

/** About how long each part of a day's block takes. */
export const LOCK_IN_PART_MINUTES: Record<Exclude<LockInPart, "session">, number> = { words: 10, learn: 20, roleplay: 15, exam: 15 };
export const LOCK_IN_SESSION_MINUTES: Record<ChallengeSession["kind"], number> = { grammar: 20, scene: 15, speaking: 10, reading: 15 };
export const LOCK_IN_FINAL_TEST_MINUTES = 20;

/** A low Daily Mood drops the Learn part; the deadline stays. */
export const LOCK_IN_LIGHT_DAY_MOODS = new Set(["very_low", "low"]);

function utcDay(localDate: string) {
  const [year, month, day] = localDate.split("-").map(Number);
  return Date.UTC(year, month - 1, day) / 86_400_000;
}

function localDateFromDay(day: number) {
  return new Date(day * 86_400_000).toISOString().slice(0, 10);
}

export function addDays(localDate: string, days: number) {
  return localDateFromDay(utcDay(localDate) + days);
}

/** The last day of a lock-in that starts on `startedOn` and lasts `days` calendar days. */
export function lockInEndsOn(startedOn: string, days: number) {
  return addDays(startedOn, days - 1);
}

/** Day 1 is the start day. */
export function lockInDay(startedOn: string, localDate: string) {
  return utcDay(localDate) - utcDay(startedOn) + 1;
}

/** Days left including today; 0 once the deadline has passed. */
export function lockInDaysLeft(endsOn: string, localDate: string) {
  return Math.max(0, utcDay(endsOn) - utcDay(localDate) + 1);
}

/** An active lock-in whose last day has passed has expired. */
export function effectiveLockInStatus(status: LockInStatus, endsOn: string, localDate: string): LockInStatus {
  return status === "active" && localDate > endsOn ? "expired" : status;
}

export function orderedChallengeSteps(challenge: AuthoredChallenge) {
  return [...challenge.steps].sort((left, right) => left.order - right.order);
}

/** The parts of one step's block, in order. The final test is one roleplay; the exam is one talk with L2. */
export function lockInStepParts(step: AuthoredChallengeStep, options: { lightDay: boolean }): LockInPart[] {
  if (step.kind === "exam") return ["exam"];
  if (isFinalStep(step)) return ["roleplay"];
  return [
    ...(step.phrases.length ? ["words" as const] : []),
    ...(step.learn && !options.lightDay ? ["learn" as const] : []),
    ...(isRoleplayStep(step) ? ["roleplay" as const] : step.session ? ["session" as const] : []),
  ];
}

export function lockInPartMinutes(step: AuthoredChallengeStep, part: LockInPart) {
  if (part === "session") return step.kind === "prep" && step.session ? LOCK_IN_SESSION_MINUTES[step.session.kind] : 0;
  return isRoleplayStep(step) && step.finalTest ? LOCK_IN_FINAL_TEST_MINUTES : LOCK_IN_PART_MINUTES[part];
}

/** `lock_in:<challengeKey>:<stepKey>:<part>:<repeat>`, the id of one part of a day's block. */
export function parseLockInActivityId(activityId: string) {
  const [prefix, challengeKey, stepKey, part, repeat] = activityId.split(":");
  if (prefix !== "lock_in" || !challengeKey || !stepKey || !part || repeat === undefined) return null;
  return { challengeKey, stepKey, part: part as LockInPart, repeat: Number(repeat) };
}

export function lockInActivityPrefix(challengeKey: string) {
  return `lock_in:${challengeKey}:`;
}

export function isLockInActivity(activityId: string) {
  return activityId.startsWith("lock_in:");
}

/** "Sun 13 Dec" for a local date. */
export function formatLockInDate(localDate: string, locale?: string) {
  return new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })
    .format(new Date(`${localDate}T12:00:00Z`));
}
