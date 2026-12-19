import { ClerkProvider } from '@clerk/expo';
import { tokenCache } from '@clerk/expo/token-cache';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { Inter_900Black } from '@expo-google-fonts/inter/900Black';
import { useFonts } from 'expo-font';
import { ConvexProviderWithAuth, ConvexReactClient } from 'convex/react';
import { Stack, usePathname } from 'expo-router';
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router/react-navigation';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { KeyboardProvider } from '@/platform/keyboard/keyboard';
import { useRevealAfterHydration } from '@/theme/reveal';
import { Label, Screen, Waiting, useColors } from '@/components/ui';
import { ClerkConnectionContext, useClerkForConvex } from '@/platform/convex/clerk-auth';
import { L2Provider } from '@/shell/l2-provider';
import { useInstallableWebApp } from '@/platform/browser/service-worker';
import { ClientObservability } from '@/platform/observability/client-observability';
import '@/platform/notifications/push';

const url = process.env.EXPO_PUBLIC_CONVEX_URL;
const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY;
const convex = url ? new ConvexReactClient(url) : null;

function Navigation() {
  const p = useColors();
  const base = p.dark ? DarkTheme : DefaultTheme;
  return (
    <ThemeProvider value={{
      ...base,
      colors: {
        ...base.colors, primary: p.accent, background: p.background,
        card: p.card, text: p.text, border: p.border,
      },
    }}>
      <StatusBar style={p.dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: p.background }, statusBarStyle: p.dark ? 'light' : 'dark' }} />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  useInstallableWebApp();
  useRevealAfterHydration();
  const path = usePathname();
  const [retryCount, setRetryCount] = useState(0);
  const [loaded, fontError] = useFonts({ Inter: Inter_400Regular, 'Inter-Regular': Inter_400Regular, 'Inter-Medium': Inter_500Medium, 'Inter-SemiBold': Inter_600SemiBold, 'Inter-Bold': Inter_700Bold, 'Inter-Black': Inter_900Black });
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider><KeyboardProvider>
        {!convex || !publishableKey ? (
          <Screen title="Connect L2"><Label>Set the Expo public Clerk key and Convex URL in .env.local.</Label></Screen>
        ) : (
          <ClerkProvider publishableKey={publishableKey} tokenCache={tokenCache}
            signInUrl="/sign-in" signUpUrl="/sign-up">
            {Platform.OS === 'web' && path === '/' ? <Navigation /> : !loaded && !fontError ? <Waiting /> : (
              <ClerkConnectionContext.Provider value={{ retryCount, retry: () => setRetryCount(count => count + 1) }}>
                <ConvexProviderWithAuth client={convex} useAuth={useClerkForConvex}>
                  <L2Provider><ClientObservability /><Navigation /></L2Provider>
                </ConvexProviderWithAuth>
              </ClerkConnectionContext.Provider>
            )}
          </ClerkProvider>
        )}
      </KeyboardProvider></SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
