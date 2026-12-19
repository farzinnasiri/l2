import type { LanguageCode } from "../learning-profile/languages";

const COMPOSER_HINTS: Record<LanguageCode, readonly string[]> = {
  it: ["Chat with L2…", "Come va?", "Tell L2 about your day…", "Parliamo un po’…", "Ask L2 anything…", "Che si dice?"],
  de: ["Chat with L2…", "Wie geht's?", "Tell L2 about your day…", "Lass uns reden…", "Ask L2 anything…", "Was gibt’s Neues?"],
  es: ["Chat with L2…", "¿Qué tal?", "Tell L2 about your day…", "Hablemos un rato…", "Ask L2 anything…", "¿Qué me cuentas?"],
  fr: ["Chat with L2…", "Ça va ?", "Tell L2 about your day…", "On discute un peu…", "Ask L2 anything…", "Quoi de neuf ?"],
};

export function homeComposerHints(language: LanguageCode): readonly string[] {
  return COMPOSER_HINTS[language];
}
