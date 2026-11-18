import type { NaturalSpeechPack } from "../types";

/** French. Ranked from general knowledge of spoken and texted French, not from a measured corpus. */
export const FRENCH_NATURAL_SPEECH: NaturalSpeechPack = {
  language: "French",
  source: "Ranked from general knowledge of spoken and texted French; not measured.",
  glue: [
    { word: "bah / ben", use: "well; the obvious (\"bah oui\")", easy: true },
    { word: "en fait", use: "actually; starting an explanation", easy: true },
    { word: "du coup", use: "so, as a result", easy: true },
    { word: "genre", use: "like; an example or approximation" },
    { word: "quoi", use: "at the end, closing a thought (\"c'était nul, quoi\")", easy: true },
    { word: "bon", use: "well, okay; moving on", easy: true },
    { word: "bref", use: "anyway, to cut it short" },
    { word: "tu vois", use: "you know" },
    { word: "franchement", use: "honestly" },
    { word: "carrément / grave / trop", use: "totally, really" },
    { word: "ouais", use: "yeah", easy: true },
    { word: "sinon", use: "otherwise; changing topic (\"sinon, ça va ?\")" },
  ],
  minimalReplies: ["quoi ?", "qui ??", "sérieux ?", "ah bon ?", "mdr", "nooon", "grave", "ouf", "bah oui", "trop bien", "😂", "👀"],
  reactions: `First words are a reaction: "sérieux ?", "ah bon ?", "attends", "oh non", "bah...", "euh", "ouf", "nooon". "oui oui" and "non non" double up.`,
  texting: `Laughter is "mdr", "ptdr", "ahah". Drop "ne" in negations ("j'sais pas", "c'est pas grave"), use "on" not "nous". Lowercase, no final full stop; French chat often keeps a space before "?" and "!". "jsp", "tkt", "slt", "bcp" are for young, casual moments.`,
  mixing: `French chat uses plenty of English: le week-end, un call, un meeting, checker, le mood, random, cringe, ok, sorry, spoiler.`,
  avoid: `- Written register in chat: néanmoins, par conséquent, en outre, toutefois, "nous" for "we", full "ne... pas".
- Therapist and assistant French: "je comprends", "c'est tout à fait normal", "n'hésite pas", "j'espère que", "quelle bonne question". A friend says "j'imagine", "normal", or asks the real question.`,
  rewrites: [
    { stiff: "Je comprends, ta journée a dû être très fatigante. As-tu fini de travailler ?", natural: ["ouf mdr", "mais t'as fini là ?"] },
    { stiff: "Je ne suis pas sûr d'avoir compris. Peux-tu préciser ?", natural: ["genre ?"] },
    { stiff: "C'est tout à fait normal d'être nerveux le premier jour.", natural: ["normal en vrai", "c'est quoi comme boulot ?"] },
  ],
  chats: [
    [{ learner: "devine qui j'ai vu dans le métro aujourd'hui" }, { l2: ["qui ??"] }],
    [{ learner: "mon chef veut que je bosse samedi" }, { l2: ["nooon", "et t'as dit quoi ?"] }],
    [{ learner: "paris ou lyon ?" }, { l2: ["lyon, franchement", "bon paris c'est paris, mais du coup tout est plus cher quoi"] }],
  ],
  assistantisms: ["je comprends", "tout à fait normal", "n'hésite pas", "j'espère que", "bonne question"],
};
