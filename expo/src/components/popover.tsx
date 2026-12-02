import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type ComponentRef } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { useColors } from '@/theme/appearance';
import { duration, easing } from '@/theme/motion';
import { radius, space } from '@/theme/tokens';
import { SheetHeader } from './sheet-chrome';
import type { SheetProps } from './sheet-types';

const GUTTER = space.lg;

/**
 * A small surface next to the control that opened it. It scales from the
 * control's edge (never from the center) and leaves faster than it arrives.
 */
export function Popover({
  open, title, onClose, onClosed, children, anchor, anchorWidth = 232, compact = false, heading, closeLabel,
  focusClose, focusTarget, dismissible = true, sound = true, soundVolume = 1, bodyStyle, headerStyle,
}: SheetProps & { anchor: NonNullable<SheetProps['anchor']> }) {
  const p = useColors();
  const { width, height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const play = useInteractionSound();
  const [visible, setVisible] = useState(open);
  const progress = useSharedValue(0);
  const closeControl = useRef<ComponentRef<typeof Pressable>>(null);
  const panel = useRef<ComponentRef<typeof View>>(null);
  const previousFocus = useRef<HTMLElement | null>(null);

  const panelWidth = Math.max(0, Math.min(anchorWidth, width - 2 * GUTTER));
  const gap = anchor.align === 'center' ? 12 : 6;
  const above = Math.max(0, anchor.y - gap - top - GUTTER);
  const below = Math.max(0, height - anchor.y - anchor.height - gap - bottom - GUTTER);
  const placeAbove = anchor.placement === 'above' ? above >= (compact ? 60 : 124) : below < 180 && above > below;
  const position: ViewStyle = {
    position: 'absolute',
    width: panelWidth,
    left: Math.max(GUTTER, Math.min(
      anchor.x + (anchor.align === 'start' ? 0 : (anchor.width - panelWidth) * (anchor.align === 'center' ? 0.5 : 1)),
      width - panelWidth - GUTTER,
    )),
    ...(placeAbove ? { bottom: height - anchor.y + gap } : { top: Math.max(top, anchor.y + anchor.height + gap) }),
    maxHeight: Math.max(44, placeAbove ? above : below),
    transformOrigin: `${anchor.align === 'start' ? 'left' : anchor.align === 'end' ? 'right' : 'center'} ${placeAbove ? 'bottom' : 'top'}`,
  };

  const playCue = useEffectEvent((opening: boolean) => { if (sound) play(opening ? 'overlay.open' : 'overlay.close', soundVolume); });
  useEffect(() => {
    if (open) playCue(true);
    else if (progress.get() > 0) playCue(false);
  }, [open, progress]);

  useEffect(() => {
    if (!open && !visible) return;
    if (open && !visible) { setVisible(true); return; }
    const finish = (finished?: boolean) => {
      'worklet';
      if (finished && !open) scheduleOnRN(setVisible, false);
    };
    progress.set(withTiming(open ? 1 : 0, { duration: open ? duration.fast : duration.press, easing: easing.out }, finish));
  }, [open, progress, visible]);

  const wasVisible = useRef(false);
  const notifyClosed = useEffectEvent(() => onClosed?.());
  useEffect(() => {
    if (open && visible) wasVisible.current = true;
    if (!open && !visible && wasVisible.current) { wasVisible.current = false; notifyClosed(); }
  }, [open, visible]);

  // Browser focus: move into the popover, and return to the trigger after it leaves.
  useLayoutEffect(() => {
    if (Platform.OS !== 'web') return;
    if (open && document.activeElement instanceof HTMLElement && !previousFocus.current) previousFocus.current = document.activeElement;
    if (!visible && !open) {
      const origin = previousFocus.current;
      previousFocus.current = null;
      if (origin) requestAnimationFrame(() => {
        if (origin.isConnected && (document.activeElement === document.body || document.activeElement === origin)) origin.focus({ preventScroll: true });
      });
    }
  }, [open, visible]);
  useEffect(() => {
    if (Platform.OS !== 'web' || !open || !visible) return;
    const frame = requestAnimationFrame(() => {
      const target = focusTarget?.current ?? (focusClose ? closeControl.current : panel.current);
      if (target instanceof HTMLElement) target.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [focusClose, focusTarget, open, visible]);

  const style = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ scale: reduced ? 1 : 0.96 + progress.get() * 0.04 }],
  }));
  const dismiss = () => { if (open && dismissible) onClose(); };

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={dismiss} statusBarTranslucent navigationBarTranslucent
      accessibilityLabel={title}>
      <Pressable accessible={false} tabIndex={-1} style={[StyleSheet.absoluteFill, webOutline]} onPress={dismiss} />
      <Animated.View ref={panel} accessibilityViewIsModal tabIndex={Platform.OS === 'web' ? -1 : undefined}
        style={[styles.panel, webOutline, compact && styles.compact, position, { backgroundColor: p.card, borderColor: p.border }, style]}>
        {!compact && <SheetHeader title={title} heading={heading} dismissible={dismissible} closeLabel={closeLabel}
          onClose={dismiss} style={headerStyle} closeRef={closeControl} />}
        <ScrollView style={styles.scroll} keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.body, compact && styles.compactBody, bodyStyle]}>
          {children}
        </ScrollView>
      </Animated.View>
    </Modal>
  );
}

const webOutline = Platform.OS === 'web' ? { outlineStyle: 'none', outlineWidth: 0 } as unknown as ViewStyle : undefined;

const styles = StyleSheet.create({
  panel: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, overflow: 'hidden', boxShadow: '0 12px 32px #1118272b, 0 2px 6px #1118271a' },
  compact: { borderRadius: radius.xl },
  scroll: { flexGrow: 0, flexShrink: 1 },
  body: { paddingHorizontal: space.lg, paddingTop: space.xs, paddingBottom: space.sm, gap: space.md },
  compactBody: { padding: space.xs, gap: 0 },
});
