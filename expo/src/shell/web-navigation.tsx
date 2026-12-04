import { Image } from 'expo-image';
import { usePathname, type Href } from 'expo-router';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react-native';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useReducedMotion } from 'react-native-reanimated';
import { Pressable, StyleSheet, View, type GestureResponderEvent, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Label, useColors } from '@/components/ui';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { uiLayout } from '@/theme/layout';
import { radius, space, type } from '@/theme/tokens';
import { duration, webEasing } from '@/theme/motion';
import { startHomeCompanionFlight } from './home-companion-flight';
import { goToTab, tabForPath, tabs, type TabName } from './navigation';
import { useUnreadReadings } from './use-unread-readings';
import { useCoachDock } from './coach-dock';
import { CoachDockBar } from '@/domains/coaching/coach-dock-bar';
import { AccountMenu } from './account-menu';
import { SidebarHistory } from './sidebar-history';
import { LanguageProfileSwitcher } from '@/domains/learning-profile/language-profile-switcher';
import { setSidebarCollapsed, useSidebarCollapsed } from './sidebar-state';

const mark = require('../../../public/brand/l2-face-smile-transparent.svg');

/**
 * A real link (so it can open in a new tab) that navigates in place on a
 * plain click, returning to the existing tabs instead of stacking new ones.
 */
function NavLink({ name, href, label, selected, style, children }: {
  name: TabName; href: string; label: string; selected: boolean; style: StyleProp<ViewStyle>; children: ReactNode;
}) {
  const path = usePathname();
  const play = useInteractionSound();
  function press(event: GestureResponderEvent) {
    const native = event.nativeEvent as unknown as MouseEvent;
    if (native.metaKey || native.ctrlKey || native.shiftKey || native.button === 1) return;
    event.preventDefault();
    if (href === path) return;
    play('navigation.tab');
    if (name !== 'home' && (path === '/home' || path === '/chat')) startHomeCompanionFlight();
    goToTab(href as Href);
  }
  return <Pressable {...{ href }} {...navItem} accessibilityRole="link" accessibilityLabel={label}
    aria-current={selected ? 'page' : undefined} onPress={press} style={style}>{children}</Pressable>;
}

function Badge({ count, inline }: { count: number; inline?: boolean }) {
  const colors = useColors();
  if (!count) return null;
  return <View style={[styles.badge, inline ? styles.badgeInline : styles.badgeCorner,
    { backgroundColor: colors.notification, borderColor: colors.card }]}>
    <Label color={colors.onNotification} style={styles.badgeText}>{count > 99 ? '99+' : count}</Label>
  </View>;
}

/**
 * Phone-width browsers and installed PWAs: a floating pill above the bottom
 * edge, like the iOS 26 tab bar. It keeps its own row below the tab screens,
 * so no screen has to leave room for it.
 */
export function WebTabBar({ active }: { active: TabName }) {
  const colors = useColors();
  const { bottom } = useSafeAreaInsets();
  const unread = useUnreadReadings();
  const dock = useCoachDock();
  return (
    <View style={[styles.barRow, { paddingBottom: Math.max(bottom, space.sm), backgroundColor: colors.background }]}>
      {(dock.coach || dock.actions.length > 0) && <View style={styles.dock}><CoachDockBar dock={dock} /></View>}
      <View accessibilityRole="navigation" accessibilityLabel="Main" style={[styles.bar, blur, {
        backgroundColor: colors.card + 'f2', borderColor: colors.border,
        boxShadow: colors.dark ? '0 10px 30px #00000066' : '0 10px 30px #1118271f',
      } as ViewStyle]}>
        {tabs.map(({ name, href, label, Icon }) => {
          const selected = name === active;
          const ink = selected ? colors.accent : colors.text;
          return <NavLink key={name} name={name} href={href} selected={selected}
            style={[styles.barItem, selected && { backgroundColor: colors.accentSoft }]}
            label={name === 'feed' && unread ? `${label}, ${unread} unread` : label}>
            <View>
              <Icon size={22} color={ink} strokeWidth={selected ? 2.25 : 1.75} aria-hidden />
              {name === 'feed' && <Badge count={unread} />}
            </View>
            <Label color={ink} style={styles.barLabel}>{label}</Label>
          </NavLink>;
        })}
      </View>
    </View>
  );
}

/**
 * Wide browsers: a floating island beside every app screen. Desktop widths
 * show labels and can collapse to the icon rail; narrower wide windows always
 * use the rail. The learner's account sits at its foot.
 */
