import type { AdaptivePhrase } from "@/domains/learning-profile/adaptive-copy";
import { selectPhrase } from "@/domains/learning-profile/adaptive-copy";
import type { LanguageCode } from "@/domains/learning-profile/languages";

/** Chat Home-only authored greeting variants, kept out of shared chrome. */
export const CHAT_HOME_GREETING_COPY = {
  "greeting.morning.heyyyNamed": {
    en: "Heyyy, {name}. Good morning ☀️",
    minLevel: 3,
    translations: {
      it: "Ehilà, {name}. Buongiorno ☀️",
      de: "Heyyy, {name}. Guten Morgen ☀️",
      es: "Ey, {name}. Buenos días ☀️",
      fr: "Hé, {name}. Bonjour ☀️",
    },
  },
  "greeting.morning.heyyyAnon": {
    en: "Heyyy. Good morning ☀️",
    minLevel: 3,
    translations: {
      it: "Ehilà. Buongiorno ☀️",
      de: "Heyyy. Guten Morgen ☀️",
      es: "Ey. Buenos días ☀️",
      fr: "Hé. Bonjour ☀️",
    },
  },
  "greeting.morning.upWithVerbs": {
    en: "Look at you, up with the verbs.",
    minLevel: 5,
    translations: {
      it: "Guarda chi si è svegliato per fare i verbi.",
      de: "Sieh mal an, schon bei den Verben unterwegs.",
      es: "Mírate, ya de buena mañana con los verbos.",
      fr: "Regarde-toi, déjà sur les verbes.",
    },
  },
  "greeting.morning.coffeeTime": {
    en: "Coffee and {lang} time? ☕",
    minLevel: 3,
    translations: {
      it: "Caffè e un po' di {lang}? ☕",
      de: "Kaffee und ein bisschen {lang}? ☕",
      es: "¿Café y un poco de {lang}? ☕",
      fr: "Café et un peu de {lang} ? ☕",
    },
  },
  "greeting.morning.regularNamed": {
    en: "Morning, {name}. You're becoming a regular around here.",
    minLevel: 5,
    translations: {
      it: "Buongiorno, {name}. Stai diventando di casa qui.",
      de: "Morgen, {name}. Du wirst hier langsam zum Stammgast.",
      es: "Buenos días, {name}. Te estás volviendo un habitual por aquí.",
      fr: "Bonjour, {name}. Tu deviens un habitué ici.",
    },
  },
  "greeting.morning.regularAnon": {
    en: "Morning. You're becoming a regular around here.",
    minLevel: 5,
    translations: {
      it: "Buongiorno. Stai diventando di casa qui.",
      de: "Morgen. Du wirst hier langsam zum Stammgast.",
      es: "Buenos días. Te estás volviendo un habitual por aquí.",
      fr: "Bonjour. Tu deviens un habitué ici.",
    },
  },
  "greeting.afternoon.ohHeyNamed": {
    en: "Oh hey, {name}. How's the day treating you?",
    minLevel: 4,
    translations: {
      it: "Ehi, {name}. Come va la giornata?",
      de: "Oh hey, {name}. Wie läuft dein Tag?",
      es: "Ey, {name}. ¿Qué tal el día?",
      fr: "Ah salut, {name}. Comment se passe ta journée ?",
    },
  },
  "greeting.afternoon.ohHeyAnon": {
    en: "Oh hey. How's the day treating you?",
    minLevel: 4,
    translations: {
      it: "Ehi. Come va la giornata?",
      de: "Oh hey. Wie läuft dein Tag?",
      es: "Ey. ¿Qué tal el día?",
      fr: "Ah salut. Comment se passe ta journée ?",
    },
  },
  "greeting.afternoon.droppedBy": {
    en: "Look who dropped by.",
    minLevel: 4,
    translations: {
      it: "Guarda chi si vede.",
      de: "Schau mal, wer vorbeischaut.",
      es: "Mira quién se ha pasado por aquí.",
      fr: "Regarde qui voilà.",
    },
  },
  "greeting.afternoon.littleLang": {
    en: "A little afternoon {lang}, huh?",
    minLevel: 3,
    translations: {
      it: "Un po' di {lang} nel pomeriggio, eh?",
      de: "Ein bisschen {lang} am Nachmittag, was?",
      es: "Un poco de {lang} por la tarde, ¿eh?",
      fr: "Un peu de {lang} cet après-midi, hein ?",
    },
  },
  "greeting.evening.named": {
    en: "Evening, {name} 🌙",
    minLevel: 2,
    translations: {
      it: "Buonasera, {name} 🌙",
      de: "Guten Abend, {name} 🌙",
      es: "Buenas tardes, {name} 🌙",
      fr: "Bonsoir, {name} 🌙",
    },
  },
  "greeting.evening.anon": {
    en: "Evening 🌙",
    minLevel: 2,
    translations: {
      it: "Buonasera 🌙",
      de: "Guten Abend 🌙",
      es: "Buenas tardes 🌙",
      fr: "Bonsoir 🌙",
    },
  },
  "greeting.night.owl": {
    en: "Hey, night owl 🦉",
    minLevel: 3,
    translations: {
      it: "Ehi, nottambulo 🦉",
      de: "Hey, Nachteule 🦉",
      es: "Ey, búho nocturno 🦉",
      fr: "Hé, couche-tard 🦉",
    },
  },
  "greeting.night.returnsNamed": {
    en: "Heyyy. {name} the night owl returns.",
    minLevel: 4,
    translations: {
      it: "Ehilà. {name} il nottambulo è tornato.",
      de: "Heyyy. {name}, die Nachteule, ist zurück.",
      es: "Ey. {name}, el búho nocturno, ha vuelto.",
      fr: "Hé. {name}, le couche-tard, est de retour.",
    },
  },
  "greeting.night.returnsAnon": {
    en: "Heyyy. The night owl returns.",
    minLevel: 4,
    translations: {
      it: "Ehilà. Il nottambulo è tornato.",
      de: "Heyyy. Die Nachteule ist zurück.",
      es: "Ey. El búho nocturno ha vuelto.",
      fr: "Hé. Le couche-tard est de retour.",
    },
  },
  "greeting.night.lateNightClub": {
    en: "Welcome to the late-night language club.",
    minLevel: 5,
    translations: {
      it: "Benvenuto nel club notturno delle lingue.",
      de: "Willkommen im Nachtclub der Sprachlerner.",
      es: "Bienvenido al club nocturno de idiomas.",
      fr: "Bienvenue au club nocturne des langues.",
    },
  },
  "greeting.night.likeIt": {
    en: "You again, night owl? I like it.",
    minLevel: 5,
    translations: {
      it: "Ancora tu, nottambulo? Mi piace.",
      de: "Schon wieder du, Nachteule? Gefällt mir.",
      es: "¿Otra vez tú, búho nocturno? Me gusta.",
      fr: "Encore toi, couche-tard ? J'aime bien.",
    },
  },
  "greeting.return.wellWellWell": {
    en: "Well, well, well… look who's back.",
    minLevel: 5,
    translations: {
      it: "Bene, bene, bene… guarda chi è tornato.",
      de: "Na, na, na… schau mal, wer wieder da ist.",
      es: "Vaya, vaya, vaya… mira quién ha vuelto.",
      fr: "Eh bien, eh bien… regarde qui revoilà.",
    },
  },
  "greeting.return.stranger": {
    en: "Hey, stranger. It's genuinely good to see you.",
    minLevel: 5,
    translations: {
      it: "Ehi, estraneo. Sono davvero felice di rivederti.",
      de: "Hey, Fremder. Schön, dich mal wieder zu sehen.",
      es: "Ey, forastero. Me alegra mucho volver a verte.",
      fr: "Hé, étranger. Ça fait vraiment plaisir de te revoir.",
    },
  },
  "greeting.return.backAtItNamed": {
    en: "Back at it, {name}.",
    minLevel: 4,
    translations: {
      it: "Si ricomincia, {name}.",
      de: "Wieder am Start, {name}.",
      es: "De vuelta a ello, {name}.",
      fr: "C'est reparti, {name}.",
    },
  },
  "greeting.return.backAtItAnon": {
    en: "Back at it!",
    minLevel: 4,
    translations: {
      it: "Si ricomincia!",
      de: "Wieder am Start!",
      es: "¡De vuelta a ello!",
      fr: "C'est reparti !",
    },
  },
  "greeting.return.returnsNamed": {
    en: "{name} returns!",
    minLevel: 3,
    translations: {
      it: "{name} è tornato!",
      de: "{name} ist zurück!",
      es: "¡{name} ha vuelto!",
      fr: "{name} est de retour !",
    },
  },
  "greeting.return.returnsAnon": {
    en: "Look who returns!",
    minLevel: 3,
    translations: {
      it: "Guarda chi è tornato!",
      de: "Schau, wer zurückkommt!",
      es: "¡Mira quién ha vuelto!",
      fr: "Regarde qui revient !",
    },
  },
  "greeting.activeToday.backForMore": {
    en: "Back for more? I had a feeling.",
    minLevel: 5,
    translations: {
      it: "Ancora qui? Me lo sentivo.",
      de: "Schon wieder da? Das habe ich geahnt.",
      es: "¿Otra vez aquí? Me lo imaginaba.",
      fr: "Encore partant ? Je m'en doutais.",
    },
  },
  "greeting.battery.chargedNamed": {
    en: "Fully charged and looking dangerous, {name} ⚡",
    minLevel: 5,
    translations: {
      it: "Carico al massimo e pericoloso, {name} ⚡",
      de: "Voll geladen und gefährlich gut drauf, {name} ⚡",
      es: "A tope de energía y peligroso, {name} ⚡",
      fr: "À bloc et prêt à tout, {name} ⚡",
    },
  },
  "greeting.battery.chargedAnon": {
    en: "Fully charged and looking dangerous ⚡",
    minLevel: 5,
    translations: {
      it: "Carico al massimo e pericoloso ⚡",
      de: "Voll geladen und gefährlich gut drauf ⚡",
      es: "A tope de energía y peligroso ⚡",
      fr: "À bloc et prêt à tout ⚡",
    },
  },
  "greeting.battery.sleepy": {
    en: "Your language battery looks a little sleepy today. Relatable.",
    minLevel: 5,
    translations: {
      it: "La tua batteria linguistica sembra un po' assonnata oggi. Ti capisco.",
      de: "Deine Sprachbatterie wirkt heute etwas müde. Kenne ich.",
      es: "Tu batería de idioma parece un poco dormida hoy. Te entiendo.",
      fr: "Ta batterie de langue a l'air un peu fatiguée aujourd'hui. Je comprends.",
    },
  },
  "greeting.weekend.namedMode": {
    en: "Weekend {name} has entered the chat ✨",
    minLevel: 5,
    translations: {
      it: "Il {name} del weekend è entrato in chat ✨",
      de: "Wochenend-{name} hat den Chat betreten ✨",
      es: "El {name} de fin de semana ha entrado en el chat ✨",
      fr: "Le {name} du week-end vient d'arriver ✨",
    },
  },
  "greeting.weekend.anonMode": {
    en: "Weekend mode has entered the chat ✨",
    minLevel: 5,
    translations: {
      it: "La modalità weekend è entrata in chat ✨",
      de: "Der Wochenendmodus hat den Chat betreten ✨",
      es: "El modo fin de semana ha entrado en el chat ✨",
      fr: "Le mode week-end vient d'arriver ✨",
    },
  },
} satisfies Record<string, AdaptivePhrase>;

export type ChatHomeGreetingCopyId = keyof typeof CHAT_HOME_GREETING_COPY;

export function resolveChatHomeGreeting(
  id: ChatHomeGreetingCopyId,
  language: LanguageCode,
  proficiencyLevel: number,
) {
  return selectPhrase(CHAT_HOME_GREETING_COPY[id], language, proficiencyLevel);
}

export function fillGreetingPlaceholders(
  text: string,
  vars: { name?: string | null; lang?: string },
) {
  let filled = text;
  if (vars.name) filled = filled.replaceAll("{name}", vars.name);
  if (vars.lang) filled = filled.replaceAll("{lang}", vars.lang);
  return filled;
}
