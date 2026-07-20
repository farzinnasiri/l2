import { ConvexError } from "convex/values";
import type { Doc } from "../../_generated/dataModel";
import type { MutationCtx } from "../../_generated/server";
import type { CoachPolicySettings, CoachScheduleDraft } from "../../../src/domains/coach-access/model";
import { coachScheduleAllowance } from "./policy";
import { addLocalDays, assertTimeZone, instantForLocal, isoWeekday, localDateAt, localDateRange } from "./time";

export function validateScheduleDraft(
  draft: CoachScheduleDraft,
  policy: CoachPolicySettings,
  unrestricted = false,
) {
  assertTimeZone(draft.timeZone);
  const allowance = coachScheduleAllowance(policy, unrestricted);
  const slots = [...draft.weeklySlots].sort((a, b) => a.weekday - b.weekday || a.startMinute - b.startMinute);
  const weekdays = new Set(slots.map((slot) => slot.weekday));
  if (weekdays.size < allowance.minDays || weekdays.size > allowance.maxDays) {
    throw new ConvexError(`Choose ${allowance.minDays} to ${allowance.maxDays} days`);
  }
  if (new Set(slots.map((slot) => `${slot.weekday}:${slot.startMinute}`)).size !== slots.length) {
    throw new ConvexError("Choose each coach time once");
  }
  for (const slot of slots) {
    if (!Number.isInteger(slot.weekday) || slot.weekday < 1 || slot.weekday > 7) throw new ConvexError("Coach weekday is invalid");
    if (!Number.isInteger(slot.startMinute) || slot.startMinute < 0 || slot.startMinute + allowance.slotDurationMinutes > 24 * 60) {
      throw new ConvexError("Coach time must fit within the selected day");
    }
    if (slot.startMinute % allowance.customTimeIncrementMinutes !== 0) throw new ConvexError("Coach time does not match the allowed increment");
  }
  for (const weekday of weekdays) {
    const daySlots = slots.filter((slot) => slot.weekday === weekday);
    if (daySlots.length > allowance.maxSlotsPerDay) {
      throw new ConvexError(`Choose up to ${allowance.maxSlotsPerDay} times per day`);
    }
    for (let index = 1; index < daySlots.length; index += 1) {
      if (daySlots[index - 1].startMinute + allowance.slotDurationMinutes > daySlots[index].startMinute) {
        throw new ConvexError("Coach times on the same day cannot overlap");
      }
    }
  }
  if (!allowance.reminderOffsetsMinutes.includes(draft.reminderOffsetMinutes)) {
    throw new ConvexError("Choose an available reminder time");
  }
  return { ...draft, weeklySlots: slots };
}

function recurrenceKey(localDate: string, startMinute: number) {
  return `${localDate}:${String(startMinute).padStart(4, "0")}`;
}

