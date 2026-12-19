import type { Id } from "../../_generated/dataModel";
import type { QueryCtx } from "../../_generated/server";
import { zoneEnabled } from "../../platform/features";
import { localDateAt } from "../../platform/time/local_calendar";
import { currentSession, readMemory } from "./sessions";

export async function zoneWaiting(ctx: Pick<QueryCtx, "db">, learningProfileId: Id<"learningProfiles">, playedOn: string, timeZone: string) {
  if (!zoneEnabled()) return null;
  const memory = await readMemory(ctx, learningProfileId);
  if (!memory?.sessions || !memory.playedAt || localDateAt(memory.playedAt, timeZone) !== playedOn) return null;
  const next = await currentSession(ctx, learningProfileId);
  const line = next?.status === "prepared" ? next.ahead[0]?.line : null;
  return line ? { line: line.text } : null;
}

export async function zonePlayedSince(ctx: Pick<QueryCtx, "db">, learningProfileId: Id<"learningProfiles">, since: number) {
  return ((await readMemory(ctx, learningProfileId))?.playedAt ?? 0) >= since;
}
