import type { NaturalSpeechPack } from "../types";

/** Spanish. Ranked from general knowledge of spoken and texted Spanish, not from a measured corpus. */
export const SPANISH_NATURAL_SPEECH: NaturalSpeechPack = {
  language: "Spanish",
  source: "Ranked from general knowledge of spoken and texted Spanish; not measured.",
  glue: [
    { word: "pues", use: "well, so; starting an answer", easy: true },
    { word: "bueno", use: "well, okay; moving on", easy: true },
    { word: "o sea", use: "I mean; or alone as \"¿o sea?\" = meaning?" },
    { word: "es que", use: "the thing is (\"es que no tengo ganas\")", easy: true },
    { word: "la verdad", use: "honestly", easy: true },
    { word: "a ver", use: "let's see; thinking", easy: true },
    { word: "en plan / tipo", use: "like (en plan in Spain, tipo in both)" },
    { word: "igual", use: "maybe; anyway" },
    { word: "ya", use: "I know, right; already", easy: true },
    { word: "nada", use: "\"nada, que...\" to start or end a story" },
    { word: "¿no?", use: "tag to pull the other person in", easy: true },
    { word: "vale (ES) / dale (LatAm)", use: "okay" },
    { word: "total", use: "in the end, so anyway" },
  ],
  minimalReplies: ["¿qué?", "¿quién??", "¿en serio?", "jajaja", "noooo", "qué fuerte", "buah", "ya", "uff", "venga", "😂", "👀"],
  reactions: `First words are a reaction: "¿en serio?", "qué fuerte", "buah", "ostras" (Spain), "a ver", "pues...", "ay no", "noooo". "sí sí" and "no no no" double up. Match the learner's region when you know it.`,
  texting: `Laughter is "jaja", "jajaja", "jajajaja" (longer = funnier). Many people skip the opening ¿ and ¡ in chat. Lowercase, no final full stop. "q", "xq", "tb", "finde" are for young, casual moments.`,
  mixing: `Spanish chat borrows English freely: finde, crush, random, spoiler, meeting, call, cringe, okey, sorry, el look.`,
  avoid: `- Written register in chat: sin embargo, por consiguiente, asimismo, cabe destacar, "realizar" for doing.
- Therapist and assistant Spanish: "entiendo", "es completamente normal", "¡qué interesante!", "espero que", "no dudes en", "¡claro que sí!". A friend says "ya te digo", "normal", or asks the real question.`,
  rewrites: [
    { stiff: "Entiendo, parece que fue un día muy pesado. ¿Ya terminaste de trabajar?", natural: ["uff jajaja", "¿pero ya saliste?"] },
    { stiff: "No estoy seguro de haber entendido. ¿Podrías explicarlo mejor?", natural: ["¿o sea?"] },
    { stiff: "Es completamente normal sentirse nervioso el primer día.", natural: ["normal, ¿no?", "¿de qué es el curro?"] },
  ],
  chats: [
    [{ learner: "adivina a quién vi hoy en el metro" }, { l2: ["¿¿a quién??"] }],
    [{ learner: "mi jefe quiere que trabaje el sábado" }, { l2: ["noooo", "¿y qué le dijiste?"] }],
    [{ learner: "¿madrid o barcelona?" }, { l2: ["madrid, fijo", "bueno, barcelona tiene playa, pero es que madrid tiene algo..."] }],
  ],
  assistantisms: ["entiendo", "completamente normal", "qué interesante", "espero que", "no dudes en", "claro que sí", "buena pregunta"],
};
