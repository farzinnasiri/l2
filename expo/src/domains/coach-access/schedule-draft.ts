import { Moon, MoonStar, Sun, SunMedium, Sunrise, Sunset } from "lucide-react";
import type { CoachScheduleDraft } from "@backend/domains/coach_access/model";

export type ScheduleDesignerAllowance = {
  minDays: number;
  maxDays: number;
  slotDurationMinutes: number;
  maxSlotsPerDay: number;
  allowAllDay: boolean;
  customTimeIncrementMinutes: number;
  offeredStartMinutes: number[];
  reminderOffsetsMinutes: number[];
};

export type DaySchedule = {
  slotIds: string[];
  allDay: boolean;
  customStarts?: Record<string, number>;
};

export type ScheduleDraft = Record<number, DaySchedule>;

export type DayPart = {
  id: string;
  label: string;
  shortLabel: string;
  sentenceLabel: string;
  startMinute: number;
  icon: typeof Sunrise;
};

export const DAYS = [
  { value: 1, short: "Mon", narrow: "M", label: "Monday" },
  { value: 2, short: "Tue", narrow: "T", label: "Tuesday" },
  { value: 3, short: "Wed", narrow: "W", label: "Wednesday" },
  { value: 4, short: "Thu", narrow: "T", label: "Thursday" },
  { value: 5, short: "Fri", narrow: "F", label: "Friday" },
  { value: 6, short: "Sat", narrow: "S", label: "Saturday" },
  { value: 7, short: "Sun", narrow: "S", label: "Sunday" },
] as const;

const DEFAULT_DAY_PARTS: DayPart[] = [
  { id: "am", label: "Morning", shortLabel: "AM", sentenceLabel: "in the morning", startMinute: 8 * 60, icon: Sunrise },
  { id: "noon", label: "Noon", shortLabel: "Noon", sentenceLabel: "around noon", startMinute: 11 * 60, icon: SunMedium },
  { id: "pm", label: "Afternoon", shortLabel: "PM", sentenceLabel: "in the afternoon", startMinute: 14 * 60, icon: Sun },
  { id: "eve", label: "Evening", shortLabel: "Eve", sentenceLabel: "in the evening", startMinute: 17 * 60, icon: Sunset },
  { id: "late", label: "Late", shortLabel: "Late", sentenceLabel: "late at night", startMinute: 20 * 60, icon: MoonStar },
  { id: "night", label: "Late night", shortLabel: "Night", sentenceLabel: "after 11 PM", startMinute: 23 * 60, icon: Moon },
];

export const SUGGESTED_DAYS: Record<number, number[]> = {
  2: [2, 4],
  3: [1, 3, 5],
  4: [1, 2, 4, 5],
  5: [1, 2, 3, 4, 5],
  6: [1, 2, 3, 4, 5, 6],
  7: [1, 2, 3, 4, 5, 6, 7],
};

export const COMMITMENT_LEVELS = {
  2: { emoji: "🌱", coachLine: "I’ll make those two days count.", color: "oklch(0.56 0.15 155)" },
  3: { emoji: "✦", coachLine: "Three days. I’ll keep it steady with you.", color: "oklch(0.55 0.18 252)" },
  4: { emoji: "⚡", coachLine: "Four days—I’ll keep the momentum going.", color: "oklch(0.58 0.18 285)" },
  5: { emoji: "🔥", coachLine: "Five days. I’ll be ready for you.", color: "oklch(0.68 0.17 55)" },
  6: { emoji: "🔥", coachLine: "Six days? I’ll keep up.", color: "oklch(0.64 0.19 45)" },
  7: { emoji: "🔥", coachLine: "Every day? I’m in.", color: "oklch(0.58 0.2 25)" },
} as const;

export const FRONTEND_PREVIEW_ALLOWANCE: ScheduleDesignerAllowance = {
  minDays: 2,
  maxDays: 7,
  slotDurationMinutes: 180,
  maxSlotsPerDay: 2,
  allowAllDay: true,
  customTimeIncrementMinutes: 30,
  offeredStartMinutes: DEFAULT_DAY_PARTS.map((part) => part.startMinute),
  reminderOffsetsMinutes: [15, 30, 60],
};

export function dayPartsForAllowance(allowance: ScheduleDesignerAllowance): DayPart[] {
  return allowance.offeredStartMinutes.map((startMinute, index) => ({
    ...DEFAULT_DAY_PARTS[index],
    startMinute,
  }));
}

