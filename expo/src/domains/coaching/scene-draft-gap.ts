import { extractProductionContinuation } from '@shared/coaching/production_assistance';

type Selection = { start: number; end: number };

export function sceneDraftGap(draft: string, selection: Selection) {
  const { start, end } = selection;
  const text = draft.slice(start, end);
  const selected = text.trim();
  const from = selected ? start + text.indexOf(selected) : start;
  const to = from + selected.length;
  const before = draft.slice(0, from);
  const after = draft.slice(to);
  const remaining = Math.max(0, 498 - selected.length);
  const left = Math.min(before.length, Math.max(Math.ceil(remaining / 2), remaining - after.length));
  const context = before.slice(before.length - left) + '⟦' + selected.slice(0, 498) + '⟧' + after.slice(0, remaining - left);
  return { draft, selection: { start: from, end: to }, selected, before, after, context };
}

export function phraseForGap(gap: ReturnType<typeof sceneDraftGap>, chunk: string) {
  const candidate = extractProductionContinuation(gap.before, chunk.replace(/[⟦⟧]/gu, ''));
  const suffix = gap.after.trim();
  if (!suffix || !candidate.endsWith(suffix)) return candidate;
  const prefix = candidate.slice(0, candidate.length - suffix.length);
  return /\s$/u.test(prefix) || /^[,.;:!?…]/u.test(suffix) ? prefix.trim() : candidate;
}
