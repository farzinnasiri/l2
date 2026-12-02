import type { ReactNode } from 'react';

/** Browser tab bars are laid out below the screen, so no inset is needed. */
export function TabScreen({ children }: { children: ReactNode }) {
  return children;
}
