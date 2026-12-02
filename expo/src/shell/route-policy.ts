import { FEATURES } from '@l2/constants/features';

export type TabName = 'feed' | 'home' | 'explore' | 'library' | 'plan';

/** The tab a route belongs to, for highlighting navigation on desktop. */
export function tabForPath(path: string): TabName | null {
  if (path === '/feed' || path.startsWith('/reading/')) return FEATURES.DAILY_DELIVERY_ENABLED ? 'feed' : 'library';
  if (path === '/library' || path.startsWith('/term/')) return 'library';
  if (path === '/explore' || path === '/practice') return 'explore';
  if (path === '/plan' || path === '/catch-up') return 'plan';
  if (path === '/home' || path === '/chat') return 'home';
  return null;
}

/** Routes that take the whole window, without tab bar or sidebar. */
export function isImmersivePath(path: string) {
  return path.startsWith('/reading/') || path === '/assessment' || path === '/life' || path === '/practice';
}
