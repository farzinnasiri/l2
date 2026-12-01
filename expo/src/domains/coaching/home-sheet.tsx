import type { ReactNode } from 'react';
import { Sheet, type SheetProps } from '@/components/sheet';

export type HomeSheetProps = Omit<SheetProps, 'variant' | 'inlineWorkspace'> & { onPullOpen?: () => void; pullFromHome?: boolean };

export function HomeSheetViewport({ children }: { children: ReactNode; desktop: boolean }) {
  return <>{children}</>;
}

export function HomeSheet(props: HomeSheetProps) {
  return <Sheet {...props} variant="workspace" />;
}
