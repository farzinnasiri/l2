import type { ReactNode } from 'react';

/** iOS and Android navigate with the native tab bar; the frame adds nothing. */
export function AppFrame({ children }: { children: ReactNode }) {
  return children;
}
