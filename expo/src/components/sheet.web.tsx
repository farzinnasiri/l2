import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type ComponentRef } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions, type ViewStyle } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import Animated, { interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { useColors } from '@/theme/appearance';
import { duration, easing, project, rubberband, spring } from '@/theme/motion';
import { breakpoints, radius, space } from '@/theme/tokens';
import { uiLayout } from '@/theme/layout';
import { useContentInset } from '@/shell/sidebar-state';
import { Popover } from './popover';
import { SheetFooter, SheetHeader, sheetBody } from './sheet-chrome';
import type { SheetProps } from './sheet-types';

export type { SheetAnchor, SheetProps } from './sheet-types';

/**
 * Browsers: a bottom sheet at phone widths that follows the finger and leaves
 * with the flick's velocity, and a centered dialog in wider windows.
 */
export function Sheet(props: SheetProps) {
  const {
    open, title, onClose, onClosed, children, variant = 'content', maxWidth, anchor, heading, closeLabel, focusClose, focusTarget,
    dismissible = true, sound = variant !== 'workspace', soundVolume = 1, bodyStyle, headerStyle, footer, footerStyle,
  } = props;
  const p = useColors();
  const { width, height } = useWindowDimensions();
  const contentInset = useContentInset();
  const { top, bottom } = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const play = useInteractionSound();
  const centered = variant === 'dialog' || (variant === 'adaptive' && width >= breakpoints.wide);
  const workspace = variant === 'workspace';
  const [visible, setVisible] = useState(open);
  const progress = useSharedValue(0);
  const drag = useSharedValue(0);
  const closeControl = useRef<ComponentRef<typeof Pressable>>(null);
  const panel = useRef<ComponentRef<typeof View>>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const panelHeight = useRef(height);

  useLayoutEffect(() => {
    if (anchor) return;
    if (open && document.activeElement instanceof HTMLElement && !previousFocus.current) previousFocus.current = document.activeElement;
    if (!visible && !open) {
      const origin = previousFocus.current;
      previousFocus.current = null;
      if (origin) requestAnimationFrame(() => {
        if (origin.isConnected && (document.activeElement === document.body || document.activeElement === origin)) origin.focus({ preventScroll: true });
      });
    }
  }, [anchor, open, visible]);
  useEffect(() => {
    if (anchor || !open || !visible) return;
    const frame = requestAnimationFrame(() => {
      const target = focusTarget?.current ?? (focusClose ? closeControl.current : panel.current);
      if (target instanceof HTMLElement) target.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [anchor, focusClose, focusTarget, open, visible]);

  const wasVisible = useRef(false);
  const notifyClosed = useEffectEvent(() => onClosed?.());
  useEffect(() => {
    if (anchor) return;
    if (open && visible) wasVisible.current = true;
    if (!open && !visible && wasVisible.current) { wasVisible.current = false; notifyClosed(); }
  }, [anchor, open, visible]);

  const playCue = useEffectEvent((opening: boolean) => { if (sound && !anchor) play(opening ? 'overlay.open' : 'overlay.close', soundVolume); });
  useEffect(() => {
    if (open) playCue(true);
    else if (progress.get() > 0) playCue(false);
  }, [open, progress]);

  useEffect(() => {
    if (anchor || (!open && !visible)) return;
    if (open && !visible) { setVisible(true); return; }
    const finish = (finished?: boolean) => {
      'worklet';
      if (finished && !open) scheduleOnRN(setVisible, false);
    };
    if (open) drag.set(0);
    if (centered || reduced) {
      progress.set(withTiming(open ? 1 : 0, { duration: open ? duration.ui : duration.fast, easing: easing.out }, finish));
    } else if (open) {
      progress.set(withSpring(1, spring.sheet, finish));
    } else {
      // A flick-dismiss already moved the sheet; finish from where it is, without overshoot.
      progress.set(withSpring(0, { ...spring.sheet, dampingRatio: 1, overshootClamping: true }, finish));
    }
  }, [anchor, centered, drag, open, progress, reduced, visible]);

  const pan = usePanGesture({
    enabled: !anchor && open && dismissible && !centered,
    activeOffsetY: [-8, 8],
    failOffsetX: [-14, 14],
    maxPointers: 1,
    onUpdate: ({ translationY }) => {
      'worklet';
      drag.set(translationY >= 0 ? translationY : rubberband(translationY, panelHeight.current));
    },
    onDeactivate: ({ canceled, velocityY }) => {
      'worklet';
      if (!canceled && drag.get() + project(velocityY) > panelHeight.current * 0.35) {
        scheduleOnRN(onClose);
      } else {
        drag.set(withSpring(0, { ...spring.snap, velocity: velocityY }));
      }
    },
  });

  const scrim = useAnimatedStyle(() => ({
    opacity: centered ? progress.get() : progress.get() * interpolate(drag.get(), [0, panelHeight.current], [1, 0.4], 'clamp'),
  }));
  const surface = useAnimatedStyle(() => centered || reduced ? {
    opacity: progress.get(),
    transform: [{ translateY: 0 }, { scale: reduced ? 1 : 0.97 + progress.get() * 0.03 }],
  } : {
    opacity: 1,
    transform: [{ translateY: Math.max(drag.get(), 0) + (1 - progress.get()) * panelHeight.current }, { scale: 1 }],
  });

  if (anchor) return <Popover {...props} anchor={anchor} />;

  const dismiss = () => { if (open && dismissible) onClose(); };
  return (
    <Modal visible={visible} {...{ dataSet: { l2Sheet: '' } }} transparent animationType="none" onRequestClose={dismiss} accessibilityLabel={title}>
      <GestureHandlerRootView style={[styles.frame, centered && styles.centered, { paddingTop: top + (workspace ? 48 : 16) },
        centered && { paddingLeft: space.lg + contentInset }]}>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.scrim, scrim]} />
        <Pressable accessible={false} tabIndex={-1} style={[StyleSheet.absoluteFill, outline]} onPress={dismiss} />
        <Animated.View ref={panel} accessibilityViewIsModal tabIndex={-1} role="dialog" aria-modal aria-label={title}
          onLayout={event => { panelHeight.current = Math.max(1, event.nativeEvent.layout.height); }}
          style={[styles.sheet, outline, centered ? styles.dialog : styles.bottom, workspace && !centered && styles.workspace,
            { backgroundColor: p.background, borderColor: p.border }, maxWidth !== undefined && { maxWidth }, surface]}>
          <GestureDetector gesture={pan} touchAction="none">
            <View collapsable={false}>
              {!centered && <View style={[styles.grabber, grab]}><View style={[styles.handle, { backgroundColor: p.muted }]} /></View>}
              <SheetHeader title={title} heading={heading} dismissible={dismissible} closeLabel={closeLabel} onClose={dismiss}
                style={headerStyle} closeRef={closeControl} />
            </View>
          </GestureDetector>
          <ScrollView style={workspace ? styles.fill : styles.scroll} keyboardShouldPersistTaps="handled"
            contentContainerStyle={[sheetBody.body, workspace && sheetBody.workspace, { paddingBottom: 18 + (centered || footer ? 0 : bottom) }, bodyStyle]}>
            {children}
          </ScrollView>
          {!!footer && <SheetFooter style={footerStyle} bottomInset={centered ? 0 : bottom}>{footer}</SheetFooter>}
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const grab = { cursor: 'grab' } as unknown as ViewStyle;
const outline = { outlineStyle: 'none', outlineWidth: 0, overscrollBehavior: 'contain' } as unknown as ViewStyle;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  frame: { flex: 1, justifyContent: 'flex-end' },
  centered: { justifyContent: 'center', padding: space.lg },
  scrim: { backgroundColor: '#00000066' },
  sheet: { width: '100%', maxWidth: uiLayout.sheetWidth, alignSelf: 'center', borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  bottom: { maxHeight: '94%', borderBottomWidth: 0, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet },
  workspace: { flex: 1, maxWidth: '100%' },
  dialog: { maxHeight: '88%', borderRadius: radius.xl, boxShadow: '0 24px 64px #0000002e, 0 4px 12px #0000001a' },
  grabber: { height: 20, alignItems: 'center', justifyContent: 'center' },
  handle: { width: 36, height: 5, borderRadius: radius.pill, opacity: 0.3 },
  scroll: { flexGrow: 0, flexShrink: 1 },
});
