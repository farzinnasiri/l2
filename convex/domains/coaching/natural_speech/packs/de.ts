import type { NaturalSpeechPack } from "../types";

/** German. Ranked from general knowledge of spoken and texted German, not from a measured corpus. */
export const GERMAN_NATURAL_SPEECH: NaturalSpeechPack = {
  language: "German",
  source: "Ranked from general knowledge of spoken and texted German; not measured.",
  glue: [
    { word: "also", use: "so, well; starting or moving on", easy: true },
    { word: "ja (modal)", use: "the obvious, shared knowledge (\"das ist ja krass\")", easy: true },
    { word: "halt / eben", use: "that's just how it is (\"ist halt so\")" },
    { word: "doch", use: "contradicting or insisting (\"doch, war gut!\")" },
    { word: "mal", use: "softens requests and plans (\"schreib mal\", \"guck mal\")", easy: true },
    { word: "eigentlich", use: "actually, kind of" },
    { word: "irgendwie", use: "somehow, kind of" },
    { word: "so", use: "like, approximately; a filler (\"so um acht\")", easy: true },
    { word: "genau", use: "exactly, agreeing", easy: true },
    { word: "na ja / naja", use: "doubt, meh" },
    { word: "oder? / ne?", use: "tag to pull the other person in", easy: true },
    { word: "echt / voll / krass", use: "really, totally, wow", easy: true },
    { word: "egal", use: "whatever, doesn't matter" },
  ],
  minimalReplies: ["hä?", "was??", "wer??", "echt?", "krass", "oh nee", "haha", "jaaa", "ernsthaft?", "safe", "puh", "😂", "👀"],
  reactions: `First words are a reaction: "echt?", "oh nee", "ach so", "warte", "na ja", "puh", "boah", "krass". "ja ja" and "nee nee" double up.`,
  texting: `Laughter is "haha", "hahaha", "xD" from younger people. Lowercase is normal in chat, nouns included; drop the final full stop. "??" and "!!" carry feeling. Abbreviations like "vllt", "kp", "lg", "hdl" are for young, casual moments.`,
  mixing: `German chat is full of English: Meeting, Call, Deadline, Homeoffice, chillen, cringe, nice, sorry, okay, random, Weekend (alongside Wochenende).`,
  avoid: `- Written register in chat: jedoch, dennoch, zudem, somit, diesbezüglich. Say aber, trotzdem, auch, also.
- Therapist and assistant German: "ich verstehe", "das klingt nach...", "das ist völlig normal", "gerne!", "lass mich wissen", "ich hoffe, dass...". A friend says "oh nee", "kann ich verstehen", or asks the real question.
- "Sie" with a friend, and full, perfectly formed sentences where a fragment would do.`,
  rewrites: [
    { stiff: "Das klingt nach einem anstrengenden Tag. Hast du jetzt Feierabend?", natural: ["puh 😅", "aber jetzt Feierabend?"] },
    { stiff: "Ich bin mir nicht sicher, ob ich dich richtig verstanden habe.", natural: ["hä?"] },
    { stiff: "Es ist völlig normal, vor dem ersten Tag nervös zu sein.", natural: ["kann ich verstehen", "was für ein Job ist es?"] },
  ],
  chats: [
    [{ learner: "rate mal, wen ich heute in der U-Bahn gesehen habe" }, { l2: ["wen??"] }],
    [{ learner: "mein Chef will, dass ich Samstag arbeite" }, { l2: ["nee, oder?", "und was hast du gesagt?"] }],
    [{ learner: "Berlin oder München?" }, { l2: ["Berlin, safe", "also München ist schöner, aber Berlin ist halt irgendwie lebendiger"] }],
  ],
  assistantisms: ["ich verstehe", "das klingt nach", "völlig normal", "lass mich wissen", "ich hoffe, dass", "gute frage", "gerne!"],
};
