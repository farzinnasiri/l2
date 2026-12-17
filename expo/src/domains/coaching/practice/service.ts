import { useAction, useMutation } from 'convex/react';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import type { PracticePreferences } from '@shared/coaching/practice';

/** The shared backend of a practice reached through its Coach Session: private help and How L2 helps settings. */
export function usePracticeService(coachSessionId: Id<'coachSessions'>) {
  const help = useAction(api.domains.coaching.practice_actions_interface.help);
  const update = useMutation(api.domains.coaching.practice_interface.updatePreferences);
  return {
    say: async (request: { draft?: string; meaning?: string }) => {
      const result = await help({ coachSessionId, request: { kind: 'say', ...request } });
      return result.kind === 'say' ? result.help : null;
    },
    why: async (messageId: string) => {
      const result = await help({ coachSessionId, request: { kind: 'why', messageId } });
      return result.kind === 'why' ? result.explanation : null;
    },
    savePreferences: (preferences: PracticePreferences) => update({ coachSessionId, preferences }),
  };
}
