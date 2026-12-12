import { useAction, useMutation } from 'convex/react';
import { useState } from 'react';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { useStructuredOperation } from './structured-session-state';

/** Saves one word from a session to the Term Library, or archives it again. */
export function useTermSaver(profileId: Id<'learningProfiles'>, candidate: { term: string; contextPhrase?: string }) {
  const getMeaning = useAction(api.platform.ai.interface.getTermMeaning);
  const save = useMutation(api.domains.vocabulary.interface.addOrAppendMeaning);
  const archive = useMutation(api.domains.vocabulary.interface.archive);
  const play = useInteractionSound();
  const [outcome, setOutcome] = useState<string>();
  const [savedId, setSavedId] = useState<Id<'terms'>>();
  const operation = useStructuredOperation();

  const toggle = () => void operation.run(async () => {
    if (savedId) {
      await archive({ id: savedId });
      setSavedId(undefined);
      setOutcome('Archived from your Term Library');
    } else {
      const { term, translation, grammaticalContext, examples } = await getMeaning({
        term: candidate.term, contextSentence: candidate.contextPhrase ?? candidate.term,
      });
      const result = await save({ learningProfileId: profileId, term, meaning: { translation, grammaticalContext, examples } });
      setSavedId(result.id);
      setOutcome(result.created ? 'Saved to your Term Library' : result.restored ? 'Restored to your Term Library'
        : result.duplicate ? 'Already in your Term Library' : 'Meaning added to your Term');
    }
    play('interaction.confirm');
  }, savedId ? 'Couldn’t archive this term.' : 'Couldn’t save this term.');

  return { saved: Boolean(savedId), busy: operation.busy, error: operation.error, outcome, toggle };
}
