import type { LanguageCode } from "../../../../shared/learning-profile/languages";
import type { ZoneIntent, ZoneItem } from "./types";

const GLOSS: Record<ZoneIntent, string> = {
  clue: "Give me a clue",
  explain: "What do you mean?",
  choose_for_me: "You choose",
  show: "Show me",
  change_topic: "Let’s change the subject",
  easier: "I’m wiped out",
  lead: "Leave this one to me",
};

const SAID: Record<LanguageCode, Record<ZoneIntent, string>> = {
  it: {
    clue: "Dammi un indizio!", explain: "In che senso?", choose_for_me: "Fai tu.", show: "Fammi vedere!",
    change_topic: "Cambiamo argomento?", easier: "Sono a pezzi.", lead: "Ci penso io.",
  },
  de: {
    clue: "Gib mir einen Tipp!", explain: "Wie meinst du das?", choose_for_me: "Entscheide du.", show: "Zeig mal!",
    change_topic: "Lass uns das Thema wechseln.", easier: "Ich bin total kaputt.", lead: "Lass mich mal.",
  },
  es: {
    clue: "¡Dame una pista!", explain: "¿Qué quieres decir?", choose_for_me: "Elige tú.", show: "¡A ver, enséñamelo!",
    change_topic: "¿Cambiamos de tema?", easier: "Estoy sin energía.", lead: "Déjamelo a mí.",
  },
  fr: {
    clue: "Donne-moi un indice !", explain: "C’est-à-dire ?", choose_for_me: "Choisis, toi.", show: "Fais voir !",
    change_topic: "On change de sujet ?", easier: "Je n’ai plus d’énergie.", lead: "Laisse-moi faire.",
  },
};

/** The replies that make L2 do something. Each one is also language the learner picks up by using it. */
export function intentItems(language: LanguageCode): ZoneItem[] {
  return (Object.keys(GLOSS) as ZoneIntent[]).map((intent) => ({
    key: `intent-${intent}`,
    kind: "intent",
    intent,
    text: SAID[language][intent],
    gloss: GLOSS[intent],
    note: "",
    forms: [SAID[language][intent].toLocaleLowerCase().replace(/[¡!¿?.\s]+$/u, "").replace(/^[¡¿]/u, "")],
    cloze: [],
    level: 1,
    by: "you",
  }));
}
