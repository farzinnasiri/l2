import type { LanguageCode } from "../../../src/domains/learning-profile/languages";
import type { CatchUpPeriod } from "../../../src/domains/learning-plan/catch-up";

// Authored openings avoid making the learner wait for a model before speaking.
// Subsequent replies adapt through the Journey prompt and existing Coach Style.
const OPENINGS: Record<
  LanguageCode,
  Record<CatchUpPeriod, [string, string]>
> = {
  it: {
    morning: [
      "Buongiorno! Che cosa hai in programma oggi?",
      "Buongiorno! Qual è la cosa più importante che hai in programma oggi?",
    ],
    afternoon: [
      "Ehi, come sta andando la giornata?",
      "Eccoti! Com'è andata la giornata finora?",
    ],
    evening: [
      "Ehi, com'è andata oggi?",
      "Eccoti! Qual è la cosa più importante che ti è successa oggi?",
    ],
  },
  de: {
    morning: [
      "Guten Morgen! Was hast du heute vor?",
      "Guten Morgen! Was ist das Wichtigste, das du heute vorhast?",
    ],
    afternoon: [
      "Hey, wie läuft dein Tag?",
      "Da bist du ja! Wie ist dein Tag bisher gelaufen?",
    ],
    evening: [
      "Hey, wie war dein Tag?",
      "Da bist du ja! Was war heute das Wichtigste für dich?",
    ],
  },
  es: {
    morning: [
      "¡Buenos días! ¿Qué planes tienes para hoy?",
      "¡Buenos días! ¿Qué es lo más importante que tienes pensado hacer hoy?",
    ],
    afternoon: [
      "¡Hola! ¿Qué tal va tu día?",
      "¡Aquí estás! ¿Cómo te ha ido el día hasta ahora?",
    ],
    evening: [
      "¡Hola! ¿Qué tal tu día?",
      "¡Aquí estás! ¿Qué es lo más importante que te ha pasado hoy?",
    ],
  },
  fr: {
    morning: [
      "Bonjour ! Qu'est-ce que tu as prévu aujourd'hui ?",
      "Bonjour ! Quelle est la chose la plus importante que tu as prévue aujourd'hui ?",
    ],
    afternoon: [
      "Salut ! Comment se passe ta journée ?",
      "Te voilà ! Comment s'est passée ta journée jusqu'ici ?",
    ],
    evening: [
      "Salut ! Comment s'est passée ta journée ?",
      "Te voilà ! Quelle est la chose la plus importante qui t'est arrivée aujourd'hui ?",
    ],
  },
};

export function catchUpOpening(
  language: LanguageCode,
  period: CatchUpPeriod,
  proficiency: number,
  returning: boolean,
) {
  if (returning)
    return {
      it: "Eccoti di nuovo! Com'è andata da quando ci siamo sentiti?",
      de: "Da bist du wieder! Wie ist es seit unserem letzten Gespräch gelaufen?",
      es: "¡Has vuelto! ¿Cómo te ha ido desde que hablamos?",
      fr: "Te revoilà ! Comment ça s'est passé depuis notre dernière conversation ?",
    }[language];
  return OPENINGS[language][period][proficiency <= 2 ? 0 : 1];
}
