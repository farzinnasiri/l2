import { useEffect, useState } from 'react';

export const THINKING_LINES = [
  'Thinking about what you said',
  'Un attimo',
  'Reading that again',
  'Picking the right words',
  'Finding a natural way to say it',
  'Remembering what you told me',
  'Allora',
  'Choosing what to say first',
  'Making it sound like a real person',
  'Keeping it short',
  'Vediamo',
  'Typing, deleting, typing again',
  'Finding the Italian for that',
  'Getting the grammar right',
  'Sorting out the tenses',
  'Dunque',
  'Picking an example you will remember',
  'Turning it over',
  'Cercando la parola giusta',
  'Drafting a reply',
  'Ci penso',
  'Checking the verbs agree',
  'Deciding between two answers',
  'Writing back',
  'Mmm, fammi pensare',
] as const;

const FIRST_LINE_AFTER = 2600;
const LINE_EVERY = 3000;

export function useThinkingLine(active: boolean) {
  const [line, setLine] = useState<string | null>(null);
  useEffect(() => {
    if (!active) {
      setLine(null);
      return;
    }
    let index = Math.floor(Math.random() * THINKING_LINES.length);
    const next = () => {
      index = (index + 1 + Math.floor(Math.random() * (THINKING_LINES.length - 1))) % THINKING_LINES.length;
      setLine(THINKING_LINES[index]);
    };
    let interval: ReturnType<typeof setInterval> | undefined;
    const first = setTimeout(() => {
      setLine(THINKING_LINES[index]);
      interval = setInterval(next, LINE_EVERY);
    }, FIRST_LINE_AFTER);
    return () => {
      clearTimeout(first);
      if (interval) clearInterval(interval);
    };
  }, [active]);
  return line;
}
