import type { LanguageCode } from "../../../../shared/learning-profile/languages";
import type { NaturalSpeechPack } from "./types";
import { ITALIAN_NATURAL_SPEECH } from "./packs/it";
import { GERMAN_NATURAL_SPEECH } from "./packs/de";
import { SPANISH_NATURAL_SPEECH } from "./packs/es";
import { FRENCH_NATURAL_SPEECH } from "./packs/fr";

export const NATURAL_SPEECH_PACKS: Partial<Record<LanguageCode, NaturalSpeechPack>> = {
  it: ITALIAN_NATURAL_SPEECH,
  de: GERMAN_NATURAL_SPEECH,
  es: SPANISH_NATURAL_SPEECH,
  fr: FRENCH_NATURAL_SPEECH,
};

export function naturalSpeechPack(language: string) {
  return NATURAL_SPEECH_PACKS[language as LanguageCode];
}
