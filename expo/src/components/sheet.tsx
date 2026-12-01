import { X } from 'lucide-react-native';
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type ComponentRef, type ReactNode, type Ref, type RefObject } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import Animated, { ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { useColors } from '@/theme/appearance';
import { uiLayout } from '@/theme/layout';
import { motionTiming } from '@/theme/motion';
import { IconButton, Label } from './ui';

export type SheetAnchor = {
  x: number; y: number; width: number; height: number;
  align: 'start' | 'center' | 'end';
  placement?: 'above' | 'below';
};

type InlineWorkspace = {
  closed: SharedValue<number>;
  travel: number;
  interactive: boolean;
  canCatch: boolean;
  grabberRef: Ref<ComponentRef<typeof View>>;
  scrollRef: Ref<ComponentRef<typeof ScrollView>>;
};

export type SheetProps = {
  open: boolean;
  title: string;
  onClose: () => void;
  onClosed?: () => void;
  children: ReactNode;
  variant?: 'content' | 'workspace' | 'adaptive' | 'dialog';
  maxWidth?: number;
  anchor?: SheetAnchor;
  anchorWidth?: number;
  compact?: boolean;
  heading?: ReactNode;
  closeLabel?: string;
  focusClose?: boolean;
  focusTarget?: RefObject<{ focus: () => void } | null>;
  dismissible?: boolean;
  sound?: boolean;
  soundVolume?: number;
  bodyStyle?: StyleProp<ViewStyle>;
  headerStyle?: StyleProp<ViewStyle>;
  footer?: ReactNode;
  footerStyle?: StyleProp<ViewStyle>;
  inlineWorkspace?: InlineWorkspace;
};

export function Sheet({
  open, title, onClose, onClosed, children, variant = 'content', maxWidth, anchor, anchorWidth = 232, compact = false, heading, closeLabel, focusClose, focusTarget, dismissible = true, sound = variant !== 'workspace', soundVolume = 1, bodyStyle, headerStyle, footer, footerStyle, inlineWorkspace,
}: SheetProps) {
  const p = useColors();
  const { width, height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const anchored = anchor !== undefined;
  const compactPopover = compact && anchored;
  const centered = !anchored && (variant === 'dialog' || (variant === 'adaptive' && width >= 640));
  const webDialog = centered && variant === 'dialog' && Platform.OS === 'web';
  const panelWidth = Math.max(0, Math.min(anchorWidth, width - 2 * uiLayout.mobileGutter));
  const gap = anchor?.align === 'center' ? 12 : 4;
  const above = anchor ? Math.max(0, anchor.y - gap - top - uiLayout.mobileGutter) : 0;
  const below = anchor ? Math.max(0, height - anchor.y - anchor.height - gap - bottom - uiLayout.mobileGutter) : 0;
  const placeAbove = anchor?.placement === 'above' ? above >= (compactPopover ? 60 : 124) : below < 180 && above > below;
  const anchorStyle: ViewStyle | undefined = anchor && {
    position: 'absolute',
    width: panelWidth,
    left: Math.max(uiLayout.mobileGutter, Math.min(
      anchor.x + (anchor.align === 'start' ? 0 : (anchor.width - panelWidth) * (anchor.align === 'center' ? 0.5 : 1)),
      width - panelWidth - uiLayout.mobileGutter,
    )),
    ...(placeAbove ? { bottom: height - anchor.y + gap } : { top: Math.max(top, anchor.y + anchor.height + gap) }),
    maxHeight: Math.max(44, placeAbove ? above : below),
    transformOrigin: `${anchor.align === 'start' ? 'left' : anchor.align === 'end' ? 'right' : 'center'} ${placeAbove ? 'bottom' : 'top'}`,
  };
  const workspace = variant === 'workspace';
  const reducedMotion = useReducedMotion();
  const play = useInteractionSound();
  const [visible, setVisible] = useState(open);
  const closeControl = useRef<ComponentRef<typeof Pressable>>(null);
  const panelControl = useRef<ComponentRef<typeof View>>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (Platform.OS !== 'web' || inlineWorkspace) return;
    if (open && document.activeElement instanceof HTMLElement && !previousFocus.current) {
      previousFocus.current = document.activeElement;
    }
    if (!visible && !open) {
      const origin = previousFocus.current;
      previousFocus.current = null;
      if (origin) requestAnimationFrame(() => {
        if (origin.isConnected && (document.activeElement === document.body || document.activeElement === origin)) {
          origin.focus({ preventScroll: true });
        }
      });
    }
  }, [inlineWorkspace, open, visible]);
  useEffect(() => {
    if (Platform.OS !== 'web' || inlineWorkspace || !open || !visible) return;
    const frame = requestAnimationFrame(() => {
      const target = focusTarget?.current ?? (focusClose ? closeControl.current : panelControl.current);
      if (target instanceof HTMLElement) target.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [focusClose, focusTarget, inlineWorkspace, open, visible]);
  const wasVisible = useRef(false);
  const notifyClosed = useEffectEvent(() => onClosed?.());
  useEffect(() => {
    if (open && visible) wasVisible.current = true;
    if (!open && !visible && wasVisible.current) {
      wasVisible.current = false;
      notifyClosed();
    }
  }, [open, visible]);
  const progress = useSharedValue(0);
  const offset = useSharedValue(0);

  const playCue = useEffectEvent((opening: boolean) => {
    if (sound) play(opening ? 'overlay.open' : 'overlay.close', soundVolume);
  });
  useEffect(() => {
    if (open) playCue(true);
    else if (progress.get() > 0) playCue(false);
  }, [open, progress]);

  useEffect(() => {
    if (inlineWorkspace || (!open && !visible)) return;
    if (open && !visible) {
      setVisible(true);
      return;
    }
    const finish = (finished?: boolean) => {
      'worklet';
      if (finished && !open) scheduleOnRN(setVisible, false);
    };
    const next = open ? 1 : 0;
    if (workspace && !reducedMotion) {
      progress.set(withSpring(next, { mass: 0.8, stiffness: 320, damping: 32 }, finish));
    } else {
      const timing = motionTiming('surface', centered || anchored ? 'standard' : 'drawer');
      progress.set(withTiming(next, {
        ...timing,
        duration: reducedMotion ? 120 : anchored ? (open ? 180 : 120) : centered ? (open ? 200 : 150) : (open ? timing.duration : 200),
        reduceMotion: ReduceMotion.Never,
      }, finish));
    }
    if (open) offset.set(0);
  }, [anchored, centered, inlineWorkspace, offset, open, progress, reducedMotion, visible, workspace]);

  const backdrop = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const workspaceClosed = inlineWorkspace?.closed;
  const workspaceTravel = inlineWorkspace?.travel ?? 0;
  const panel = useAnimatedStyle(() => workspaceClosed ? {
    opacity: 1,
    transform: [{ translateY: workspaceClosed.get() * workspaceTravel }, { scale: 1 }],
  } : {
    opacity: reducedMotion || centered || anchored ? progress.get() : 1,
    transform: [
      { translateY: reducedMotion || centered || anchored ? 0 : offset.get() + (1 - progress.get()) * height },
      { scale: (centered || anchored) && !reducedMotion ? 0.95 + progress.get() * 0.05 : 1 },
    ],
  });
  const drag = usePanGesture({
    enabled: !inlineWorkspace && open && dismissible && !centered && !anchored,
    activeOffsetY: 8,
    failOffsetX: [-14, 14],
    maxPointers: 1,
    runOnJS: true,
    onUpdate: ({ translationY }) => { if (!reducedMotion) offset.set(Math.max(0, translationY)); },
    onDeactivate: ({ canceled, translationY, velocityY }) => {
      if (!canceled && (translationY >= 84 || (translationY >= 25 && velocityY >= 550))) {
        onClose();
      } else {
        offset.set(withTiming(0, motionTiming('surface', 'drawer')));
      }
    },
  });

  function dismiss() {
    if (open && dismissible) onClose();
  }

  const handle = !centered && !anchored && (
    <Pressable ref={inlineWorkspace?.grabberRef} accessible={workspace} tabIndex={workspace && (inlineWorkspace?.interactive ?? true) ? 0 : -1}
      accessibilityRole={workspace ? 'button' : undefined}
      accessibilityLabel={workspace ? closeLabel ?? `Close ${title}` : undefined}
      onPress={workspace ? dismiss : undefined} pointerEvents={inlineWorkspace?.canCatch ? 'auto' : undefined} style={[styles.grabber, inlineWorkspace && webGrabber]}>
      <View style={[styles.handle, { backgroundColor: p.muted, opacity: 0.26 }]} />
    </Pressable>
  );

  const content = <>
    {!compactPopover && <View style={[styles.header, Boolean(heading) && styles.customHeader, headerStyle]}>
      <View style={styles.heading}>{heading ?? <Label variant="heading">{title}</Label>}</View>
      {dismissible
        ? <IconButton ref={closeControl} icon={X} label={closeLabel ?? `Close ${title}`} onPress={dismiss} size={19} />
        : <View style={styles.closeSpace} />}
    </View>}
    <ScrollView ref={inlineWorkspace?.scrollRef} style={workspace ? [styles.workspace, inlineWorkspace && webScroll] : styles.scroll}
      keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
      contentContainerStyle={[styles.body, { paddingBottom: anchored ? 8 : 18 + (centered ? 0 : bottom) }, workspace && styles.workspaceBody,
        compactPopover && styles.compactBody, bodyStyle]}>
      {children}
    </ScrollView>
    {footer && <View style={[styles.footer, footerStyle, { borderColor: p.border, paddingBottom: 12 + (centered || anchored ? 0 : bottom) }]}>{footer}</View>}
  </>;

  const surface = (
    <Animated.View ref={panelControl} accessibilityViewIsModal={!inlineWorkspace}
      tabIndex={Platform.OS === 'web' ? -1 : undefined}
      {...(Platform.OS === 'web' && inlineWorkspace ? { dataSet: { l2HomeSheet: '' } } : {})}
      accessibilityRole={inlineWorkspace ? 'dialog' : undefined}
      accessibilityLabel={inlineWorkspace ? title : undefined}
      aria-hidden={inlineWorkspace ? !inlineWorkspace.interactive : undefined}
      pointerEvents={inlineWorkspace && !inlineWorkspace.interactive ? (inlineWorkspace.canCatch ? 'box-none' : 'none') : 'auto'}
      style={[styles.sheet, webOutline, (centered || anchored) && styles.dialog, webDialog && styles.webDialog, anchored && styles.popover, compactPopover && styles.compactPopover, anchorStyle, workspace && styles.workspacePanel,
        inlineWorkspace && styles.inlineWorkspace, { backgroundColor: p.background, borderColor: p.border },
        maxWidth !== undefined && { maxWidth }, panel]}>
      {handle && (inlineWorkspace ? handle :
        <GestureDetector gesture={drag} touchAction="none"><View collapsable={false}>{handle}</View></GestureDetector>)}
      {inlineWorkspace ? <View style={styles.workspace} ref={view => {
        if (typeof HTMLElement !== 'undefined' && view instanceof HTMLElement) {
          view.toggleAttribute('inert', !inlineWorkspace.interactive);
        }
      }}>
        {content}
      </View> : content}
    </Animated.View>
  );

  if (inlineWorkspace) return surface;

  return (
    <Modal visible={visible} {...(Platform.OS === 'web' ? { dataSet: { l2Sheet: '' } } : {})} transparent animationType="none" onRequestClose={dismiss} statusBarTranslucent navigationBarTranslucent accessibilityLabel={title}>
      <GestureHandlerRootView style={[styles.frame, centered && styles.centered, { paddingTop: top + (workspace ? 68 : 16) }]}>
        {!workspace && !anchored && <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, webDialog ? styles.dialogScrim : webBlur, backdrop]} pointerEvents="none" />}
        <Pressable accessible={false} tabIndex={-1} style={[StyleSheet.absoluteFill, webOutline]} onPress={dismiss} />
        {surface}
      </GestureHandlerRootView>
    </Modal>
  );
}

const webOutline = Platform.OS === 'web' ? { outlineStyle: 'none', outlineWidth: 0 } as unknown as ViewStyle : undefined;
const webBlur: ViewStyle | undefined = Platform.OS === 'web' ? { backdropFilter: 'blur(2px)' } as ViewStyle : undefined;
const webGrabber = { touchAction: 'none' } as ViewStyle;
const webScroll: ViewStyle = { overscrollBehaviorY: 'contain' } as ViewStyle;

const styles = StyleSheet.create({
  frame: { flex: 1, justifyContent: 'flex-end' },
  centered: { justifyContent: 'center', padding: 16 },
  scrim: { backgroundColor: '#00000073' },
  dialogScrim: { backgroundColor: '#00000080' },
  sheet: {
    width: '100%',
    maxWidth: uiLayout.sheetWidth,
    maxHeight: '96%',
    alignSelf: 'center',
    borderWidth: 1,
    borderBottomWidth: 0,
    borderTopLeftRadius: uiLayout.sheetRadius,
    borderTopRightRadius: uiLayout.sheetRadius,
    overflow: 'hidden',
  },
  dialog: { borderRadius: uiLayout.cardRadius, borderBottomWidth: 1 },
  webDialog: { borderRadius: 10, borderTopLeftRadius: 10, borderTopRightRadius: 10, maxHeight: '90%', boxShadow: '0 10px 15px -3px #0000001a, 0 4px 6px -4px #0000001a' },
  popover: { borderRadius: 14, boxShadow: '0 6px 24px #11182721' },
  compactPopover: { borderRadius: 26 },
  compactBody: { padding: 4 },
  workspace: { flex: 1 },
  workspacePanel: { flex: 1, maxHeight: '100%', maxWidth: '100%', borderWidth: 0, boxShadow: '0 -16px 48px #11182714' },
  inlineWorkspace: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 },
  workspaceBody: { alignSelf: 'center', width: '100%', maxWidth: 840, paddingHorizontal: 20 },
  grabber: { height: 22, alignItems: 'center', justifyContent: 'center' },
  handle: { width: 40, height: 5, borderRadius: 3 },
  header: { flexDirection: 'row', alignItems: 'center', paddingLeft: uiLayout.mobileGutter, paddingRight: 6 },
  customHeader: { alignItems: 'flex-start' },
  closeSpace: { width: uiLayout.iconTarget, height: uiLayout.iconTarget },
  heading: { flex: 1, paddingVertical: 6 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  body: { paddingHorizontal: uiLayout.mobileGutter, paddingTop: 8, gap: 12 },
  footer: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 12, paddingHorizontal: uiLayout.mobileGutter, gap: 8 },
});
