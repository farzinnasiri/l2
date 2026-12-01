import * as SecureStore from 'expo-secure-store';

const key = 'l2.native-sso-destination';

export function rememberNativeSsoDestination(destination: string) {
  return SecureStore.setItemAsync(key, destination);
}

export function readNativeSsoDestination() {
  return SecureStore.getItemAsync(key);
}

export function clearNativeSsoDestination() {
  return SecureStore.deleteItemAsync(key).catch(() => {});
}
