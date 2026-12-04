import { useEffect, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import type { View } from 'react-native';
import { Sheet, type SheetAnchor, type SheetProps } from '@/components/sheet';
import { useLayoutClass } from '@/theme/tokens';

export type HomeHeaderOverlayProps = Pick<SheetProps, 'open' | 'onClose' | 'onClosed' | 'title' | 'heading' | 'children' | 'closeLabel' | 'dismissible'> & {
  kind: 'exposure' | 'profile' | 'schedule' | 'inbox' | 'history' | 'today';
  trigger: RefObject<ComponentRef<typeof View> | null>;
  avatar?: ReactNode;
};

const widths = { exposure: 520, profile: 340, schedule: 380, inbox: 380, history: 380, today: 460 } as const;

/**
 * Panels opened from Home's header. On phones they are sheets; in wider
 * windows they open as popovers under the control that opened them.
 */
export function HomeHeaderOverlay({ kind, open, trigger, avatar: _avatar, ...props }: HomeHeaderOverlayProps) {
  const { wide } = useLayoutClass();
  const [anchor, setAnchor] = useState<SheetAnchor>();
  const anchored = wide && kind !== 'exposure';
  useEffect(() => {
    if (!open || !anchored) return;
    trigger.current?.measureInWindow((x, y, width, height) => {
      setAnchor({ x, y, width, height, placement: 'below',
        align: kind === 'schedule' ? 'start' : kind === 'today' ? 'center' : 'end' });
    });
  }, [anchored, kind, open, trigger]);
  if (anchored && !anchor) return null;
  return <Sheet {...props} open={open} anchor={anchored ? anchor : undefined} anchorWidth={widths[kind]}
    variant={kind === 'exposure' ? 'dialog' : 'adaptive'} maxWidth={widths[kind]} focusClose />;
}