export function scheduleFromSlots(slotIds: string[], allDay = false): DaySchedule {
  return { slotIds, allDay };
}

export function createDefaultSchedule(daysPerWeek: number): ScheduleDraft {
  return Object.fromEntries(
    SUGGESTED_DAYS[daysPerWeek].map((day) => [day, scheduleFromSlots(["eve"])]),
  );
}

export function scheduleWithDayCount(
  current: ScheduleDraft,
  daysPerWeek: number,
): ScheduleDraft {
  return Object.fromEntries(
    SUGGESTED_DAYS[daysPerWeek].map((weekday) => [
      weekday,
      current[weekday] ?? scheduleFromSlots(["eve"]),
    ]),
  );
}

export function toggleSchedulePart(input: {
  schedule: ScheduleDraft;
  weekday: number;
  partId: string;
  daysPerWeek: number;
  allowance: ScheduleDesignerAllowance;
}) {
  const existing = input.schedule[input.weekday];
  const ids = selectedSlotIds(existing);
  if (!existing && Object.keys(input.schedule).length >= input.daysPerWeek) {
    return { schedule: input.schedule, changed: false, removedDay: false };
  }

  let schedule: ScheduleDraft;
  let removedDay = false;
  if (ids.includes(input.partId)) {
    const nextIds = ids.filter((id) => id !== input.partId);
    if (nextIds.length === 0) {
      schedule = { ...input.schedule };
      delete schedule[input.weekday];
      removedDay = true;
    } else {
      const remainingStarts = { ...existing.customStarts };
      delete remainingStarts[input.partId];
      schedule = {
        ...input.schedule,
        [input.weekday]: {
          ...existing,
          slotIds: nextIds,
          customStarts: remainingStarts,
        },
      };
    }
  } else if (input.allowance.maxSlotsPerDay === 1) {
    schedule = {
      ...input.schedule,
      [input.weekday]: scheduleFromSlots([input.partId]),
    };
  } else {
    if (ids.length >= input.allowance.maxSlotsPerDay) {
      return { schedule: input.schedule, changed: false, removedDay: false };
    }
    schedule = {
      ...input.schedule,
      [input.weekday]: {
        ...scheduleFromSlots([...ids, input.partId]),
        customStarts: existing?.customStarts,
      },
    };
  }
  return { schedule, changed: true, removedDay };
}

export function toggleScheduleAllDay(input: {
  schedule: ScheduleDraft;
  weekday: number;
  daysPerWeek: number;
}) {
  const existing = input.schedule[input.weekday];
  if (!existing && Object.keys(input.schedule).length >= input.daysPerWeek) {
    return input.schedule;
  }
  return {
    ...input.schedule,
    [input.weekday]: existing?.allDay
      ? scheduleFromSlots(["eve"])
      : scheduleFromSlots([], true),
  };
}

export function selectedSlotIds(schedule: DaySchedule | undefined) {
  return schedule && !schedule.allDay ? schedule.slotIds : [];
}

export function readableTime(minutes: number) {
  if (minutes === 24 * 60) return "midnight";
  const normalized = minutes % (24 * 60);
  const date = new Date(2000, 0, 1, Math.floor(normalized / 60), normalized % 60);
  return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(date);
}

export function inputTime(minutes: number) {
  const normalized = minutes % (24 * 60);
  return `${String(Math.floor(normalized / 60)).padStart(2, "0")}:${String(normalized % 60).padStart(2, "0")}`;
}

