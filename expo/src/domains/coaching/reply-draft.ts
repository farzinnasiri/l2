import { extractProductionContinuation, extractProductionSlotHint, productionAssistanceTextKey } from '@shared/coaching/production_assistance';

type Selection = { start: number; end: number };

const OPEN_END = /[\s(\[{«“¿¡]$/u;
const CLOSING_START = /^[\s,.;:!?…)}\]»”]/u;
const ELIDED_WORD = /(?:^|[\s(«“])(?!po['’])\p{L}+['’]$/iu;

function opensWithVowelSound(text: string) {
  return /^[aeiouhœæ]/iu.test(text.normalize('NFD'));
}

function spaceBetween(before: string, after: string) {
  if (!before || !after || OPEN_END.test(before) || CLOSING_START.test(after)) return '';
  return ELIDED_WORD.test(before) && opensWithVowelSound(after) ? '' : ' ';
}

export function insertIntoDraft(draft: string, selection: Selection, text: string) {
  const start = Math.min(selection.start, draft.length);
  const before = draft.slice(0, start);
  const after = draft.slice(Math.max(start, Math.min(selection.end, draft.length)));
  const insertion = text.trim();
  const head = before + spaceBetween(before, insertion) + insertion;
  return { draft: head + spaceBetween(head, after) + after, cursor: head.length };
}

export function withoutWordsAlreadyBefore(before: string, phrase: string) {
  const continuation = extractProductionContinuation(before, phrase);
  return continuation ? extractProductionSlotHint(before, continuation) : phrase.trim();
}

export function openSentenceStart(start: string) {
  const text = start.trim();
  return /['’]$/u.test(text) ? text : text + ' ';
}

export function beginsWithWords(text: string, opening: string) {
  const whole = productionAssistanceTextKey(text).toLocaleLowerCase();
  const first = productionAssistanceTextKey(opening).toLocaleLowerCase();
  if (!first || !whole.startsWith(first)) return false;
  return /['’]$/u.test(first) || !/^[\p{L}\p{N}]/u.test(whole.slice(first.length));
}

export function replacingLosesDraft(draft: string, replacement: string) {
  return Boolean(draft.trim()) && !beginsWithWords(replacement, draft);
}
