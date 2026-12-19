import type { Doc } from "../../_generated/dataModel";
import { localMinuteAt } from "../../platform/time/local_calendar";
import { hourOf } from "./topics";

const USUAL_ANSWERS = 8;
const SHORTEST = 5;
const LONGEST = 12;
const HOURS_AROUND = 3;
const SESSIONS_TO_KNOW = 3;
const LATE_ANSWERS = 6;

type Past = Pick<Doc<"zoneSessions">, "flow" | "openedAt">;

function minutesApart(left: number, right: number) {
  const apart = Math.abs(left - right);
  return Math.min(apart, 1440 - apart);
}

export function zoneHabits(past: Past[], now: number, timeZone: string) {
  const localMinute = localMinuteAt(now, timeZone);
  const hour = hourOf(localMinute);
  const aroundNow = past
    .filter((session) => session.openedAt && session.flow.answered > 0)
    .filter((session) => minutesApart(localMinuteAt(session.openedAt!, timeZone), localMinute) <= HOURS_AROUND * 60)
    .map((session) => session.flow.answered)
    .sort((left, right) => left - right);
  const usual = aroundNow.length >= SESSIONS_TO_KNOW ? aroundNow[Math.floor(aroundNow.length / 2)]! : hour === "late" ? LATE_ANSWERS : USUAL_ANSWERS;
  return { hour, restAt: Math.min(LONGEST, Math.max(SHORTEST, usual)) };
}
