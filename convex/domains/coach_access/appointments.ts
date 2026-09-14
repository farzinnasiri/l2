import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import { addLocalDays, instantForLocal } from "../../platform/time/local_calendar";

type ReadCtx = QueryCtx | MutationCtx;

function laterAppointment(
  first: Doc<"coachAppointmentOccurrences"> | null,
  second: Doc<"coachAppointmentOccurrences"> | null,
) {
  if (!first) return second;
  if (!second) return first;
  return first.startAt >= second.startAt ? first : second;
}

function earlierAppointment(
  first: Doc<"coachAppointmentOccurrences"> | null,
  second: Doc<"coachAppointmentOccurrences"> | null,
) {
  if (!first) return second;
  if (!second) return first;
  return first.startAt <= second.startAt ? first : second;
}

export async function activeCoachAppointment(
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
  const appointment = laterAppointment(scheduled, attended);
  return appointment && now < appointment.endAt ? appointment : null;
}

export async function markCoachAppointmentArrival(
  ctx: MutationCtx,
  appointmentId: Id<"coachAppointmentOccurrences">,
  learningProfileId: Id<"learningProfiles">,
  now: number,
) {
  const appointment = await ctx.db.get(appointmentId);
  if (
    !appointment
    || appointment.learningProfileId !== learningProfileId
    || (appointment.status !== "scheduled" && appointment.status !== "attended")
    || appointment.startAt > now
    || appointment.endAt <= now
  ) return null;
  if (!appointment.arrivedAt) {
    await ctx.db.patch(appointment._id, {
      status: "attended",
      arrivedAt: now,
      updatedAt: now,
    });
  }
  return appointment;
}

export async function nextCoachAppointment(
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

export async function nextAvailabilityWindow(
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
  for (const appointment of upcoming.slice(1)) {
    if (appointment.startAt !== endAt) break;
    endAt = appointment.endAt;
  }
  return { appointment: first, startAt: first.startAt, endAt };
}

export async function coachAppointmentForRange(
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
  return earlierAppointment(scheduled, attended);
}

export async function coachAppointmentForLocalDate(
  ctx: ReadCtx,
  learningProfileId: Id<"learningProfiles">,
  localDate: string,
  timeZone: string,
) {
  const startAt = instantForLocal(localDate, 0, timeZone);
  const endAt = instantForLocal(addLocalDays(localDate, 1), 0, timeZone);
  return await coachAppointmentForRange(ctx, learningProfileId, startAt, endAt);
}
