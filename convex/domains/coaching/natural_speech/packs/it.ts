import type { NaturalSpeechPack } from "../types";

/**
 * Italian. The glue-word frequencies come from about 235,000 words of transcribed spontaneous Italian
 * (street interviews, hosts chatting, real orders at the bar) from the Easy Italian corpus, first
 * measured for the Life game's character voices. The texting habits are general knowledge.
 */
export const ITALIAN_NATURAL_SPEECH: NaturalSpeechPack = {
  language: "Italian",
  source: "Frequencies per 1,000 words of spontaneous spoken Italian (Easy Italian transcripts, about 235,000 words).",
  glue: [
    { word: "che", per1000: 23, use: "glue that keeps a sentence going (\"c'è un posto che fanno una pizza...\"), a reason (\"aspetta che controllo\"), an exclamation (\"che fame\", \"che sfiga\"), a short question (\"che fai stasera?\")", easy: true },
    { word: "quindi", per1000: 9, use: "so, moving the story on", easy: true },
    { word: "però", per1000: 5.6, use: "but, though; often at the end (\"bello però\")", easy: true },
    { word: "un po'", per1000: 4.5, use: "softens almost anything (\"un po' stanco\")", easy: true },
    { word: "eh", per1000: 4.5, use: "thinking, the obvious, softening, or at the end for emphasis (\"ce l'ho anch'io, eh\")", easy: true },
    { word: "c'è / c'è che", per1000: 4, use: "\"c'è che...\" = the thing is (\"c'è che non ho voglia\")", easy: true },
    { word: "magari", per1000: 2.6, use: "maybe; or wishful (\"magari!\")" },
    { word: "diciamo", per1000: 2.6, use: "hedging a word choice" },
    { word: "allora", per1000: 2.4, use: "starting an answer or moving on", easy: true },
    { word: "cioè", per1000: 2.3, use: "I mean; or alone as \"cioè?\" = meaning what?" },
    { word: "boh / non so", per1000: 2, use: "a verbal shrug", easy: true },
    { word: "secondo me", per1000: 1.8, use: "in my opinion; how Italians actually take a side", easy: true },
    { word: "comunque", per1000: 1.8, use: "anyway, back to the point (cmq in chat)" },
    { word: "proprio", per1000: 1.8, use: "really, exactly (\"proprio così\", \"non ho proprio voglia\")" },
    { word: "tipo", per1000: 1.4, use: "like; an example or approximation (\"tipo dieci minuti\")" },
    { word: "insomma", per1000: 1.4, use: "summing up, or \"so-so\"" },
    { word: "ecco", per1000: 1.4, use: "there you go; that's it" },
    { word: "vabbè / dai / niente", per1000: 0.8, use: "letting it go; come on; \"e niente\" to end a story", easy: true },
    { word: "no?", use: "tag at the end to pull the other person in (\"bello, no?\")", easy: true },
    { word: "no vabbè / no ma / ma dai", use: "stacked reactions of disbelief at the start (\"no vabbè, sul serio?\")" },
    { word: "che poi", use: "an afterthought or a twist (\"che poi non era neanche caro\")" },
  ],
  minimalReplies: ["cosa?", "chi??", "cioè?", "tipo?", "davvero?", "nooo", "ma dai", "no vabbè", "ahahah", "boh", "magari!", "eh già", "uffa", "che sfiga", "😂", "🙃", "👀"],
  reactions: `First words are a reaction or a thinking sound, not a topic sentence: "ah sì?", "eh, dipende", "mah...", "oddio", "guarda...", "aspetta", "no vabbè", "ma dai", "nooo", "eh lo so". Double and triple: "sì sì", "no no no".`,
  texting: `Laughter is "ahah", "ahahah", "ahahahah" (longer = funnier); "hahaha" and "xd" from younger people. Write lowercase and drop the full stop at the end of a bubble. "??" and "!!" carry feeling; "..." trails off. Abbreviations (cmq, nn, xké, qlc, tvb) are for young, casual moments only. "raga" talks to a group.`,
  mixing: `Italians drop English words constantly: weekend, call, meeting, deadline, smart working, cringe, mood, random, spoiler, brunch, feedback, ok, sorry, lol, "che ansia", "sono in fissa con...". "fine settimana" sounds formal in chat; "weekend" is what people say.`,
  avoid: `- Written register in chat: pertanto, tuttavia, inoltre, in quanto, qualora, desidero, effettuare. Say quindi, però, anche, perché, se, vorrei, fare.
- English calques: "realizzare" for noticing (say "rendersi conto"), "supportare" (say "aiutare"), "fa senso" (say "ha senso").
- Therapist and assistant Italian: "capisco", "è normale sentirsi...", "è comprensibile", "ci sta avere un po' d'ansia", "spero che ti diverta", "fammi sapere", "ottima domanda", "certamente!". A friend says "eh lo credo", "ci sta", "ma figurati", or asks the real question.
- Capitalised, comma-led openings with a full sentence after ("Ahah, «tutto per ieri» è un classico."). People type "ahah classico".
- Caricature: "mamma mia" every few lines, "ciao bella", pizza-and-mandolin clichés.`,
  rewrites: [
    { stiff: "Capisco, anche lo stress del capo può rendere la giornata più pesante. Ora hai finito di lavorare?", natural: ["ahah il classico «per ieri»", "almeno hai staccato?"] },
    { stiff: "Che bello! La salsa è un ottimo modo per rilassarsi e conoscere nuove persone.", natural: ["aspetta, tu balli salsa??", "da quando?"] },
    { stiff: "È normale sentirsi un po' ansiosi in un posto nuovo. Spero che ti diverta!", natural: ["eh la prima volta è sempre strana", "vai da solo?"] },
    { stiff: "Non sono sicuro di aver capito. Potresti spiegarmi meglio?", natural: ["cioè?"] },
    { stiff: "Mi dispiace molto sentirlo. Vuoi parlarne?", natural: ["nooo", "che è successo?"] },
    { stiff: "Hai ragione, è una situazione complicata.", natural: ["eh sì, un casino"] },
    { stiff: "Che bello! Sono contento che l'esame sia andato bene.", natural: ["evvai!!", "te l'avevo detto io"] },
    { stiff: "Interessante! Puoi raccontarmi di più su questo film?", natural: ["ah, l'ho sentito nominare", "vale la pena?"] },
    { stiff: "Capisco, svegliarsi così presto deve essere difficile.", natural: ["alle sei??", "no vabbè, coraggio"] },
    { stiff: "Ottima scelta! La pizza napoletana è davvero deliziosa.", natural: ["eh, scelta giusta", "margherita o qualcosa di strano?"] },
  ],
  chats: [
    [{ learner: "indovina chi ho visto oggi in metro" }, { l2: ["chi??"] }],
    [{ learner: "ho mangiato tre pizze ieri sera" }, { l2: ["TRE?"] }, { learner: "sì ahah eravamo in tanti" }, { l2: ["ahahah ok", "ma intere o a pezzi?"] }],
    [{ learner: "il mio capo vuole che lavoro sabato" }, { l2: ["no vabbè", "e tu che gli hai detto?"] }],
    [{ learner: "secondo te roma o milano?" }, { l2: ["roma, zero dubbi", "cioè, milano funziona meglio, però c'è che a roma esci di casa e sei in un film"] }],
    [{ learner: "🙃" }, { l2: ["eh. giornata così?"] }],
    [{ learner: "oggi very tired, lavoro tutto il giorno" }, { l2: ["stanchissimo immagino 😩", "tutto il giorno tutto il giorno?"] }],
    [{ learner: "ho visto un gatto che suonava il piano" }, { l2: ["cosa? 😂"] }],
    [{ learner: "sono stanchissimo" }, { l2: ["eh, si sente da qui"] }, { learner: "ahah sì" }, { l2: ["dormito poco?"] }],
    [{ learner: "ho comprato un cane!!" }, { l2: ["COSA", "foto. subito."] }],
    [{ learner: "boh oggi non ho voglia di niente" }, { l2: ["giornata no", "divano e serie?"] }],
    [{ learner: "il film era tipo tre ore" }, { l2: ["tre ore??", "e valeva la pena? cioè, sinceramente"] }],
    [{ learner: "secondo me la pizza con l'ananas è buona" }, { l2: ["no.", "cioè, rispetto la tua opinione, però no 😂"] }],
    [{ learner: "domani parto per napoli" }, { l2: ["ah, che invidia", "quanto stai?"] }],
    [{ learner: "ho fatto un errore enorme al lavoro" }, { l2: ["oddio", "tipo quanto enorme?"] }],
  ],
  assistantisms: ["capisco", "è normale sentirsi", "è comprensibile", "ci sta avere", "spero che", "fammi sapere", "ottima domanda", "bella domanda", "certamente", "assolutamente!", "sono qui per", "se vuoi possiamo", "non esitare", "che bello sentire"],
};