export function minutesFromInput(value: string) {
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

export function formatRange(startMinute: number, durationMinutes: number) {
  const endMinute = startMinute + durationMinutes;
  return `${readableTime(startMinute)}–${readableTime(endMinute)}${endMinute > 24 * 60 ? " next day" : ""}`;
}

function compactTime(minutes: number) {
  const normalized = minutes % (12 * 60);
  const hour = Math.floor(normalized / 60) || 12;
  const minute = normalized % 60;
  return minute === 0 ? `${hour}` : `${hour}:${String(minute).padStart(2, "0")}`;
}

export function compactRange(startMinute: number, durationMinutes: number) {
  return `${compactTime(startMinute)}–${compactTime(startMinute + durationMinutes)}`;
}

export function scheduleSummary(schedule: DaySchedule, allowance: ScheduleDesignerAllowance) {
  if (schedule.allDay) return ["All offered times"];
  return dayPartsForAllowance(allowance)
    .filter((part) => schedule.slotIds.includes(part.id))
    .map((part) => `${part.label} · ${formatRange(schedule.customStarts?.[part.id] ?? part.startMinute, allowance.slotDurationMinutes)}`);
}

export type CoachSchedulePresentation = {
  dayPhrase: string;
  durationPhrase: string;
  timePhrase: string;
  coachLine: string;
  selectedDayCount: number;
  complete: boolean;
};

export function deriveCoachSchedulePresentation(
  daysPerWeek: number,
  schedule: ScheduleDraft,
  allowance: ScheduleDesignerAllowance,
): CoachSchedulePresentation {
  const selectedSchedules = DAYS.flatMap((day) => schedule[day.value] ? [schedule[day.value]] : []);
  const selectedDayCount = selectedSchedules.length;
  const ordinaryPartIds = selectedSchedules.flatMap((daySchedule) => selectedSlotIds(daySchedule));
  const allOffered = selectedSchedules.length > 0 && selectedSchedules.every(
    (daySchedule) => daySchedule.allDay,
  );
  const onePart = ordinaryPartIds.length > 0 && ordinaryPartIds.every((partId) => partId === ordinaryPartIds[0])
    ? dayPartsForAllowance(allowance).find((part) => part.id === ordinaryPartIds[0])
    : undefined;

  return {
    dayPhrase: daysPerWeek === 7 ? "every day" : `${daysPerWeek} days a week`,
    durationPhrase: `${allowance.slotDurationMinutes / 60} hours each time`,
    timePhrase: allOffered
      ? "throughout the day"
      : onePart
        ? `usually ${onePart.sentenceLabel}`
        : "at the times you choose",
    coachLine: COMMITMENT_LEVELS[daysPerWeek as keyof typeof COMMITMENT_LEVELS].coachLine,
    selectedDayCount,
    complete: selectedDayCount === daysPerWeek,
  };
}

export function scheduleDraftFromCoachDraft(
  draft: CoachScheduleDraft,
  allowance: ScheduleDesignerAllowance,
): ScheduleDraft {
  const parts = dayPartsForAllowance(allowance);
  const slotsByDay = new Map<number, number[]>();
  for (const slot of draft.weeklySlots) {
    const starts = slotsByDay.get(slot.weekday) ?? [];
    starts.push(slot.startMinute);
    slotsByDay.set(slot.weekday, starts);
  }

  return Object.fromEntries([...slotsByDay.entries()].map(([weekday, starts]) => {
    const sortedStarts = [...starts].sort((a, b) => a - b);
    const allDay = allowance.allowAllDay
      && sortedStarts.length === parts.length
      && parts.every((part) => sortedStarts.includes(part.startMinute));
    if (allDay) return [weekday, scheduleFromSlots([], true)];

    const availableParts = [...parts];
    const customStarts: Record<string, number> = {};
    const slotIds = sortedStarts.map((startMinute) => {
      availableParts.sort((a, b) => (
        Math.abs(a.startMinute - startMinute) - Math.abs(b.startMinute - startMinute)
      ));
      const part = availableParts.shift()!;
      if (part.startMinute !== startMinute) customStarts[part.id] = startMinute;
      return part.id;
    });
    return [weekday, {
      ...scheduleFromSlots(slotIds),
      ...(Object.keys(customStarts).length > 0 ? { customStarts } : {}),
    }];
  }));
}

export function coachDraftFromScheduleDraft(
  schedule: ScheduleDraft,
  allowance: ScheduleDesignerAllowance,
  options: Pick<CoachScheduleDraft, "timeZone" | "notificationsEnabled" | "reminderOffsetMinutes">,
): CoachScheduleDraft {
  const parts = dayPartsForAllowance(allowance);
  const weeklySlots = DAYS.flatMap((day) => {
    const daySchedule = schedule[day.value];
    if (!daySchedule) return [];
    const selectedParts = daySchedule.allDay
      ? parts
      : parts.filter((part) => daySchedule.slotIds.includes(part.id));
    return selectedParts.map((part) => ({
      weekday: day.value,
      startMinute: daySchedule.customStarts?.[part.id] ?? part.startMinute,
    }));
  }).sort((a, b) => a.weekday - b.weekday || a.startMinute - b.startMinute);
  return { ...options, weeklySlots };
}

export function daysInCoachDraft(draft: CoachScheduleDraft) {
  return new Set(draft.weeklySlots.map((slot) => slot.weekday)).size;
}
