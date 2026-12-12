import { Image } from 'expo-image';
import { usePathname, type Href } from 'expo-router';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react-native';
import type { ReactNode } from 'react';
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
import { useCoachDock } from './coach-dock';
import { CoachDockBar } from '@/domains/coaching/coach-dock-bar';
import { AccountMenu } from './account-menu';
import { SidebarHistory } from './sidebar-history';
import { LanguageProfileSwitcher } from '@/domains/learning-profile/language-profile-switcher';
import { setSidebarCollapsed, useSidebarCollapsed } from './sidebar-state';

const mark = require('../../assets/brand/l2-face-smile-transparent.svg');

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

export function WebTabBar({ active }: { active: TabName }) {
  const colors = useColors();
  const { bottom } = useSafeAreaInsets();
  const dock = useCoachDock();
  return (
    <View style={[styles.barRow, { paddingBottom: Math.max(bottom, space.sm), backgroundColor: colors.background }]}>
      {dock.coach && <View style={styles.dock}><CoachDockBar dock={dock} /></View>}
      <View accessibilityRole="navigation" accessibilityLabel="Main" style={[styles.bar, blur, {
        backgroundColor: colors.card + 'f2', borderColor: colors.border,
        boxShadow: colors.dark ? '0 10px 30px #00000066' : '0 10px 30px #1118271f',
      } as ViewStyle]}>
        {tabs.map(({ name, href, label, Icon }) => {
          const selected = name === active;
          const ink = selected ? colors.accent : colors.text;
          return <NavLink key={name} name={name} href={href} selected={selected}
            style={[styles.barItem, selected && { backgroundColor: colors.accentSoft }]}
            label={label}>
            <Icon size={22} color={ink} strokeWidth={selected ? 2.25 : 1.75} aria-hidden />
            <Label color={ink} style={styles.barLabel}>{label}</Label>
          </NavLink>;
        })}
      </View>
    </View>
  );
}

export function WebSidebar({ canExpand }: { canExpand: boolean }) {
  const colors = useColors();
  const path = usePathname();
  const active = tabForPath(path);
  const collapsed = useSidebarCollapsed();
  const expanded = canExpand && !collapsed;
  const reduceMotion = useReducedMotion();
  const glide = reduceMotion ? undefined : {
    transitionProperty: 'width', transitionDuration: `${duration.surface}ms`, transitionTimingFunction: webEasing.sheet,
  } as ViewStyle;
  const Toggle = expanded ? PanelLeftClose : PanelLeftOpen;
  return (
    <View style={styles.sidebarSlot}>
      <View accessibilityRole="navigation" accessibilityLabel="Main" style={[styles.sidebar, {
        width: expanded ? uiLayout.sidebarWidth : uiLayout.railWidth, borderColor: colors.border, backgroundColor: colors.card,
        boxShadow: colors.dark ? '0 8px 24px #00000059' : '0 8px 24px #1118270f',
      } as ViewStyle, glide]}>
        <View style={[styles.sidebarContents, !expanded && styles.railContents]}>
          <View style={[styles.brand, !canExpand && styles.brandRail]}>
            {canExpand && <Pressable {...navItem} accessibilityRole="button" aria-expanded={expanded}
              accessibilityLabel={expanded ? 'Collapse sidebar' : 'Expand sidebar'} onPress={() => setSidebarCollapsed(expanded)}
              style={[styles.toggle, { color: colors.text } as ViewStyle]}>
              <Toggle size={20} color={colors.text} aria-hidden />
            </Pressable>}
            {(expanded || !canExpand) && <Image source={mark} style={styles.mark} alt="" accessible={false} />}
            {expanded && <Label style={styles.brandLabel}>L2</Label>}
          </View>
          {tabs.map(({ name, href, label, Icon }) => {
            const selected = name === active;
            const ink = selected ? colors.accent : colors.text;
            return <NavLink key={name} name={name} href={href} selected={selected}
              label={label}
              style={[styles.item, !expanded && styles.itemRail, selected && { backgroundColor: colors.accentSoft }]}>
              <Icon size={20} color={ink} strokeWidth={selected ? 2.25 : 1.75} aria-hidden />
              <Label color={ink} numberOfLines={1} style={expanded ? styles.itemLabel : styles.railLabel}>{label}</Label>
            </NavLink>;
          })}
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

const railContentWidth = uiLayout.railWidth - 2 * (space.sm + StyleSheet.hairlineWidth);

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
  railContents: { width: railContentWidth },
  brand: { height: 48, flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: space.sm },
  brandRail: { justifyContent: 'center' },
  mark: { width: 30, height: 30 },
  brandLabel: { ...type.heading },
  toggle: { width: uiLayout.iconTarget, height: uiLayout.iconTarget, marginLeft: (railContentWidth - uiLayout.iconTarget) / 2,
    borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', cursor: 'pointer' } as ViewStyle,
  item: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.md,
    borderRadius: radius.md, cursor: 'pointer' } as ViewStyle,
  itemRail: { flexDirection: 'column', justifyContent: 'center', gap: space.xxs, paddingHorizontal: 0, paddingVertical: space.sm },
  itemLabel: { ...type.label, fontSize: 14, flex: 1 },
  railLabel: { ...type.micro, fontSize: 10, lineHeight: 12 },
});
