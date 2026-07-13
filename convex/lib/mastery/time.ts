const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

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

export function validatedLocalDate(requested: string, timeZone: string, now: number) {
  const serverDate = localDateAt(now, timeZone);
  return DATE_RE.test(requested) && requested === serverDate ? requested : serverDate;
}

export function recentLocalDates(now: number, timeZone: string, count: number) {
  return Array.from({ length: count }, (_, index) => localDateAt(now - (count - 1 - index) * 86_400_000, timeZone));
}
