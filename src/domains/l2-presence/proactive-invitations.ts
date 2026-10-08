import type { LanguageCode } from "@/domains/learning-profile/languages";
import type { ProactiveInvitation } from "@/domains/l2-presence/model";

export const PROACTIVE_HOME_INVITATION_CHANCE = 0.8;
export const PROACTIVE_HOME_INVITATION_MIN_DELAY_MS = 5_000;
export const PROACTIVE_HOME_INVITATION_MAX_DELAY_MS = 10 * 60_000;

export type ProactiveInvitationPeriod = "morning" | "afternoon" | "evening" | "late" | "anytime";

export type ProactiveInvitationTemplate = {
  id: string;
  language: LanguageCode;
  periods: readonly ProactiveInvitationPeriod[];
  minLevel: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  maxLevel?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  requiresName?: boolean;
  text: string;
};

// These are written for each language, not translated from one source list.
export const PROACTIVE_INVITATION_TEMPLATES: readonly ProactiveInvitationTemplate[] = [
  { id: "it-anytime-zero", language: "it", periods: ["anytime"], minLevel: 0, maxLevel: 0, text: "Ciao! Want to try a little Italian together?" },
  { id: "es-anytime-zero", language: "es", periods: ["anytime"], minLevel: 0, maxLevel: 0, text: "Hola! Want to try a little Spanish together?" },
  { id: "de-anytime-zero", language: "de", periods: ["anytime"], minLevel: 0, maxLevel: 0, text: "Hallo! Want to try a little German together?" },
  { id: "fr-anytime-zero", language: "fr", periods: ["anytime"], minLevel: 0, maxLevel: 0, text: "Bonjour! Want to try a little French together?" },
  { id: "it-morning-name", language: "it", periods: ["morning"], minLevel: 1, requiresName: true, text: "Ciaooo {name}, come va stamattina?" },
  { id: "it-morning-coffee", language: "it", periods: ["morning"], minLevel: 2, text: "Buongiornooo. Hai già ingranato o sei ancora in modalità caffè?" },
  { id: "it-afternoon-day", language: "it", periods: ["afternoon"], minLevel: 1, requiresName: true, text: "Ehiii {name}, come sta andando la giornata?" },
  { id: "it-afternoon-break", language: "it", periods: ["afternoon"], minLevel: 1, text: "Piccola pausa italiana?" },
  { id: "it-evening-tonight", language: "it", periods: ["evening"], minLevel: 1, text: "Come va stasera?" },
  { id: "it-evening-day", language: "it", periods: ["evening"], minLevel: 2, text: "Ehi, com’è andata oggi?" },
  { id: "it-late-awake", language: "it", periods: ["late"], minLevel: 2, text: "Ancora in giro a quest’ora?" },
  { id: "it-anytime-there", language: "it", periods: ["anytime"], minLevel: 1, text: "Oh, eccoti qua." },
  { id: "it-anytime-news", language: "it", periods: ["anytime"], minLevel: 2, text: "Ehiii… che si dice?" },
  { id: "it-anytime-good", language: "it", periods: ["anytime"], minLevel: 2, text: "Dimmi una cosa bella di oggi." },

  { id: "de-morning-name", language: "de", periods: ["morning"], minLevel: 1, requiresName: true, text: "Na {name}, wie geht’s dir heute?" },
  { id: "de-morning-coffee", language: "de", periods: ["morning"], minLevel: 2, text: "Morgen! Schon wach oder noch im Kaffeemodus?" },
  { id: "de-afternoon-day", language: "de", periods: ["afternoon"], minLevel: 1, text: "Na, wie läuft dein Tag bisher?" },
  { id: "de-afternoon-break", language: "de", periods: ["afternoon"], minLevel: 1, text: "Kurze Deutschpause?" },
  { id: "de-evening-day", language: "de", periods: ["evening"], minLevel: 2, text: "Und, wie war dein Tag?" },
  { id: "de-evening-plans", language: "de", periods: ["evening"], minLevel: 2, text: "Na, was geht heute Abend?" },
  { id: "de-late-awake", language: "de", periods: ["late"], minLevel: 2, text: "Noch wach?" },
  { id: "de-anytime-there", language: "de", periods: ["anytime"], minLevel: 1, text: "Da bist du ja." },
  { id: "de-anytime-news", language: "de", periods: ["anytime"], minLevel: 2, text: "Na du, was gibt’s Neues?" },
  { id: "de-anytime-good", language: "de", periods: ["anytime"], minLevel: 2, text: "Erzähl mal: Was war heute gut?" },

  { id: "es-morning-name", language: "es", periods: ["morning"], minLevel: 1, requiresName: true, text: "Holaaa {name}, ¿cómo va el día?" },
  { id: "es-morning-moving", language: "es", periods: ["morning"], minLevel: 2, text: "Buenos días. ¿Ya estás en marcha?" },
  { id: "es-afternoon-everything", language: "es", periods: ["afternoon"], minLevel: 1, text: "Ey, ¿qué tal va todo?" },
  { id: "es-afternoon-break", language: "es", periods: ["afternoon"], minLevel: 1, text: "¿Un ratito de español?" },
  { id: "es-evening-day", language: "es", periods: ["evening"], minLevel: 2, text: "Holaaa, ¿cómo te ha ido hoy?" },
  { id: "es-evening-night", language: "es", periods: ["evening"], minLevel: 1, text: "¿Qué tal la noche?" },
  { id: "es-late-around", language: "es", periods: ["late"], minLevel: 2, text: "¿Sigues por aquí a estas horas?" },
  { id: "es-anytime-there", language: "es", periods: ["anytime"], minLevel: 1, text: "Mira quién apareció." },
  { id: "es-anytime-tell", language: "es", periods: ["anytime"], minLevel: 1, text: "Oye, cuéntame algo." },
  { id: "es-anytime-good", language: "es", periods: ["anytime"], minLevel: 2, text: "Cuéntame algo bueno de hoy." },

  { id: "fr-morning-name", language: "fr", periods: ["morning"], minLevel: 1, requiresName: true, text: "Coucou {name}, ça va aujourd’hui ?" },
  { id: "fr-morning-start", language: "fr", periods: ["morning"], minLevel: 2, text: "Bonjour. Ça démarre comment, cette journée ?" },
  { id: "fr-afternoon-day", language: "fr", periods: ["afternoon"], minLevel: 1, text: "Alors, ta journée se passe bien ?" },
  { id: "fr-afternoon-break", language: "fr", periods: ["afternoon"], minLevel: 1, text: "Une mini-pause en français ?" },
  { id: "fr-evening-day", language: "fr", periods: ["evening"], minLevel: 2, text: "Coucou, comment s’est passée ta journée ?" },
  { id: "fr-evening-tonight", language: "fr", periods: ["evening"], minLevel: 1, text: "Alors, ça va ce soir ?" },
  { id: "fr-late-around", language: "fr", periods: ["late"], minLevel: 2, text: "Encore là à cette heure-ci ?" },
  { id: "fr-anytime-there", language: "fr", periods: ["anytime"], minLevel: 1, text: "Ah, te voilà." },
  { id: "fr-anytime-news", language: "fr", periods: ["anytime"], minLevel: 2, text: "Hey, quoi de neuf ?" },
  { id: "fr-anytime-good", language: "fr", periods: ["anytime"], minLevel: 2, text: "Raconte-moi un petit truc sympa de ta journée." },
] as const;

