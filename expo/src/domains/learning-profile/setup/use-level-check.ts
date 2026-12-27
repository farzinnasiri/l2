import { useAction, useMutation } from 'convex/react';
import { useEffect, useRef, useState } from 'react';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import type { LanguageCode } from '@shared/learning-profile/languages';
import type { LearnerLevel } from '@shared/learning-profile/learner_level';
import {
  levelCheckBelief, nextLevelCheckItem, shownOptions, type CheckAnswer, type CheckStart,
} from '@shared/learning-profile/level_check/engine';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { haptic } from '@/platform/haptics';

export type LevelCheckAnswer = 'zero' | CheckStart;
type Phase = 'start' | 'question' | 'writing' | 'reading' | 'result';

const LONGEST_WAIT_FOR_SAMPLE = 9000;
const ENOUGH_TO_WRITE = 80;

export function useLevelCheck({ language, ensureProfile, onDone, go }: {
  language: LanguageCode; ensureProfile: () => Promise<Id<'learningProfiles'>>; onDone: () => void; go: (change: () => void) => void;
}) {
  const play = useInteractionSound();
  const save = useMutation(api.domains.learning_profile.interface.saveLevelCheck);
  const readSample = useAction(api.domains.learning_profile.level_actions_interface.readWrittenSample);
  const [phase, setPhase] = useState<Phase>('start');
  const [start, setStart] = useState<LevelCheckAnswer | null>(null);
  const [answers, setAnswers] = useState<CheckAnswer[]>([]);
  const [picked, setPicked] = useState<number | null>(null);
  const [level, setLevel] = useState<LearnerLevel | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [seed] = useState(() => Math.floor(Math.random() * 6));
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const checking = start && start !== 'zero' ? start : null;
  const item = checking && nextLevelCheckItem(language, checking, answers);
  const belief = checking && levelCheckBelief(language, checking, answers);

  async function keep(chosen: LevelCheckAnswer, given: CheckAnswer[], next: (kept: LearnerLevel) => void) {
    setBusy(true);
    setError('');
    try {
      const profile = await save({ learningProfileId: await ensureProfile(), start: chosen, answers: given });
      next(profile.level!);
    } catch {
      play('notification.error');
      setError('That didn’t save. Check your connection and try again.');
    } finally { setBusy(false); }
  }

  function begin() {
    if (!start) return;
    if (start === 'zero') void keep('zero', [], () => onDone());
    else go(() => { setAnswers([]); setPicked(null); setPhase('question'); });
  }

  function finish(given: CheckAnswer[]) {
    void keep(checking!, given, kept => go(() => {
      setLevel(kept);
      setPhase(kept.speaking >= ENOUGH_TO_WRITE ? 'writing' : 'result');
    }));
  }

  function answer(choice: number) {
    if (!item || picked !== null || busy) return;
    setPicked(choice);
    haptic(choice === 0 ? 'success' : 'soft');
    play(choice === 0 ? 'interaction.confirm' : 'interaction.subtle');
    const given = [...answers, { itemId: item.id, choice }];
    timer.current = setTimeout(() => {
      if (nextLevelCheckItem(language, checking!, given)) go(() => { setAnswers(given); setPicked(null); });
      else finish(given);
    }, choice === 0 ? 700 : 1500);
  }

  async function readWhatTheyWrote() {
    setPhase('reading');
    try {
      const learningProfileId = await ensureProfile();
      await Promise.race([
        readSample({ learningProfileId, text: text.trim() }),
        new Promise(resolve => setTimeout(resolve, LONGEST_WAIT_FOR_SAMPLE)),
      ]);
    } catch { /* The answers already gave a level. */ }
    go(() => setPhase('result'));
  }

  const again = () => go(() => { setPhase('start'); setAnswers([]); setPicked(null); setText(''); });

  return {
    phase, start, setStart, item, belief, answers, picked, answer, begin, level, text, setText, again, busy, error,
    options: item ? shownOptions(item, seed + answers.length) : [],
    retry: () => finish([...answers, { itemId: item!.id, choice: picked! }]),
    sendSample: () => void readWhatTheyWrote(),
    skipSample: () => go(() => setPhase('result')),
  };
}
