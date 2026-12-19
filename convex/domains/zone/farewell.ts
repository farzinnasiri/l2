import type { LanguageCode } from "../../../shared/learning-profile/languages";

const GOOD_NIGHT: Record<LanguageCode, string> = { it: "Buonanotte", de: "Gute Nacht", es: "Buenas noches", fr: "Bonne nuit" };
const SEE_YOU: Record<LanguageCode, string> = { it: "A dopo", de: "Bis später", es: "Hasta luego", fr: "À plus tard" };
const SEE_YOU_TOMORROW: Record<LanguageCode, string> = { it: "A domani", de: "Bis morgen", es: "Hasta mañana", fr: "À demain" };

const EVENING_FROM = 18 * 60;
const NIGHT_FROM = 21 * 60;
const NIGHT_UNTIL = 5 * 60;

export function farewellAt(localMinute: number, language: LanguageCode) {
  if (localMinute >= NIGHT_FROM || localMinute < NIGHT_UNTIL) {
    return { title: `${GOOD_NIGHT[language]}.`, leave: "Good night" };
  }
  if (localMinute >= EVENING_FROM) return { title: `${SEE_YOU_TOMORROW[language]}.`, leave: "Done" };
  return { title: `${SEE_YOU[language]}.`, leave: "Done" };
}
