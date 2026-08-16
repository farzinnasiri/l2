import type { Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";

type ReadCtx = QueryCtx | MutationCtx;

export async function coachAppointmentHistory(
  ctx: ReadCtx,
  learningProfileId: Id<"learningProfiles">,
  input: { sinceAt: number; now: number },
) {
  const [schedule, recent, upcoming] = await Promise.all([
    ctx.db
      .query("coachSchedules")
      .withIndex("by_learningProfileId", (q) =>
        q.eq("learningProfileId", learningProfileId))
      .unique(),
    ctx.db
      .query("coachAppointmentOccurrences")
      .withIndex("by_learningProfileId_and_startAt", (q) => q
        .eq("learningProfileId", learningProfileId)
        .gte("startAt", input.sinceAt)
        .lte("startAt", input.now))
      .order("desc")
      .take(8),
    ctx.db
      .query("coachAppointmentOccurrences")
      .withIndex("by_learningProfileId_and_startAt", (q) => q
        .eq("learningProfileId", learningProfileId)
        .gt("startAt", input.now))
      .order("asc")
      .take(8),
  ]);
  const observed = recent
    .filter((appointment) => appointment.status !== "superseded")
    .map((appointment) => ({
      id: appointment._id,
      startAt: appointment.startAt,
      endAt: appointment.endAt,
      status: appointment.status,
      cancelledAt: appointment.cancelledAt,
    }));
  const current = observed.find((appointment) =>
    (appointment.status === "scheduled" || appointment.status === "attended")
    && appointment.startAt <= input.now
    && input.now < appointment.endAt);
  const next = upcoming.find((appointment) => appointment.status === "scheduled");
  return {
    timeZone: schedule?.timeZone ?? "UTC",
    recent: observed,
    currentAppointmentId: current?.id,
    nextAppointmentAt: next?.startAt,
  };
}
