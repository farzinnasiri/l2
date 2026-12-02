import { useSyncExternalStore } from 'react';

const query = '(prefers-color-scheme: dark)';

function subscribe(onChange: () => void) {
  const media = matchMedia(query);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

/**
 * The system light or dark preference, safe for server rendering. The server
 * cannot know it, so the server render and the hydrating render both use
 * light; React then re-renders with the browser's real preference. The page
 * stays hidden until that happens (see `+html.tsx` and `useRevealAfterHydration`).
 */
export function useSystemColorScheme(): 'light' | 'dark' {
  return useSyncExternalStore(subscribe, () => (matchMedia(query).matches ? 'dark' : 'light'), () => 'light');
}
