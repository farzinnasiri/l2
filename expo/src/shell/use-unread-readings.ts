import { useQuery } from 'convex/react';
import { FEATURES } from '@backend/platform/features';
import { api } from '@backend/_generated/api';
import { useL2 } from './l2-provider';

/** Unread delivered Readings, shown as the Read tab's badge. */
export function useUnreadReadings() {
  const { learningProfileId, profile } = useL2();
  const ready = FEATURES.DAILY_DELIVERY_ENABLED && learningProfileId && profile?.setupStatus === 'completed';
  return useQuery(api.domains.reading.interface.unreadCount, ready ? { learningProfileId } : 'skip') ?? 0;
}
