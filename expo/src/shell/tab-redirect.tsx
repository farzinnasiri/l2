import type { Href } from 'expo-router';
import { useEffect } from 'react';
import { Waiting } from '@/components/ui';
import { goToTab } from './navigation';

/** Leaves a pushed screen for a tab without stacking another copy of the tabs. */
export function TabRedirect({ href }: { href: Href }) {
  useEffect(() => { goToTab(href); }, [href]);
  return <Waiting />;
}
