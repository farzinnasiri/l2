import { useColorScheme } from 'react-native';

/** The system light or dark preference. */
export function useSystemColorScheme() {
  return useColorScheme();
}
