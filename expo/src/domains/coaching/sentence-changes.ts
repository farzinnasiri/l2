export type SentencePart = { text: string; changed: boolean };

const wordKey = (word: string) => word.normalize('NFC').toLocaleLowerCase().replace(/[^\p{L}\p{N}’']+/gu, '');

/** Marks the words that differ between a learner's sentence and its correction. Capitals and punctuation don't count. */
export function sentenceChanges(before: string, after: string): { before: SentencePart[]; after: SentencePart[] } {
  const left = before.trim().split(/\s+/u).filter(Boolean);
  const right = after.trim().split(/\s+/u).filter(Boolean);
  const same = (i: number, j: number) => wordKey(left[i]!) === wordKey(right[j]!);
  // Longest run of shared words, kept in order.
  const shared = Array.from({ length: left.length + 1 }, () => new Array<number>(right.length + 1).fill(0));
  for (let i = left.length - 1; i >= 0; i -= 1) {
    for (let j = right.length - 1; j >= 0; j -= 1) {
      shared[i]![j] = same(i, j) ? shared[i + 1]![j + 1]! + 1 : Math.max(shared[i + 1]![j]!, shared[i]![j + 1]!);
    }
  }
  const keptLeft = new Set<number>();
  const keptRight = new Set<number>();
  for (let i = 0, j = 0; i < left.length && j < right.length;) {
    if (same(i, j)) { keptLeft.add(i); keptRight.add(j); i += 1; j += 1; }
    else if (shared[i + 1]![j]! >= shared[i]![j + 1]!) i += 1;
    else j += 1;
  }
  return {
    before: left.map((text, index) => ({ text, changed: !keptLeft.has(index) })),
    after: right.map((text, index) => ({ text, changed: !keptRight.has(index) })),
  };
}
