import { useQuery } from 'convex/react';
import { Redirect, Stack, usePathname, useGlobalSearchParams } from 'expo-router';
import { Platform, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FEATURES } from '@l2/constants/features';
import { shouldShowFloatingDock } from '@l2/shell/navigation-visibility';
import { SurfaceCoachHost } from '@/domains/coaching/surface-coach';
import { ExposureFeedbackProvider } from '@/domains/learning-plan/exposure-feedback';
import { api } from '@backend/_generated/api';
import { Waiting, useColors } from '@/components/ui';
import { AccountGate } from '@/shell/account-gate';
import { useL2 } from '@/shell/l2-provider';
import { NavigationDock } from '@/shell/navigation-dock';
import { appDestination } from '@/shell/return-destination';
import { dockHeight, uiLayout } from '@/theme/layout';

function LearningRoutes() {
  const { learningProfileId, profile } = useL2();
  const path = usePathname();
  const params = useGlobalSearchParams();
  const p = useColors();
  const { width } = useWindowDimensions();
  const overlayDock = path === '/feed' || path === '/library';
  const coachDock = path === '/home' || path === '/chat';
  const reserveDockSpace = Platform.OS === 'web' && coachDock;
  const reader = path === '/reading' || path.startsWith('/reading/');
  const showDock = !reader && params.readingFocus !== '1'
    && shouldShowFloatingDock({ pathname: path, authLoading: false, signedIn: true });
  const dockBottom = width >= 640 ? uiLayout.dockBottomWide : uiLayout.dockBottom;
  const gate = useQuery(api.domains.learning_profile.preparation_interface.getGate,
    learningProfileId && profile?.setupStatus === 'completed' ? { learningProfileId } : 'skip');
  const unread = useQuery(api.domains.reading.interface.unreadCount,
    showDock && learningProfileId && profile?.setupStatus === 'completed' && gate !== undefined && (!gate || gate.welcomeCompleted)
      ? { learningProfileId } : 'skip') ?? 0;

  const coachParams = coachDock ? { ...params, coachSessionId: params.coachSessionId ?? params.sessionId } : params;
  const destination = String(appDestination(path, coachParams));
  if (profile?.setupStatus !== 'completed') return <Redirect href={{ pathname: '/onboarding', params: { destination } }} />;
  if (gate === undefined) return <Waiting label="Opening your Learning Profile…" />;
  if (gate && !gate.welcomeCompleted) return <Redirect href={{ pathname: '/welcome', params: { destination } }} />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: p.background }}
      edges={(path.startsWith('/reading/') && params.kind === 'lab') || (path === '/assessment' && params.id) ? ['bottom'] : ['top', 'bottom']}>
      <View style={{ flex: 1 }}><ExposureFeedbackProvider>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: p.background } }}>
          <Stack.Screen name="reading/[id]" options={params.kind === 'lab' ? {} : {
            presentation: 'transparentModal', animation: 'none', contentStyle: { backgroundColor: 'transparent' },
          }} />
        </Stack>
        {/* Coach layouts reserve room for the composer above the viewport-fixed dock. */}
        {showDock && reserveDockSpace && <View style={{ height: dockHeight + dockBottom }} pointerEvents="none" />}
        {showDock && <NavigationDock path={path} unread={unread} bottom={dockBottom} floating={overlayDock || reserveDockSpace} />}
        {FEATURES.OMNIPRESENT_COACH_AI_ENABLED && <SurfaceCoachHost />}
      </ExposureFeedbackProvider></View>
    </SafeAreaView>
  );
}

export default function AppLayout() {
  return <AccountGate><LearningRoutes /></AccountGate>;
}
