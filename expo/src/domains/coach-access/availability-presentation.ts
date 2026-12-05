import type { CoachAccessView } from "@backend/domains/coach_access/model";

function localDateParts(timestamp: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(timestamp));
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function dayDistance(from: number, to: number, timeZone: string) {
  const fromDate = localDateParts(from, timeZone);
  const toDate = localDateParts(to, timeZone);
  const fromUtc = Date.parse(`${fromDate}T00:00:00Z`);
  const toUtc = Date.parse(`${toDate}T00:00:00Z`);
  return Math.round((toUtc - fromUtc) / 86_400_000);
}

function timeRange(startAt: number, endAt: number, timeZone: string) {
  const formatter = new Intl.DateTimeFormat(undefined, {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
  });
  return `${formatter.format(new Date(startAt))}–${formatter.format(new Date(endAt))}`;
}

export function coachAvailabilitySpeech(availability: CoachAccessView) {
  if (availability.accessMode === "unrestricted") {
    return "I’m here whenever you need me.";
  }

  if (availability.activeAppointment) {
    return `I’m fully here with you until ${new Intl.DateTimeFormat(undefined, {
      timeZone: availability.timeZone,
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(availability.activeAppointment.endAt))}.`;
  }

  if (availability.scheduleRequired) {
    return "Choose our times, and I’ll keep them open for you.";
  }

  const nextWindow = availability.nextAvailabilityWindow;
  if (!nextWindow) return "I’m resting for now. We’ll meet again soon.";

  const range = timeRange(nextWindow.startAt, nextWindow.endAt, availability.timeZone);
  const distance = dayDistance(
    availability.presentationNow,
    nextWindow.startAt,
    availability.timeZone,
  );
  if (distance === 0) return `I’m resting. I’ll be fully here today, ${range}.`;
  if (distance === 1) return `I’m resting. I’ll be fully here tomorrow, ${range}.`;

  const weekday = new Intl.DateTimeFormat(undefined, {
    timeZone: availability.timeZone,
    weekday: "long",
  }).format(new Date(nextWindow.startAt));
  return `I’m resting. I’ll be fully here ${weekday}, ${range}.`;
}

export function coachAvailabilityHint(availability: CoachAccessView | undefined) {
  if (!availability) return "Checking L2’s availability…";

  if (availability.activeAppointment) {
    const end = new Intl.DateTimeFormat(undefined, {
      timeZone: availability.activeAppointment.timeZone,
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(availability.activeAppointment.endAt));
    return `L2 is available until ${end}.`;
  }

  if (availability.accessMode === "unrestricted") return "L2 is available.";
  if (availability.scheduleRequired) return "Set L2’s availability.";

  const nextWindow = availability.nextAvailabilityWindow;
  if (!nextWindow) return "L2 is off right now.";

  const range = timeRange(nextWindow.startAt, nextWindow.endAt, availability.timeZone);
  const distance = dayDistance(availability.presentationNow, nextWindow.startAt, availability.timeZone);
  if (distance === 0) return `L2 is off right now. Available today, ${range}.`;
  if (distance === 1) return `L2 is off right now. Available tomorrow, ${range}.`;

  const weekday = new Intl.DateTimeFormat(undefined, {
    timeZone: availability.timeZone,
    weekday: "long",
  }).format(new Date(nextWindow.startAt));
  return `L2 is off right now. Available ${weekday}, ${range}.`;
}

/**
 * "5:00 PM" today, "tomorrow 5:00 PM", otherwise "Friday 5:00 PM". The day is
 * always named when the session is not today.
 */
export function formatNextSessionStart(startAt: number, now = Date.now(), timeZone?: string) {
  const zone = timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  const time = new Intl.DateTimeFormat(undefined, { timeZone: zone, hour: "numeric", minute: "2-digit" }).format(new Date(startAt));
  const distance = dayDistance(now, startAt, zone);
  if (distance === 0) return `today ${time}`;
  if (distance === 1) return `tomorrow ${time}`;
  const weekday = new Intl.DateTimeFormat(undefined, { timeZone: zone, weekday: "long" }).format(new Date(startAt));
  return `${weekday} ${time}`;
}
