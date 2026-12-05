import { useEffect } from 'react';

export function useRevealAfterHydration() {
  useEffect(() => {
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => { document.documentElement.dataset.l2Ready = ''; });
    });
    return () => { cancelAnimationFrame(first); cancelAnimationFrame(second); };
  }, []);
}
