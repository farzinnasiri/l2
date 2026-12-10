import {
  CalendarDate,
  CalendarDateTime,
} from "@internationalized/date";


function padded(value: number) {
  return String(value).padStart(2, "0");
}

export function assertTimeZone(timeZone: string) {
  try {
    new Intl.DateTimeFormat("en", { timeZone }).format(0);
  } catch {
    throw new Error("Choose a valid timezone");
  }
  return timeZone;
}

export function localDateAt(timestamp: number, timeZone: string) {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(timestamp));
  } catch {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(timestamp));
  }
}

export function localMinuteAt(timestamp: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(timestamp);
  const hour = Number(parts.find((part) => part.type === "hour")?.value ?? 0);
  const minute = Number(parts.find((part) => part.type === "minute")?.value ?? 0);
  return hour * 60 + minute;
}

export function calendarDate(localDate: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(localDate);
  if (!match) throw new Error("Invalid local date");
  return new CalendarDate(Number(match[1]), Number(match[2]), Number(match[3]));
}

export function localDateString(date: CalendarDate) {
  return `${date.year}-${padded(date.month)}-${padded(date.day)}`;
}

export function addLocalDays(localDate: string, days: number) {
  return localDateString(calendarDate(localDate).add({ days }));
}

export function instantForLocal(
  localDate: string,
  startMinute: number,
  timeZone: string,
) {
  const date = calendarDate(localDate);
  const hour = Math.floor(startMinute / 60);
  const minute = startMinute % 60;
  return new CalendarDateTime(date.year, date.month, date.day, hour, minute)
    .toDate(timeZone, "compatible")
    .getTime();
}

export function nextLocalMidnight(timestamp: number, timeZone: string) {
  const next = addLocalDays(localDateAt(timestamp, timeZone), 1);
  return instantForLocal(next, 0, timeZone);
}

export function isoWeekday(localDate: string) {
  const date = calendarDate(localDate);
  const day = new Date(Date.UTC(date.year, date.month - 1, date.day)).getUTCDay();
  return day === 0 ? 7 : day;
}

export function localDateRange(startLocalDate: string, days: number) {
  return Array.from({ length: days }, (_, index) =>
    addLocalDays(startLocalDate, index));
}

export function recentLocalDates(now: number, timeZone: string, count: number) {
  return Array.from({ length: count }, (_, index) =>
    localDateAt(now - (count - 1 - index) * 86_400_000, timeZone));
}

export function localDaysBetween(fromLocalDate: string, toLocalDate: string) {
  const utc = (localDate: string) => {
    const date = calendarDate(localDate);
    return Date.UTC(date.year, date.month - 1, date.day);
  };
  return Math.round((utc(toLocalDate) - utc(fromLocalDate)) / 86_400_000);
}
