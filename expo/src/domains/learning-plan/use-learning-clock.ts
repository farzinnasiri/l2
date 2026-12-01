import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery } from 'convex/react';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { FEATURES } from '@l2/constants/features';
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

export function useCatchUpJourney(learningProfileId: Id<'learningProfiles'> | null) {
  const [refreshKey, setRefreshKey] = useState(0);
  const refresh = useCallback(() => setRefreshKey(key => key + 1), []);
  const data = useQuery(api.domains.learning_plan.catch_up_interface.get,
    FEATURES.CATCH_UP_JOURNEY_ENABLED && learningProfileId ? { learningProfileId, refreshKey } : 'skip');
  useServerBoundary(data?.nextRefreshAt, refresh);
  return data;
}
