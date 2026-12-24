import { useMutation, useQuery } from 'convex/react';
import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';

const zone = api.domains.zone.interface;

export function useZoneInvitation(learningProfileId: Id<'learningProfiles'>) {
  const invitation = useQuery(zone.invitation, { learningProfileId });
  const prepare = useMutation(zone.prepare);
  useQuery(zone.session, invitation ? { learningProfileId } : 'skip');
  const enabled = Boolean(invitation);
  useFocusEffect(useCallback(() => {
    if (enabled) void prepare({ learningProfileId }).catch(() => {});
  }, [enabled, learningProfileId, prepare]));
  return invitation;
}
