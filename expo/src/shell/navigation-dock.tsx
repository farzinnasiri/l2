import { Link } from 'expo-router';
import { FEATURES } from '@l2/constants/features';
import { BookOpen, Home, Library } from 'lucide-react-native';
import { Platform, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, withTiming, ZoomIn } from 'react-native-reanimated';
import { Label } from '@/components/ui';
import { useColors } from '@/theme/appearance';
import { uiLayout } from '@/theme/layout';
import { motionTiming } from '@/theme/motion';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { startHomeCompanionFlight } from './home-companion-flight';

const destinations = [
  ...(FEATURES.DAILY_DELIVERY_ENABLED ? [{ href: '/feed', name: 'Read', Icon: BookOpen } as const] : []),
  { href: '/home', name: FEATURES.DAILY_DELIVERY_ENABLED ? 'Home' : 'L2', Icon: Home },
  { href: '/library', name: 'Library', Icon: Library },
] as const;

const step = uiLayout.dockButton + uiLayout.dockGap;
// Expo Router supplies onClick on web. Pressable replaces it with its own handler.
const DockTab = Platform.OS === 'web' ? View : Pressable;

export function NavigationDock({ path, unread, bottom, floating }: {
  path: string;
  unread: number;
  bottom: number;
  floating: boolean;
}) {
  const p = useColors();
  const play = useInteractionSound();
  const selectedPath = path.startsWith('/reading/') ? (FEATURES.DAILY_DELIVERY_ENABLED ? '/feed' : '/library')
    : path.startsWith('/term/') || (!FEATURES.DAILY_DELIVERY_ENABLED && path === '/practice') ? '/library'
      : path === '/chat' || path === '/practice' ? '/home' : path;
  const selectedIndex = destinations.findIndex(({ href }) => href === selectedPath);
  const indicator = useAnimatedStyle(() => ({
    transform: [{ translateX: withTiming(selectedIndex * step, motionTiming('ui')) }],
  }), [selectedIndex]);
  const badgeEntrance = ZoomIn.duration(180).reduceMotion(ReduceMotion.System);
  return (
    <View pointerEvents="box-none" style={floating ? [styles.layer, webFixed, { bottom }] : { marginBottom: bottom }}>
      <View accessibilityRole="navigation" accessibilityLabel="Main" style={[
        styles.dock, blur, { backgroundColor: p.card + 'f2', borderColor: p.border },
      ]}>
        {selectedIndex >= 0 && <Animated.View pointerEvents="none" importantForAccessibility="no" style={[styles.indicator, { backgroundColor: p.accent }, indicator]} />}
        {destinations.map(({ href, name, Icon }, index) => {
          const selected = index === selectedIndex;
          const badge = href === '/feed' ? unread : 0;
          return (
            <Link key={href} href={href} asChild onPress={() => {
              if (href !== path) play('navigation.tab');
              if (href !== '/home' && (path === '/home' || path === '/chat')) startHomeCompanionFlight();
            }}>
              <DockTab accessibilityLabel={badge ? `${name}, ${badge} unread` : name} aria-current={selected ? 'page' : undefined}
                {...(Platform.OS === 'web' ? { dataSet: { l2DockTab: '' } } : {})} style={styles.tab}>
                <Icon size={24} color={selected ? p.onAccent : p.muted} aria-hidden />
                {badge > 0 && <Animated.View entering={badgeEntrance} accessible={false}
                  style={[styles.badge, { backgroundColor: p.notification, boxShadow: `0 0 0 2px ${p.card}` }]}>
                  <Label color={p.onNotification} style={styles.badgeText}>{badge > 99 ? '99+' : badge}</Label>
                </Animated.View>}
              </DockTab>
            </Link>
          );
        })}
      </View>
    </View>
  );
}

const webFixed = Platform.OS === 'web' ? { position: 'fixed' as unknown as 'absolute' } : undefined;
const blur = Platform.OS === 'web' ? { backdropFilter: 'blur(12px)' } as ViewStyle : undefined;
const styles = StyleSheet.create({
  layer: { position: 'absolute', left: 0, right: 0, zIndex: 40 },
  dock: {
    flexDirection: 'row', alignSelf: 'center', gap: uiLayout.dockGap, borderWidth: 1, borderRadius: 40, padding: uiLayout.dockPadding,
    boxShadow: '0 10px 25px -5px #1118271c, 0 0 0 1px #1118270d',
  },
  badge: {
    position: 'absolute', top: -4, right: -4, height: 18, minWidth: 18, paddingHorizontal: 4,
    borderRadius: 9, alignItems: 'center', justifyContent: 'center',
  },
  badgeText: { fontFamily: 'Inter-Bold', fontSize: 10, lineHeight: 16 },
  tab: { width: uiLayout.dockButton, height: uiLayout.dockButton, alignItems: 'center', justifyContent: 'center', borderRadius: 28 },
  indicator: { position: 'absolute', top: uiLayout.dockPadding, left: uiLayout.dockPadding, width: uiLayout.dockButton, height: uiLayout.dockButton, borderRadius: 28 },
});