export async function materializeSchedule(
  ctx: MutationCtx,
  schedule: Doc<"coachSchedules">,
  policy: CoachPolicySettings,
  now = Date.now(),
  startLocalDateOverride?: string,
) {
  const startLocalDate = startLocalDateOverride ?? localDateAt(now, schedule.timeZone);
  const endLocalDate = addLocalDays(startLocalDate, policy.materializationHorizonDays - 1);
  const scheduledByDate = new Map<string, Doc<"coachAppointmentOccurrences">[]>();
  const scheduledBySource = new Map<string, Doc<"coachAppointmentOccurrences">>();
  const scheduledQuery = ctx.db.query("coachAppointmentOccurrences")
    .withIndex("by_scheduleId_and_source_and_status_and_sourceLocalDate", (q) => q
      .eq("scheduleId", schedule._id)
      .eq("source", "recurring")
      .eq("status", "scheduled")
      .gte("sourceLocalDate", startLocalDate)
      .lte("sourceLocalDate", endLocalDate));
  for await (const item of scheduledQuery) {
    const items = scheduledByDate.get(item.sourceLocalDate) ?? [];
    items.push(item);
    scheduledByDate.set(item.sourceLocalDate, items);
    scheduledBySource.set(recurrenceKey(item.sourceLocalDate, item.sourceStartMinute), item);
  }
  const exceptionBySource = new Map<string, Doc<"coachScheduleExceptions">>();
  const exceptionQuery = ctx.db.query("coachScheduleExceptions")
    .withIndex("by_scheduleId_and_status_and_sourceLocalDate", (q) => q
      .eq("scheduleId", schedule._id)
      .eq("status", "active")
      .gte("sourceLocalDate", startLocalDate)
      .lte("sourceLocalDate", endLocalDate));
  for await (const exception of exceptionQuery) {
    exceptionBySource.set(recurrenceKey(exception.sourceLocalDate, exception.sourceStartMinute), exception);
  }
  const slotsByWeekday = new Map<number, typeof schedule.weeklySlots>();
  for (const slot of schedule.weeklySlots) {
    const daySlots = slotsByWeekday.get(slot.weekday) ?? [];
    daySlots.push(slot);
    slotsByWeekday.set(slot.weekday, daySlots);
  }
  let inserted = 0;
  let updated = 0;

  for (const localDate of localDateRange(startLocalDate, policy.materializationHorizonDays)) {
    const daySlots = slotsByWeekday.get(isoWeekday(localDate)) ?? [];
    const desiredKeys = new Set(daySlots.map((slot) => recurrenceKey(localDate, slot.startMinute)));
    for (const current of scheduledByDate.get(localDate) ?? []) {
      const currentKey = recurrenceKey(current.sourceLocalDate, current.sourceStartMinute);
      if (!desiredKeys.has(currentKey) && current.status === "scheduled") {
        await ctx.db.patch(current._id, { status: "superseded", updatedAt: now });
        updated += 1;
      }
    }

    for (const slot of daySlots) {
      const key = recurrenceKey(localDate, slot.startMinute);
      const scheduled = scheduledBySource.get(key);
      const exception = exceptionBySource.get(key);
      const startAt = instantForLocal(localDate, slot.startMinute, schedule.timeZone);
      const endAt = startAt + policy.slotMinutes * 60_000;
      if (exception) {
        if (scheduled) {
          await ctx.db.patch(scheduled._id, { status: exception.kind === "cancel" ? "cancelled" : "superseded", exceptionId: exception._id, cancelledAt: exception.kind === "cancel" ? exception.updatedAt : undefined, updatedAt: now });
          updated += 1;
        }
        continue;
      }
      const current = scheduled ?? await ctx.db.query("coachAppointmentOccurrences")
        .withIndex("by_schedule_sourceDate_sourceStart_source", (q) => q
          .eq("scheduleId", schedule._id)
          .eq("sourceLocalDate", localDate)
          .eq("sourceStartMinute", slot.startMinute)
          .eq("source", "recurring"))
        .order("desc")
        .first();
      if (!current) {
        await ctx.db.insert("coachAppointmentOccurrences", {
          scheduleId: schedule._id,
          learningProfileId: schedule.learningProfileId,
          sourceLocalDate: localDate,
          sourceStartMinute: slot.startMinute,
          localDate,
          timeZone: schedule.timeZone,
          startAt,
          endAt,
          scheduleRevision: schedule.revision,
          source: "recurring",
          status: "scheduled",
          createdAt: now,
          updatedAt: now,
        });
        inserted += 1;
      } else if (current.status === "scheduled" || startAt > now) {
        const changed = current.startAt !== startAt
          || current.endAt !== endAt
          || current.localDate !== localDate
          || current.timeZone !== schedule.timeZone
          || current.scheduleRevision !== schedule.revision
          || current.status !== "scheduled"
          || current.exceptionId !== undefined;
        if (changed) {
          await ctx.db.patch(current._id, {
            startAt,
            endAt,
            sourceStartMinute: slot.startMinute,
            localDate,
            timeZone: schedule.timeZone,
            scheduleRevision: schedule.revision,
            status: "scheduled",
            exceptionId: undefined,
            cancelledAt: undefined,
            missedAt: undefined,
            updatedAt: now,
          });
          updated += 1;
        }
      }
    }
  }
  return { inserted, updated };
}
