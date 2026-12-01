import { useCallback, useLayoutEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { MOTION_EASE_OUT } from '@l2/platform/sensory/motion';

export function usePersistentComposer(enabled: boolean, home: boolean, composer: ReactNode) {
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const origin = useRef<{ bounds: DOMRect; home: boolean } | null>(null);
  const anchorHome = useRef(home);
  const animation = useRef<Animation | null>(null);
  const reduced = useReducedMotion();

  useLayoutEffect(() => {
    if (!enabled || host || typeof document === 'undefined') return;
    const element = document.createElement('div');
    element.dataset.l2PersistentComposer = '';
    Object.assign(element.style, { position: 'relative', zIndex: '3' });
    setHost(element);
  }, [enabled, host]);

  // The portal target stays mounted while its host moves between the two slots.
  // The active slot sizes and positions the writer through normal layout.
  const attach = useCallback((anchor: ComponentRef<typeof View> | null) => {
    if (!host) return;
    if (anchor instanceof HTMLElement) {
      anchor.appendChild(host);
    } else {
      origin.current = { bounds: host.getBoundingClientRect(), home: anchorHome.current };
      animation.current?.cancel();
      animation.current = null;
      host.remove();
    }
  }, [host]);

  useLayoutEffect(() => {
    const from = origin.current;
    origin.current = null;
    anchorHome.current = home;
    if (!enabled || !host?.isConnected || !from?.bounds.width || from.home === home || reduced) return;
    const to = host.getBoundingClientRect();
    animation.current = host.animate([
      { transform: `translate(${from.bounds.left - to.left}px, ${from.bounds.top - to.top}px)` },
      { transform: 'none' },
    ], { duration: 280, easing: `cubic-bezier(${MOTION_EASE_OUT.join(',')})` });
  }, [enabled, home, host, reduced]);

  const persistent = enabled && host;
  return {
    writer: persistent ? <View ref={attach} collapsable={false} /> : composer,
    portal: persistent ? createPortal(composer, host) : null,
  };
}
