import { createPortal } from 'react-dom';
import { createContext, useContext, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { cancelAnimation, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import {
  clampHomeSheetClosed, HOME_SHEET_GESTURE_PX, HOME_SHEET_SPRING, nextHomeSheetPage, resistedHomeSheetDelta,
} from '@l2/domains/coaching/ui/home-progress-sheet';
import { Sheet } from '@/components/sheet';
import { Label, useColors } from '@/components/ui';
import { desktopHomeLayout } from './home-layout';
import type { HomeSheetProps } from './home-sheet';

type Viewport = {
  entry: HTMLElement;
  host: HTMLElement;
  height: number;
  ownerRef: RefObject<symbol | null>;
};
const HomeSheetContext = createContext<Viewport | null>(null);
// The desktop Battery chin ends at 105px.
const desktopSheetTop = 108;
const headerHeight = desktopHomeLayout.headerRowHeight + 2 * desktopHomeLayout.headerPaddingY;

export function HomeSheetViewport({ children, desktop }: { children: ReactNode; desktop: boolean }) {
  const colors = useColors();
  const [entry, setEntry] = useState<ComponentRef<typeof View> | null>(null);
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const { height } = useWindowDimensions();
  const ownerRef = useRef<symbol | null>(null);
  const viewport = desktop && typeof HTMLElement !== 'undefined' && entry instanceof HTMLElement && host
    ? { entry, host, height: Math.max(0, height - desktopSheetTop), ownerRef } : null;
  return <HomeSheetContext.Provider value={viewport}>
    <View ref={desktop ? setEntry : undefined} {...(desktop ? { dataSet: { l2HomeEntry: '' } } : {})}
      style={styles.entry} collapsable={false}>{children}</View>
    {desktop && typeof document !== 'undefined' && createPortal(
      <div ref={setHost} data-l2-home-workspace="" style={{
        position: 'fixed', top: desktopSheetTop, right: 0, bottom: 0, left: 0,
        zIndex: 45, overflow: 'hidden', pointerEvents: 'none',
      }}>
        <style>{`
          [data-l2-home-workspace] > [data-l2-home-sheet] { height: 100%; }
          body:has([data-l2-home-sheet]) [data-l2-home-entry] { clip-path: inset(${desktopSheetTop - headerHeight}px 0 0); }
          [data-l2-home-sheet] > div:has([data-l2-home-close]) { position: static; }
          [data-l2-home-sheet] div:has(> div > [data-l2-home-close]) > [role="button"] {
            width: 40px;
            height: 40px;
            border-radius: 12px;
          }
          [data-l2-home-sheet] div:has(> div > [data-l2-home-close]) > [role="button"]:hover {
            background-color: ${colors.mutedSurface};
          }
          [data-l2-home-sheet] div:has(> div > [data-l2-home-close]) > [role="button"]:hover svg {
            stroke: ${colors.text};
          }
          [data-l2-home-sheet] div:has(> div > [data-l2-home-close]) > [role="button"]:focus-visible {
            outline: 2px solid ${colors.accent};
            outline-offset: 2px;
          }
        `}</style>
      </div>, document.body)}
  </HomeSheetContext.Provider>;
}

export function HomeSheet({ onPullOpen, pullFromHome, ...props }: HomeSheetProps) {
  const viewport = useContext(HomeSheetContext);
  if (!viewport) return <Sheet {...props} variant="workspace" />;
  return <DesktopHomeSheet {...props} onPullOpen={onPullOpen} pullFromHome={pullFromHome} viewport={viewport} />;
}

function DesktopHomeSheet({
  viewport: { entry, host, height, ownerRef }, open, onPullOpen, pullFromHome = false, onClose, onClosed,
  title, heading, children, bodyStyle, headerStyle, ...props
}:
  HomeSheetProps & { viewport: Viewport }) {
  const reduced = useReducedMotion();
  const closed = useSharedValue(1);
  const [visible, setVisible] = useState(false);
  const [canCatch, setCanCatch] = useState(false);
  const grabber = useRef<ComponentRef<typeof View>>(null);
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const token = useRef(Symbol());
  const targetOpen = useRef(false);
  const hasOpened = useRef(false);
  const closeRequest = useEffectEvent(onClose);
  const didClose = useEffectEvent(() => onClosed?.());

  const finishedClosing = useEffectEvent(() => {
    if (targetOpen.current) return;
    if (ownerRef.current === token.current) ownerRef.current = null;
    setVisible(false);
    setCanCatch(false);
    if (hasOpened.current) {
      hasOpened.current = false;
      didClose();
    }
  });

  const settle = useEffectEvent((nextOpen: boolean, velocity = 0) => {
    targetOpen.current = nextOpen;
    if (nextOpen) {
      hasOpened.current = true;
      ownerRef.current = token.current;
      setVisible(true);
      setCanCatch(true);
    }
    const rest = nextOpen ? 0 : 1;
    if (reduced || Math.abs(closed.get() - rest) < 0.001) {
      closed.set(rest);
      if (!nextOpen) finishedClosing();
    } else {
      closed.set(withSpring(rest, { ...HOME_SHEET_SPRING, velocity }, finished => {
        if (finished && !nextOpen) scheduleOnRN(finishedClosing);
      }));
    }
  });

  useLayoutEffect(() => {
    if (open !== targetOpen.current) settle(open);
  }, [open]);

  useLayoutEffect(() => {
    if (!open || !visible) return;
    const handle = grabber.current;
    const activeElement = document.activeElement;
    const previousFocus = activeElement instanceof HTMLElement && entry.contains(activeElement)
      ? activeElement : pullFromHome ? entry.querySelector<HTMLElement>('#l2-home-progress-trigger') : null;
    if (handle instanceof HTMLElement) handle.focus({ preventScroll: true });
    entry.setAttribute('inert', '');
    return () => {
      entry.removeAttribute('inert');
      requestAnimationFrame(() => {
        if (previousFocus?.isConnected && !entry.hasAttribute('inert') &&
          (document.activeElement === document.body || host.contains(document.activeElement))) {
          previousFocus.focus({ preventScroll: true });
        }
      });
    };
  }, [entry, pullFromHome, host, open, visible]);

  useEffect(() => {
    const id = token.current;
    return () => {
      cancelAnimation(closed);
      if (ownerRef.current === id) ownerRef.current = null;
    };
  }, [closed, ownerRef]);

  const pull = useEffectEvent((delta: number, source: 'wheel' | 'pointer') => {
    ownerRef.current = token.current;
    if (!reduced && !visible) setVisible(true);
    const current = closed.get();
    const travel = source === 'wheel' ? HOME_SHEET_GESTURE_PX : Math.max(1, height);
    const movement = source === 'wheel' ? resistedHomeSheetDelta(delta, current) : delta;
    closed.set(clampHomeSheetClosed(current - movement / travel));
  });
  const finishPull = useEffectEvent((velocity: number, source: 'wheel' | 'pointer', cancelled = false) => {
    const page = targetOpen.current ? 'progress' : 'home';
    const next = cancelled ? page : nextHomeSheetPage({ page, closed: closed.get(), velocity });
    const nextOpen = next === 'progress';
    if (nextOpen && !targetOpen.current && !onPullOpen) { settle(false); return; }
    if (nextOpen !== targetOpen.current) {
      if (nextOpen) onPullOpen?.();
      else closeRequest();
    }
    const travel = source === 'wheel' ? HOME_SHEET_GESTURE_PX : Math.max(1, height);
    settle(nextOpen, -velocity * 1000 / travel);
  });

  useEffect(() => {
    let pause: ReturnType<typeof setTimeout> | undefined;
    let wheel = { previous: 0, at: 0 };
    let pointer: { id: number; y: number; delta: number; at: number; moved: boolean } | null = null;
    let suppressClick = false;

    function onWheel(event: WheelEvent) {
      if (event.ctrlKey || event.defaultPrevented || pointer || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (ownerRef.current !== token.current && (ownerRef.current !== null || !pullFromHome || !entry.contains(target))) return;

      const body = scroller.current;
      const atOpen = targetOpen.current && (reduced || closed.get() <= 0.04);
      if (atOpen && body instanceof HTMLElement &&
        (body.scrollTop > 0 || (event.deltaY > 0 && body.scrollHeight > body.clientHeight))) return;
      if (!atOpen && entry.contains(target)) {
        // Short Home layouts keep their ordinary scrolling.
        for (let node: Element | null = target; node && node !== entry; node = node.parentElement) {
          if (!/auto|scroll/.test(getComputedStyle(node).overflowY)) continue;
          const remaining = node.scrollHeight - node.clientHeight - node.scrollTop;
          if (event.deltaY > 0 ? remaining > 1 : node.scrollTop > 1) return;
        }
      }

      event.preventDefault();
      const raw = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? event.deltaY * 16 : event.deltaY;
      const decaying = Math.sign(raw) === Math.sign(wheel.previous)
        && Math.abs(wheel.previous) > 1 && Math.abs(raw) < Math.abs(wheel.previous) * 0.82;
      wheel = { previous: raw, at: performance.now() };
      pull(decaying ? raw * 0.12 : raw, 'wheel');
      clearTimeout(pause);
      pause = setTimeout(() => {
        const velocity = wheel.previous / Math.max(16, performance.now() - wheel.at);
        wheel = { previous: 0, at: 0 };
        finishPull(velocity, 'wheel');
      }, 80);
    }

    function onDown(event: PointerEvent) {
      suppressClick = false;
      const handle = grabber.current;
      if (pointer || event.button !== 0 || !(handle instanceof HTMLElement) || !(event.target instanceof Node) || !handle.contains(event.target)) return;
      clearTimeout(pause);
      cancelAnimation(closed);
      pointer = { id: event.pointerId, y: event.clientY, delta: 0, at: performance.now(), moved: false };
    }
    function onMove(event: PointerEvent) {
      if (!pointer || event.pointerId !== pointer.id) return;
      const delta = pointer.y - event.clientY;
      if (!pointer.moved && Math.abs(delta) < 4) return;
      pointer = { ...pointer, y: event.clientY, delta, at: performance.now(), moved: true };
      pull(delta, 'pointer');
      event.preventDefault();
    }
    function onUp(event: PointerEvent) {
      if (!pointer || event.pointerId !== pointer.id) return;
      const { moved, at, delta } = pointer;
      pointer = null;
      if (!moved) {
        if (!targetOpen.current || closed.get() > 0.04) settle(targetOpen.current);
        return;
      }
      suppressClick = true;
      finishPull(delta / Math.max(16, performance.now() - at), 'pointer', event.type === 'pointercancel');
    }
    function onClick(event: MouseEvent) {
      const handle = grabber.current;
      if (!suppressClick || event.detail === 0 || !(handle instanceof HTMLElement) ||
        !(event.target instanceof Node) || !handle.contains(event.target)) return;
      suppressClick = false;
      event.preventDefault();
      event.stopImmediatePropagation();
    }
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented || ownerRef.current !== token.current ||
        !targetOpen.current || !(event.target instanceof Node) || !host.contains(event.target)) return;
      event.preventDefault();
      closeRequest();
    }

    entry.addEventListener('wheel', onWheel, { passive: false, capture: true });
    host.addEventListener('wheel', onWheel, { passive: false, capture: true });
    host.addEventListener('pointerdown', onDown, true);
    host.addEventListener('click', onClick, true);
    host.addEventListener('keydown', onKey);
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      clearTimeout(pause);
      entry.removeEventListener('wheel', onWheel, true);
      host.removeEventListener('wheel', onWheel, true);
      host.removeEventListener('pointerdown', onDown, true);
      host.removeEventListener('click', onClick, true);
      host.removeEventListener('keydown', onKey);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [closed, entry, pullFromHome, host, ownerRef, reduced]);

  return visible && (!reduced || open) && createPortal(<Sheet {...props} variant="workspace" open={open} onClose={onClose}
    title={title} heading={<span data-l2-home-close="" />} headerStyle={[styles.close, headerStyle]} bodyStyle={[bodyStyle, styles.body]}
    inlineWorkspace={{ closed, travel: reduced ? 0 : height, interactive: open, canCatch, grabberRef: grabber, scrollRef: scroller }}>
    {heading ?? <Label variant="heading">{title}</Label>}
    {children}
  </Sheet>, host);
}

const styles = StyleSheet.create({
  entry: { flex: 1, overflow: 'hidden' },
  close: { position: 'absolute', top: 6, right: 24, zIndex: 2, paddingLeft: 0, paddingRight: 0 },
  body: { maxWidth: 800, paddingTop: 12 },
});
