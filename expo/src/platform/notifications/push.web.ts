export type PushPermission = 'granted' | 'denied' | 'undetermined' | 'unavailable';

export const pushAvailable = false;

export async function pushPermission(): Promise<PushPermission> {
  return 'unavailable';
}

export async function askForPush(): Promise<PushPermission> {
  return 'unavailable';
}

export function openPushSettings() {}

export async function pushToken() {
  return null;
}

export function usePushNotifications() {}

export async function enablePush(): Promise<PushPermission> {
  return 'unavailable';
}
