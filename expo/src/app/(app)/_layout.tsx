import { useQuery } from 'convex/react';
import { Redirect, Stack, usePathname, useGlobalSearchParams } from 'expo-router';
import { Platform, View } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { FEATURES } from '@l2/constants/features';
import { SurfaceCoachHost } from '@/domains/coaching/surface-coach';
import { ExposureFeedbackProvider } from '@/domains/learning-plan/exposure-feedback';
import { api } from '@backend/_generated/api';
import { Waiting, useColors } from '@/components/ui';
import { AccountGate } from '@/shell/account-gate';
import { AppFrame } from '@/shell/app-frame';
import { useL2 } from '@/shell/l2-provider';
import { appDestination } from '@/shell/return-destination';

// Deep links into a pushed screen keep the tabs underneath, so back always
// lands somewhere.
export const unstable_settings = { anchor: '(tabs)' };

const edgeToEdgeTop = (name: string, params: Record<string, unknown> | undefined) =>
  (name === 'reading/[id]' && params?.kind === 'lab') || (name === 'assessment' && Boolean(params?.id));

function LearningRoutes() {
  const { learningProfileId, profile } = useL2();
  const path = usePathname();
  const params = useGlobalSearchParams();
  const p = useColors();
  const gate = useQuery(api.domains.learning_profile.preparation_interface.getGate,
    learningProfileId && profile?.setupStatus === 'completed' ? { learningProfileId } : 'skip');

  const coachParams = path === '/home' || path === '/chat' ? { ...params, coachSessionId: params.coachSessionId ?? params.sessionId } : params;
  const destination = String(appDestination(path, coachParams));
  if (profile?.setupStatus !== 'completed') return <Redirect href={{ pathname: '/onboarding', params: { destination } }} />;
  if (gate === undefined) return <Waiting label="Opening your Learning Profile…" />;
  if (gate && !gate.welcomeCompleted) return <Redirect href={{ pathname: '/welcome', params: { destination } }} />;

  return (
    <View style={{ flex: 1, backgroundColor: p.background }}>
      <ExposureFeedbackProvider>
        <AppFrame>
          <Stack
            screenOptions={{ headerShown: false, contentStyle: { backgroundColor: p.background } }}
            screenLayout={({ route, children }) => {
              // Tab screens sit above the tab bar, which owns the bottom inset.
              const edges: Edge[] = route.name === '(tabs)' ? ['top']
                : edgeToEdgeTop(route.name, route.params as Record<string, unknown> | undefined) ? ['bottom'] : ['top', 'bottom'];
              return <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: p.background }}>{children}</SafeAreaView>;
            }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="chat" />
            <Stack.Screen name="term/[id]" />
            <Stack.Screen name="reading/[id]" />
            <Stack.Screen name="practice" />
            <Stack.Screen name="assessment" />
            <Stack.Screen name="life" options={{ gestureEnabled: false }} />
            <Stack.Screen name="catch-up" />
            <Stack.Screen name="settings" options={{ presentation: Platform.OS === 'web' ? 'card' : 'modal' }} />
          </Stack>
        </AppFrame>
        {FEATURES.OMNIPRESENT_COACH_AI_ENABLED && <SurfaceCoachHost />}
      </ExposureFeedbackProvider>
    </View>
  );
}

export default function AppLayout() {
  return <AccountGate><LearningRoutes /></AccountGate>;
}
