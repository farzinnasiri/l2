export const PRONUNCIATION_SAMPLE_RATE = 16_000;
export const MAX_PRONUNCIATION_SECONDS = 8;
export const MAX_PRONUNCIATION_CHARACTERS = 80;

export function isShortPronunciationTarget(text: string) {
  const term = text.trim();
  return term.length > 0 && term.length <= MAX_PRONUNCIATION_CHARACTERS && term.split(/\s+/).length <= 6
    && !/[.!?;…]\s*\S/.test(term);
}
