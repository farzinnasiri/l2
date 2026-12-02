import { useEffect } from 'react';

/**
 * App pages are server rendered without the learner's theme. `+html.tsx`
 * keeps them invisible until the client has re-rendered with the real
 * palette, so a dark-mode learner never sees a light first frame.
 */
export function useRevealAfterHydration() {
  useEffect(() => {
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => { document.documentElement.dataset.l2Ready = ''; });
    });
    return () => { cancelAnimationFrame(first); cancelAnimationFrame(second); };
  }, []);
}
