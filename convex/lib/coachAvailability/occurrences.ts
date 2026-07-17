import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";

type ReadCtx = QueryCtx | MutationCtx;

function laterOccurrence(
  first: Doc<"coachAppointmentOccurrences"> | null,
  second: Doc<"coachAppointmentOccurrences"> | null,
) {
  if (!first) return second;
  if (!second) return first;
  return first.startAt >= second.startAt ? first : second;
}

function earlierOccurrence(
  first: Doc<"coachAppointmentOccurrences"> | null,
  second: Doc<"coachAppointmentOccurrences"> | null,
) {
  if (!first) return second;
  if (!second) return first;
  return first.startAt <= second.startAt ? first : second;
}

export async function activeCoachOccurrence(
  ctx: ReadCtx,
  learningProfileId: Id<"learningProfiles">,
  now: number,
) {
  const [scheduled, attended] = await Promise.all([
    ctx.db.query("coachAppointmentOccurrences")
      .withIndex("by_learningProfileId_and_status_and_startAt", (q) => q
        .eq("learningProfileId", learningProfileId)
        .eq("status", "scheduled")
        .lte("startAt", now))
      .order("desc")
      .first(),
    ctx.db.query("coachAppointmentOccurrences")
      .withIndex("by_learningProfileId_and_status_and_startAt", (q) => q
        .eq("learningProfileId", learningProfileId)
        .eq("status", "attended")
        .lte("startAt", now))
      .order("desc")
      .first(),
  ]);
  const occurrence = laterOccurrence(scheduled, attended);
  return occurrence && now < occurrence.endAt ? occurrence : null;
}

export async function nextCoachOccurrence(
  ctx: ReadCtx,
  learningProfileId: Id<"learningProfiles">,
  now: number,
) {
  return await ctx.db.query("coachAppointmentOccurrences")
    .withIndex("by_learningProfileId_and_status_and_startAt", (q) => q
      .eq("learningProfileId", learningProfileId)
      .eq("status", "scheduled")
      .gt("startAt", now))
    .order("asc")
    .first();
}

export async function nextCoachWindow(
  ctx: ReadCtx,
  learningProfileId: Id<"learningProfiles">,
  now: number,
) {
  const upcoming = await ctx.db.query("coachAppointmentOccurrences")
    .withIndex("by_learningProfileId_and_status_and_startAt", (q) => q
      .eq("learningProfileId", learningProfileId)
      .eq("status", "scheduled")
      .gt("startAt", now))
    .order("asc")
    .take(5);
  const first = upcoming[0] ?? null;
  if (!first) return null;

  let endAt = first.endAt;
  for (const occurrence of upcoming.slice(1)) {
    if (occurrence.startAt !== endAt) break;
    endAt = occurrence.endAt;
  }
  return { occurrence: first, startAt: first.startAt, endAt };
}

export async function coachOccurrenceForRange(
  ctx: ReadCtx,
  learningProfileId: Id<"learningProfiles">,
  startAt: number,
  endAt: number,
) {
  const [scheduled, attended] = await Promise.all([
    ctx.db.query("coachAppointmentOccurrences")
      .withIndex("by_learningProfileId_and_status_and_startAt", (q) => q
        .eq("learningProfileId", learningProfileId)
        .eq("status", "scheduled")
        .gte("startAt", startAt)
        .lt("startAt", endAt))
      .order("asc")
      .first(),
    ctx.db.query("coachAppointmentOccurrences")
      .withIndex("by_learningProfileId_and_status_and_startAt", (q) => q
        .eq("learningProfileId", learningProfileId)
        .eq("status", "attended")
        .gte("startAt", startAt)
        .lt("startAt", endAt))
      .order("asc")
      .first(),
  ]);
  return earlierOccurrence(scheduled, attended);
}