export function WebSidebar({ canExpand }: { canExpand: boolean }) {
  const colors = useColors();
  const path = usePathname();
  const active = tabForPath(path);
  const unread = useUnreadReadings();
  const collapsed = useSidebarCollapsed();
  const expanded = canExpand && !collapsed;
  const reduceMotion = useReducedMotion();
  // The width glides between rail and full sidebar; the contents switch layout at
  // the start and fade back in once there is room, so labels never squeeze mid-way.
  const [settling, setSettling] = useState(false);
  const previous = useRef(expanded);
  useEffect(() => {
    if (previous.current === expanded) return;
    previous.current = expanded;
    if (reduceMotion) return;
    setSettling(true);
    // A timer, not animation frames: frames pause in background tabs and would leave the labels hidden.
    const timer = setTimeout(() => setSettling(false), 32);
    return () => clearTimeout(timer);
  }, [expanded, reduceMotion]);
  const glide = reduceMotion ? undefined : {
    transitionProperty: 'width', transitionDuration: `${duration.surface}ms`, transitionTimingFunction: webEasing.sheet,
  } as ViewStyle;
  const reveal = (settling ? { opacity: 0, transitionDuration: '0ms' } : reduceMotion ? undefined : {
    opacity: 1, transitionProperty: 'opacity', transitionDuration: `${duration.fast}ms`,
    transitionDelay: `${duration.surface - duration.fast + 40}ms`, transitionTimingFunction: webEasing.out,
  }) as ViewStyle | undefined;
  const Toggle = expanded ? PanelLeftClose : PanelLeftOpen;
  const toggle = canExpand && <Pressable {...navItem} accessibilityRole="button"
    accessibilityLabel={expanded ? 'Collapse sidebar' : 'Expand sidebar'} onPress={() => setSidebarCollapsed(expanded)}
    style={[styles.toggle, !expanded && styles.toggleRail]}>
    <Toggle size={18} color={colors.muted} aria-hidden />
  </Pressable>;
  return (
    <View style={styles.sidebarSlot}>
      <View accessibilityRole="navigation" accessibilityLabel="Main" style={[styles.sidebar, {
        width: expanded ? uiLayout.sidebarWidth : uiLayout.railWidth, borderColor: colors.border, backgroundColor: colors.card,
        boxShadow: colors.dark ? '0 8px 24px #00000059' : '0 8px 24px #1118270f',
      } as ViewStyle, glide]}>
        <View style={[styles.sidebarContents, reveal]}>
        <View style={[styles.brand, !expanded && styles.brandRail]}>
          <Image source={mark} style={styles.mark} alt="" accessible={false} />
          {expanded && <Label style={styles.brandLabel}>L2</Label>}
          {expanded && toggle}
        </View>
        {!expanded && toggle}
        {tabs.map(({ name, href, label, Icon }) => {
          const selected = name === active;
          const ink = selected ? colors.accent : colors.text;
          return <NavLink key={name} name={name} href={href} selected={selected}
            label={name === 'feed' && unread ? `${label}, ${unread} unread` : label}
            style={[styles.item, !expanded && styles.itemRail, selected && { backgroundColor: colors.accentSoft }]}>
            <View>
              <Icon size={20} color={ink} strokeWidth={selected ? 2.25 : 1.75} aria-hidden />
              {!expanded && name === 'feed' && <Badge count={unread} />}
            </View>
            <Label color={ink} numberOfLines={1} style={expanded ? styles.itemLabel : styles.railLabel}>{label}</Label>
            {expanded && name === 'feed' && <Badge count={unread} inline />}
          </NavLink>;
        })}
        {/* Desktop keeps these out of every page header: they apply to the whole app. */}
        <View style={styles.sidebarTools}>
          <SidebarHistory expanded={expanded} />
          <LanguageProfileSwitcher appearance={expanded ? 'sidebar' : 'rail'} />
        </View>
        <View style={[styles.sidebarEnd, { borderColor: colors.border }]}>
          <AccountMenu expanded={expanded} />
        </View>
        </View>
      </View>
    </View>
  );
}

const navItem = { dataSet: { l2NavItem: '' } };
const blur = { backdropFilter: 'saturate(180%) blur(20px)' } as ViewStyle;

const styles = StyleSheet.create({
  barRow: { paddingHorizontal: space.lg, paddingTop: space.xs },
  dock: { flexDirection: 'row', marginBottom: space.sm },
  bar: { flexDirection: 'row', borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.pill, padding: space.xs },
  barItem: { flex: 1, minHeight: 54, alignItems: 'center', justifyContent: 'center', gap: space.xxs,
    borderRadius: radius.pill, cursor: 'pointer' } as ViewStyle,
  barLabel: { ...type.micro, fontSize: 10, lineHeight: 12 },
  sidebarSlot: { padding: space.md, paddingRight: 0 },
  sidebar: { flex: 1, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.xl, padding: space.sm, overflow: 'hidden' },
  sidebarContents: { flex: 1, gap: space.xxs },
  sidebarTools: { marginTop: 'auto', paddingBottom: space.xs, gap: space.xxs },
  sidebarEnd: { paddingTop: space.sm, borderTopWidth: StyleSheet.hairlineWidth },
  brand: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingLeft: space.sm, marginBottom: space.sm },
  brandRail: { justifyContent: 'center', paddingLeft: 0, marginBottom: 0 },
  mark: { width: 30, height: 30 },
  brandLabel: { ...type.heading, flex: 1 },
  toggle: { width: 36, height: 36, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', cursor: 'pointer' } as ViewStyle,
  toggleRail: { alignSelf: 'center', marginBottom: space.sm },
  item: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.md,
    borderRadius: radius.md, cursor: 'pointer' } as ViewStyle,
  itemRail: { flexDirection: 'column', justifyContent: 'center', gap: space.xxs, paddingHorizontal: 0, paddingVertical: space.sm },
  itemLabel: { ...type.label, fontSize: 14, flex: 1 },
  railLabel: { ...type.micro, fontSize: 10, lineHeight: 12 },
  badge: { minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  badgeCorner: { position: 'absolute', top: -5, right: -9, borderWidth: 2 },
  badgeInline: { borderWidth: 0 },
  badgeText: { ...type.micro, fontSize: 10, lineHeight: 14 },
});
