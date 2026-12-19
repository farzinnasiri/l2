export type TabName = 'home' | 'explore' | 'library' | 'plan';

export function tabForPath(path: string): TabName | null {
  if (path === '/feed' || path.startsWith('/reading/') || path === '/library' || path.startsWith('/term/')) return 'library';
  if (path === '/explore' || path === '/practice') return 'explore';
  if (path === '/plan') return 'plan';
  if (path === '/home' || path === '/chat') return 'home';
  return null;
}

export function isImmersivePath(path: string) {
  return path.startsWith('/reading/') || path === '/assessment' || path === '/life' || path === '/zone' || path === '/practice';
}
