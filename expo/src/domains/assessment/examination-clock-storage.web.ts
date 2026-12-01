export function readClock(key: string) {
  const storage = globalThis.localStorage;
  const saved = storage?.getItem(key);
  if (saved != null) return saved;
  const seconds = storage?.getItem(key.replace("l2-examination-active-ms:", "l2-examination-active-seconds:"));
  const milliseconds = Number(seconds) * 1000;
  return seconds != null && Number.isFinite(milliseconds) && milliseconds >= 0 ? String(milliseconds) : undefined;
}

export function writeClock(key: string, value: string) {
  globalThis.localStorage?.setItem(key, value);
}
