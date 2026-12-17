import { useMutation } from 'convex/react';
import { useIsFocused } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import type { Doc, Id } from '@backend/_generated/dataModel';
import { api } from '@backend/_generated/api';
import type { PracticeHintDepth } from '@shared/coaching/practice';

export function useOpenedScene(id: Id<'sceneDescriptionSessions'>, awaitingOpen: boolean) {
  const focused = useIsFocused();
  const markOpened = useMutation(api.domains.scene_description.interface.markOpened);
  useEffect(() => {
    if (!awaitingOpen || !focused) return;
    let opening = false;
    function open() {
      if (AppState.currentState !== 'active' || opening) return;
      opening = true;
      void markOpened({ id }).catch(() => { opening = false; });
    }
    open();
    const listener = AppState.addEventListener('change', open);
    return () => listener.remove();
  }, [awaitingOpen, focused, id, markOpened]);
}

/** What Scene's first hint looks like at each depth, for the preview in How L2 helps. */
export function sceneHintPreview(scene: Doc<'sceneDescriptionSessions'>, hint: PracticeHintDepth) {
  const sample = scene.lesson?.structures[0];
  return hint === 'clue' ? 'Pick one detail in the picture.'
    : hint === 'start' ? (sample ? `${sample.frame.text}…` : 'I’ll start the sentence for you.')
      : sample?.examples[0]?.text ?? 'I’ll show a whole sentence you can adapt.';
}
