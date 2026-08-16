import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx } from "../../_generated/server";
import { liveLearningPlanActivities } from "./activities";
import { learningActivityAvailability } from "./availability";

async function planForCoachAppointment(
  ctx: MutationCtx,
  appointmentId: Id<"coachAppointmentOccurrences">,
) {
  const link = await ctx.db
    .query("learningPlanAppointments")
    .withIndex("by_appointmentOccurrenceId", (q) =>
      q.eq("appointmentOccurrenceId", appointmentId),
    )
    .unique();
  if (link) return await ctx.db.get(link.planId);

  // Older plans stored only the appointment id. Keep that persistence detail
  // inside Learning Plan while those records remain readable.
  return await ctx.db
    .query("masteryPlans")
    .withIndex("by_appointmentOccurrenceId", (q) =>
      q.eq("appointmentOccurrenceId", appointmentId),
    )
    .unique();
}

async function setCoachWindowActivitiesBlocked(
  ctx: MutationCtx,
  plan: Doc<"masteryPlans">,
  blocked: boolean,
  now: number,
) {
  const activities = await liveLearningPlanActivities(ctx, plan._id);
  for (const activity of activities) {
    if (learningActivityAvailability(activity) !== "coach_window") continue;
    if (blocked ? activity.status !== "pending" : activity.status !== "blocked") continue;
    await ctx.db.patch(activity._id, {
      status: blocked ? "blocked" : "pending",
      updatedAt: now,
    });
  }
}

export async function setLearningPlanAppointmentAvailability(
  ctx: MutationCtx,
  appointmentId: Id<"coachAppointmentOccurrences">,
  available: boolean,
  now: number,
) {
  const plan = await planForCoachAppointment(ctx, appointmentId);
  if (!plan) return false;
  await setCoachWindowActivitiesBlocked(ctx, plan, !available, now);
  return true;
}

export async function reconcileMissedCoachAppointment(
  ctx: MutationCtx,
  appointment: Doc<"coachAppointmentOccurrences">,
  now: number,
) {
  const plan = await planForCoachAppointment(ctx, appointment._id);
  if (!plan) return false;

  const links = await ctx.db
    .query("learningPlanAppointments")
    .withIndex("by_learningProfileId_and_localDate", (q) => q
      .eq("learningProfileId", appointment.learningProfileId)
      .eq("localDate", appointment.localDate))
    .take(12);
  const linkedAppointments = await Promise.all(
    links
      .filter((candidate) => candidate.planId === plan._id)
      .map((candidate) => ctx.db.get(candidate.appointmentOccurrenceId)),
  );
  const anotherCoachWindowRemains = linkedAppointments.some((candidate) =>
    candidate
    && candidate._id !== appointment._id
    && (candidate.status === "scheduled" || candidate.status === "attended")
    && candidate.endAt > now,
  );
  if (anotherCoachWindowRemains) return false;

  await setCoachWindowActivitiesBlocked(ctx, plan, true, now);
  return true;
}
