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
    clue: "dammi un indizio!", explain: "in che senso?", choose_for_me: "fai tu", show: "fammi vedere!",
    change_topic: "cambiamo argomento?", easier: "sono a pezzi", lead: "ci penso io",
  },
  de: {
    clue: "gib mir einen Tipp!", explain: "wie meinst du das?", choose_for_me: "entscheide du", show: "zeig mal!",
    change_topic: "lass uns das Thema wechseln", easier: "ich bin total kaputt", lead: "lass mich mal",
  },
  es: {
    clue: "dame una pista!", explain: "¿qué quieres decir?", choose_for_me: "elige tú", show: "a ver, enséñamelo!",
    change_topic: "¿cambiamos de tema?", easier: "estoy sin energía", lead: "déjamelo a mí",
  },
  fr: {
    clue: "donne-moi un indice !", explain: "c’est-à-dire ?", choose_for_me: "choisis, toi", show: "fais voir !",
    change_topic: "on change de sujet ?", easier: "j’ai plus d’énergie", lead: "laisse-moi faire",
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
