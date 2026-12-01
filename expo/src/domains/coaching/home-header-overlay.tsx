import type { ComponentRef, ReactNode, RefObject } from 'react';
import type { View } from 'react-native';
import { Sheet, type SheetProps } from '@/components/sheet';

export type HomeHeaderOverlayProps = Pick<SheetProps, 'open' | 'onClose' | 'onClosed' | 'title' | 'heading' | 'children' | 'closeLabel' | 'dismissible'> & {
  kind: 'today' | 'consistency' | 'exposure' | 'profile' | 'schedule' | 'inbox' | 'history';
  trigger: RefObject<ComponentRef<typeof View> | null>;
  avatar?: ReactNode;
};

export function HomeHeaderOverlay({ kind, open, onClose, onClosed, title, heading, closeLabel, children, dismissible }: HomeHeaderOverlayProps) {
  return <Sheet dismissible={dismissible} open={open} onClose={onClose} onClosed={onClosed} title={title} heading={heading} closeLabel={closeLabel}
    variant={kind === 'exposure' ? 'dialog' : 'adaptive'} maxWidth={kind === 'today' ? 680 : kind === 'consistency' ? 660 : 576}>
    {children}
  </Sheet>;
}
