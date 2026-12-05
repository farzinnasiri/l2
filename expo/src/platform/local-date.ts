export type LocalDateContext = {
  timeZone: string;
  localDate: string;
};

export function localDateContext(date = new Date()): LocalDateContext {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return {
    timeZone,
    localDate: `${values.year}-${values.month}-${values.day}`,
  };
}
