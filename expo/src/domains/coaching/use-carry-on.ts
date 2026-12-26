import { useQuery } from 'convex/react';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';

export function useCarryOn(learningProfileId: Id<'learningProfiles'>) {
  return useQuery(api.domains.coaching.interface.carryOn, { learningProfileId });
}
