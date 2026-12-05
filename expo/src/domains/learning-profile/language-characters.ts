import type { LanguageCode } from "@shared/learning-profile/languages";

export const SPECIAL_CHARACTERS: Record<LanguageCode, { label: string; characters: string[] }> = {
  it: { label: "Italian", characters: ["à", "è", "é", "ì", "ò", "ù"] },
  de: { label: "German", characters: ["ä", "ö", "ü", "ß"] },
  es: { label: "Spanish", characters: ["á", "é", "í", "ñ", "ó", "ú", "¿", "¡"] },
  fr: { label: "French", characters: ["à", "â", "ç", "é", "è", "ê", "ë", "î", "ï", "ô", "ù", "û", "ü", "œ"] },
};