export function proactiveInvitationPeriod(localHour: number): ProactiveInvitationPeriod {
  if (localHour >= 5 && localHour < 12) return "morning";
  if (localHour >= 12 && localHour < 18) return "afternoon";
  if (localHour >= 18 && localHour < 23) return "evening";
  return "late";
}

export function firstNameForProactiveInvitation(displayName?: string | null) {
  const candidate = displayName?.trim().split(/\s+/)[0] ?? "";
  return candidate.replace(/[^\p{L}\p{M}'’-]/gu, "").slice(0, 40);
}

export function renderProactiveInvitation(template: ProactiveInvitationTemplate, name?: string | null) {
  return template.text.replace("{name}", firstNameForProactiveInvitation(name));
}

export function proactiveInvitationTemplateById(templateId: string) {
  return PROACTIVE_INVITATION_TEMPLATES.find((template) => template.id === templateId);
}

export function selectProactiveInvitation(input: {
  language: LanguageCode;
  proficiencyLevel: number;
  localHour: number;
  name?: string | null;
  random?: () => number;
}): ProactiveInvitation {
  const period = proactiveInvitationPeriod(input.localHour);
  const name = firstNameForProactiveInvitation(input.name);
  const candidates = PROACTIVE_INVITATION_TEMPLATES.filter((template) => (
    template.language === input.language
    && template.minLevel <= input.proficiencyLevel
    && (template.maxLevel === undefined || input.proficiencyLevel <= template.maxLevel)
    && (template.periods.includes(period) || template.periods.includes("anytime"))
    && (!template.requiresName || Boolean(name))
  ));
  const random = input.random ?? Math.random;
  const template = candidates[Math.floor(random() * candidates.length)] ?? candidates[0];
  if (!template) throw new Error(`No proactive invitation templates for ${input.language}`);
  return { templateId: template.id, text: renderProactiveInvitation(template, name) };
}

export function shouldPlanProactiveHomeInvitation(random: () => number = Math.random) {
  return random() < PROACTIVE_HOME_INVITATION_CHANCE;
}

export function proactiveHomeInvitationDelay(random: () => number = Math.random) {
  const timing = random();
  const [minimum, maximum] = timing < 0.5
    ? [PROACTIVE_HOME_INVITATION_MIN_DELAY_MS, 30_000]
    : timing < 0.8
      ? [30_000, 3 * 60_000]
      : [3 * 60_000, PROACTIVE_HOME_INVITATION_MAX_DELAY_MS];
  return Math.round(minimum + random() * (maximum - minimum));
}
