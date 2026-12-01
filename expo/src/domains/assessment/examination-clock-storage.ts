import Storage from "expo-sqlite/kv-store";

export function readClock(key: string) {
  return Storage.getItemSync(key);
}

export function writeClock(key: string, value: string) {
  Storage.setItemSync(key, value);
}
