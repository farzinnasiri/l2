import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { localDateContext } from '@l2/platform/local-date';

// Catch-up and invitation queries return the server's next boundary. Refresh
// their subscriptions at that instant or on foreground after a missed boundary.
export function useServerBoundary(nextRefreshAt: number | null | undefined, refresh: () => void) {
  const lastRefresh = useRef<number | null>(null);
  useEffect(() => {
    if (nextRefreshAt == null) return;
    const refreshIfDue = () => {
      if (AppState.currentState === 'background' || AppState.currentState === 'inactive') return;
      if (Date.now() < nextRefreshAt || lastRefresh.current === nextRefreshAt) return;
      lastRefresh.current = nextRefreshAt;
      refresh();
    };
    const timer = setTimeout(refreshIfDue, Math.max(0, nextRefreshAt - Date.now()));
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') refreshIfDue();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [nextRefreshAt, refresh]);
}

export function useLearningDate() {
  const [date, setDate] = useState(localDateContext);
  useEffect(() => {
    const update = () => {
      const next = localDateContext();
      setDate(previous => previous.localDate === next.localDate && previous.timeZone === next.timeZone ? previous : next);
    };
    const timer = setInterval(update, 60_000);
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') update();
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, []);
  return date;
}

