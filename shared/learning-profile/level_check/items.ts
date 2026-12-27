import type { LanguageCode } from "../languages";

export type LevelCheckKind = "understand" | "say";
export type LevelCheckItem = {
  id: string;
  kind: LevelCheckKind;
  level: number;
  prompt: string;
  options: readonly [right: string, wrong: string, wrong: string];
};

type Row = readonly [prompt: string, right: string, wrong: string, otherWrong: string];

const STEPS = [17, 50, 83];

function fromEasyToHard(language: LanguageCode, kind: LevelCheckKind, rows: readonly Row[]): LevelCheckItem[] {
  return rows.map(([prompt, ...options], index) => ({
    id: `${language}-${kind}-${index + 1}`,
    kind,
    level: (Math.floor(index / 3) + 1) * 100 + STEPS[index % 3],
    prompt,
    options,
  }));
}

export const LEVEL_CHECK_ITEMS: Record<LanguageCode, readonly LevelCheckItem[]> = {
  it: [
    ...fromEasyToHard("it", "understand", [
      ["Come ti chiami?", "What’s your name?", "How are you?", "Where are you from?"],
      ["Vorrei un tavolo per due.", "I’d like a table for two.", "There are two tables free.", "The table is for the two of you."],
      ["Il treno parte alle otto e mezza.", "The train leaves at half past eight.", "The train arrives at half past eight.", "The train leaves at half past seven."],
      ["Ieri sera siamo rimasti a casa.", "We stayed at home last night.", "We’re staying at home tonight.", "We came home late last night."],
      ["Ti va di venire al cinema con noi?", "Do you feel like coming to the cinema with us?", "Are you going to the cinema without us?", "Did you like the film we saw?"],
      ["Da piccolo giocavo sempre in cortile.", "When I was little I always played in the courtyard.", "My little brother always plays in the courtyard.", "I once played in a small courtyard."],
      ["Se avessi più tempo, imparerei a suonare la chitarra.", "If I had more time, I’d learn the guitar.", "When I had time, I learned the guitar.", "I’ll learn the guitar when I have time."],
      ["Non ce la faccio più, ho bisogno di una pausa.", "I can’t take any more, I need a break.", "I don’t take breaks any more.", "I’m not done yet, the break can wait."],
      ["Gliel’ho già detto, ma non mi ascolta.", "I’ve already told him, but he doesn’t listen to me.", "He already told me, but I wasn’t listening.", "I’ll tell him, if he listens to me."],
      ["Avresti dovuto avvisarmi prima.", "You should have let me know earlier.", "You have to let me know first.", "You would have told me earlier."],
      ["Nonostante piovesse, la partita si è giocata lo stesso.", "The match went ahead even though it was raining.", "The match was called off because of the rain.", "The match was played before it rained."],
      ["Mi sa che ha fatto finta di niente.", "I think he pretended nothing had happened.", "I know that he did nothing.", "He told me it was nothing."],
      ["Qualora cambiasse idea, me lo faccia sapere.", "Should you change your mind, let me know.", "Now that you’ve changed your mind, tell me.", "Tell me why you changed your mind."],
      ["Ha tirato l’acqua al suo mulino per tutta la riunione.", "He pushed his own interests all through the meeting.", "He kept everyone calm all through the meeting.", "He slowed the whole meeting down with details."],
      ["Non è che non mi piaccia, è che mi lascia piuttosto tiepido.", "I don’t dislike it, it just doesn’t excite me much.", "I don’t like it, it makes me uncomfortable.", "I like it, but I’m a little nervous about it."],
      ["Si è arrampicato sugli specchi pur di non ammettere l’errore.", "He made absurd excuses rather than admit the mistake.", "He worked very hard to correct the mistake.", "He looked back at the mistake and admitted it."],
      ["Chiosava ogni frase altrui con malcelata sufficienza.", "He commented on everything others said, barely hiding his disdain.", "He finished other people’s sentences to help them along.", "He listened to everyone and said just enough."],
      ["Lungi dal dirimere la questione, la sentenza l’ha ingarbugliata.", "Far from settling the matter, the ruling tangled it up.", "After a long time, the ruling settled the matter.", "The ruling put the matter off for much longer."],
    ]),
    ...fromEasyToHard("it", "say", [
      ["Thank you very much", "Grazie mille", "Prego mille", "Grazie molto bene"],
      ["I’m hungry", "Ho fame", "Sono fame", "Sto fame"],
      ["I like these shoes", "Mi piacciono queste scarpe", "Mi piace queste scarpe", "Io piaccio queste scarpe"],
      ["We went to Rome", "Siamo andati a Roma", "Abbiamo andato a Roma", "Siamo andati in Roma"],
      ["The book? I bought it yesterday", "Il libro? L’ho comprato ieri", "Il libro? Ho compratolo ieri", "Il libro? L’ho comprata ieri"],
      ["I’ve lived here for three years", "Vivo qui da tre anni", "Vivo qui per tre anni", "Sono vissuto qui da tre anni"],
      ["I’d like you to come too", "Vorrei che venissi anche tu", "Vorrei che vieni anche tu", "Vorrei te venire anche"],
      ["I think he’s right", "Penso che abbia ragione", "Penso che sia ragione", "Penso lui avere ragione"],
      ["There are two left", "Ne sono rimasti due", "Ne hanno restato due", "Ci ha rimasto due"],
      ["If I’d known, I would have come", "Se l’avessi saputo, sarei venuto", "Se l’avrei saputo, sarei venuto", "Se l’avessi saputo, avrei venuto"],
      ["She told me she would call", "Mi ha detto che avrebbe chiamato", "Mi ha detto che chiamasse", "Mi ha detto che avesse chiamato"],
      ["Before he finds out", "Prima che lo scopra", "Prima che lo scopre", "Prima di lo scoprire"],
      ["Whatever he says, don’t believe him", "Qualunque cosa dica, non credergli", "Qualunque cosa dica, non crederlo", "Qualunque dice, non credere lui"],
      ["I couldn’t help laughing", "Non ho potuto fare a meno di ridere", "Non ho potuto aiutare di ridere", "Non ho potuto fare senza ridere"],
      ["It’s not worth getting upset about it", "Non vale la pena prendersela", "Non vale la pena prenderla", "Non è degno di prendersela"],
      ["He brushed me off", "Mi ha liquidato con due parole", "Mi ha spazzolato via con due parole", "Mi ha lasciato giù con due parole"],
      ["Had it not been for her, we’d have given up", "Non fosse stato per lei, avremmo gettato la spugna", "Non era stato per lei, avremmo gettato la spugna", "Non sia stato per lei, avessimo gettato la spugna"],
      ["That’s beside the point", "Questo esula dal discorso", "Questo è accanto al punto", "Questo esclude il discorso"],
    ]),
  ],
  de: [
    ...fromEasyToHard("de", "understand", [
      ["Wie heißt du?", "What’s your name?", "How are you?", "Where are you from?"],
      ["Ich hätte gern einen Kaffee.", "I’d like a coffee.", "I had a good coffee.", "I don’t like coffee."],
      ["Der Zug fährt um halb neun ab.", "The train leaves at half past eight.", "The train leaves at half past nine.", "The train arrives at half past eight."],
      ["Wir sind gestern zu Hause geblieben.", "We stayed at home yesterday.", "We came home yesterday.", "We’re staying at home today."],
      ["Hast du Lust, mit uns ins Kino zu gehen?", "Do you feel like coming to the cinema with us?", "Do you like the cinema we go to?", "Did you go to the cinema without us?"],
      ["Als Kind habe ich immer im Hof gespielt.", "As a child I always played in the courtyard.", "My child always plays in the courtyard.", "I once watched a child play in the courtyard."],
      ["Wenn ich mehr Zeit hätte, würde ich Gitarre lernen.", "If I had more time, I’d learn the guitar.", "When I had time, I learned the guitar.", "I’ll learn the guitar when I have time."],
      ["Ich halte das nicht mehr aus, ich brauche eine Pause.", "I can’t stand it any more, I need a break.", "I’m not stopping now, I don’t need a break.", "I won’t hold it for long, I’m on a break."],
      ["Er tut so, als hätte er nichts gehört.", "He’s acting as if he’d heard nothing.", "He does nothing when he hears it.", "He hasn’t done it because he didn’t hear."],
      ["Du hättest mir früher Bescheid sagen sollen.", "You should have let me know earlier.", "You’re supposed to tell me early tomorrow.", "You used to let me know."],
      ["Trotz des Regens ist das Spiel nicht ausgefallen.", "The match went ahead despite the rain.", "The match was cancelled because of the rain.", "The match was delayed by the rain."],
      ["Er hat es mir übel genommen, dass ich nicht angerufen habe.", "He held it against me that I didn’t call.", "He felt ill, so I didn’t call.", "He told me there was no need to call."],
      ["Sollten Sie es sich anders überlegen, melden Sie sich.", "Should you change your mind, get in touch.", "You should think it over before you get in touch.", "Since you’ve changed your mind, please tell us."],
      ["Sie hat die ganze Sitzung über ihr eigenes Süppchen gekocht.", "She followed her own agenda all through the meeting.", "She stayed out of it all through the meeting.", "She kept everyone happy all through the meeting."],
      ["Nicht dass es mir missfiele, aber es haut mich nicht um.", "I don’t dislike it, but it doesn’t blow me away.", "I don’t like it, and it wears me out.", "I like it so much that I’m lost for words."],
      ["Er redete um den heißen Brei herum, statt den Fehler einzuräumen.", "He beat about the bush instead of admitting the mistake.", "He argued angrily until someone fixed the mistake.", "He corrected the mistake instead of discussing it."],
      ["Sie quittierte jeden Einwand mit einem süffisanten Lächeln.", "She met every objection with a smug smile.", "She accepted every objection with a warm smile.", "She noted down every objection with a polite smile."],
      ["Das Urteil leistete der Verwirrung eher Vorschub, als sie zu beheben.", "The ruling fed the confusion rather than clearing it up.", "The ruling cleared up the confusion sooner than expected.", "The ruling put off the confusing part until later."],
    ]),
    ...fromEasyToHard("de", "say", [
      ["Thank you very much", "Vielen Dank", "Viel Danke", "Sehr Dank"],
      ["I’m hungry", "Ich habe Hunger", "Ich bin Hunger", "Ich habe hungrig"],
      ["I don’t have any time", "Ich habe keine Zeit", "Ich habe nicht Zeit", "Ich habe kein Zeit"],
      ["We went to Berlin", "Wir sind nach Berlin gefahren", "Wir haben nach Berlin gefahren", "Wir sind zu Berlin gefahren"],
      ["I’m helping my brother", "Ich helfe meinem Bruder", "Ich helfe meinen Bruder", "Ich helfe mein Bruder"],
      ["I’ve lived here for three years", "Ich wohne seit drei Jahren hier", "Ich wohne für drei Jahre hier", "Ich wohne seit drei Jahre hier"],
      ["I’m staying at home because I’m ill", "Ich bleibe zu Hause, weil ich krank bin", "Ich bleibe zu Hause, weil ich bin krank", "Ich bleibe nach Hause, weil ich krank bin"],
      ["Could you help me?", "Könnten Sie mir helfen?", "Könnten Sie mich helfen?", "Konnten Sie mir helfen?"],
      ["I’m looking forward to the holiday", "Ich freue mich auf den Urlaub", "Ich freue mich für den Urlaub", "Ich schaue vorwärts zum Urlaub"],
      ["If I’d known, I would have come", "Wenn ich das gewusst hätte, wäre ich gekommen", "Wenn ich das gewusst hätte, hätte ich gekommen", "Wenn ich das wüsste, würde ich gekommen"],
      ["The house is being renovated", "Das Haus wird renoviert", "Das Haus ist renovierend", "Das Haus wird renovieren"],
      ["The more I read, the less I understand", "Je mehr ich lese, desto weniger verstehe ich", "Je mehr ich lese, desto weniger ich verstehe", "Mehr ich lese, weniger ich verstehe"],
      ["Whatever he says, don’t believe him", "Egal, was er sagt, glaub ihm nicht", "Egal, was er sagt, glaub ihn nicht", "Was auch er sagt, glaub nicht ihn"],
      ["I couldn’t help laughing", "Ich konnte nicht anders, als zu lachen", "Ich konnte nicht helfen, zu lachen", "Ich konnte das Lachen nicht helfen"],
      ["It goes without saying", "Das versteht sich von selbst", "Das geht ohne zu sagen", "Das sagt sich ohne Worte"],
      ["He brushed me off", "Er hat mich abgewimmelt", "Er hat mich weggewischt", "Er hat mich abgestaubt"],
      ["Had it not been for her, we’d have given up", "Wäre sie nicht gewesen, hätten wir aufgegeben", "Hätte sie nicht gewesen, wären wir aufgegeben", "Würde sie nicht sein, hatten wir aufgegeben"],
      ["That’s beside the point", "Das tut hier nichts zur Sache", "Das ist neben dem Punkt", "Das macht hier nichts zur Sache"],
    ]),
  ],
  es: [
    ...fromEasyToHard("es", "understand", [
      ["¿Cómo te llamas?", "What’s your name?", "How are you?", "Where are you from?"],
      ["Quisiera una mesa para dos.", "I’d like a table for two.", "There are two tables free.", "The table is for the two of you."],
      ["El tren sale a las ocho y media.", "The train leaves at half past eight.", "The train arrives at half past eight.", "The train leaves at half past seven."],
      ["Anoche nos quedamos en casa.", "We stayed at home last night.", "We’re staying at home tonight.", "We came home late last night."],
      ["¿Te apetece venir al cine con nosotros?", "Do you feel like coming to the cinema with us?", "Are you going to the cinema without us?", "Did you like the film we saw?"],
      ["De pequeño siempre jugaba en el patio.", "When I was little I always played in the courtyard.", "My little brother always plays in the courtyard.", "I once played in a small courtyard."],
      ["Si tuviera más tiempo, aprendería a tocar la guitarra.", "If I had more time, I’d learn the guitar.", "When I had time, I learned the guitar.", "I’ll learn the guitar when I have time."],
      ["No puedo más, necesito un descanso.", "I can’t take any more, I need a break.", "I can’t take any more breaks.", "I can do more, I don’t need a break."],
      ["Ya se lo he dicho, pero no me hace caso.", "I’ve already told him, but he takes no notice of me.", "He’s already told me, but I took no notice.", "I’ll tell him, but it isn’t his problem."],
      ["Deberías haberme avisado antes.", "You should have let me know earlier.", "You have to let me know first.", "You would have told me earlier."],
      ["Por mucho que insistas, no pienso ir.", "However much you insist, I’m not going.", "If you insist that much, I’ll think about going.", "I don’t think you should insist on going."],
      ["Se hizo el despistado cuando le pregunté.", "He played dumb when I asked him.", "He got lost when I asked him the way.", "He forgot what I had asked him."],
      ["En caso de que cambie de opinión, hágamelo saber.", "Should you change your mind, let me know.", "Now that you’ve changed your mind, tell me.", "Tell me why you changed your mind."],
      ["Barrió para casa durante toda la reunión.", "He looked after his own interests all through the meeting.", "He wanted to go home all through the meeting.", "He cleared up every problem in the meeting."],
      ["No es que no me guste, es que me deja bastante frío.", "I don’t dislike it, it just doesn’t do much for me.", "I don’t like it, it makes me uncomfortable.", "I like it, but it’s a little scary."],
      ["Se fue por las ramas con tal de no admitir el error.", "He went off on tangents so he wouldn’t have to admit the mistake.", "He left early because he had made a mistake.", "He went over every detail until he found the mistake."],
      ["Apostillaba cada frase ajena con mal disimulada suficiencia.", "He added a comment to everything others said, barely hiding his smugness.", "He finished other people’s sentences to help them along.", "He listened to everyone and said just enough."],
      ["Lejos de zanjar la cuestión, el fallo la enmarañó aún más.", "Far from settling the matter, the ruling tangled it up further.", "After a long time, the ruling settled the matter.", "The mistake put the matter off even longer."],
    ]),
    ...fromEasyToHard("es", "say", [
      ["Thank you very much", "Muchas gracias", "Mucho gracias", "Muy gracias"],
      ["I’m hungry", "Tengo hambre", "Soy hambre", "Estoy hambre"],
      ["I like these shoes", "Me gustan estos zapatos", "Me gusta estos zapatos", "Yo gusto estos zapatos"],
      ["We went to Madrid", "Fuimos a Madrid", "Fuimos en Madrid", "Somos ido a Madrid"],
      ["My soup is cold", "Mi sopa está fría", "Mi sopa es fría", "Mi sopa tiene frío"],
      ["I’ve lived here for three years", "Vivo aquí desde hace tres años", "Vivo aquí por tres años", "Vivo aquí desde tres años"],
      ["I want you to come too", "Quiero que vengas tú también", "Quiero que vienes tú también", "Quiero tú venir también"],
      ["I was sleeping when you called", "Estaba durmiendo cuando llamaste", "Era durmiendo cuando llamaste", "Estuve durmiendo cuando llamabas"],
      ["The key? I gave it to him", "¿La llave? Se la di", "¿La llave? Le la di", "¿La llave? La di él"],
      ["If I’d known, I would have come", "Si lo hubiera sabido, habría venido", "Si lo habría sabido, habría venido", "Si lo hubiera sabido, había venir"],
      ["She told me she would call", "Me dijo que llamaría", "Me dijo que llamara", "Me dijo que hubiera llamado"],
      ["Before he finds out", "Antes de que se entere", "Antes de que se entera", "Antes de él enterarse que"],
      ["Whatever he says, don’t believe him", "Diga lo que diga, no le creas", "Dice lo que dice, no le creas", "Diga lo que diga, no le crees"],
      ["I couldn’t help laughing", "No pude evitar reírme", "No pude ayudar reírme", "No pude evitar de reírme"],
      ["It goes without saying", "Ni que decir tiene", "Va sin decir nada", "No tiene que decirlo"],
      ["He brushed me off", "Me despachó con cuatro palabras", "Me cepilló con cuatro palabras", "Me dejó abajo con cuatro palabras"],
      ["Had it not been for her, we’d have given up", "De no haber sido por ella, habríamos tirado la toalla", "De no ser sido por ella, habríamos tirado la toalla", "No habiendo por ella, hubimos tirado la toalla"],
      ["That’s beside the point", "Eso no viene al caso", "Eso está al lado del punto", "Eso no llega al caso"],
    ]),
  ],
  fr: [
    ...fromEasyToHard("fr", "understand", [
      ["Comment tu t’appelles ?", "What’s your name?", "How are you?", "Where are you from?"],
      ["Je voudrais une table pour deux.", "I’d like a table for two.", "There are two tables free.", "The table is for the two of you."],
      ["Le train part à huit heures et demie.", "The train leaves at half past eight.", "The train arrives at half past eight.", "The train leaves at half past seven."],
      ["Hier soir, on est restés à la maison.", "We stayed at home last night.", "We’re staying at home tonight.", "We came home late last night."],
      ["Ça te dit de venir au cinéma avec nous ?", "Do you feel like coming to the cinema with us?", "Are you going to the cinema without us?", "Did they tell you about the film?"],
      ["Quand j’étais petit, je jouais toujours dans la cour.", "When I was little I always played in the courtyard.", "My little brother always plays in the courtyard.", "I once played in a small courtyard."],
      ["Si j’avais plus de temps, j’apprendrais la guitare.", "If I had more time, I’d learn the guitar.", "When I had time, I learned the guitar.", "I’ll learn the guitar when I have time."],
      ["Je n’en peux plus, j’ai besoin d’une pause.", "I can’t take any more, I need a break.", "I don’t take breaks any more.", "I can do more, I don’t need a break."],
      ["Je le lui ai déjà dit, mais il ne m’écoute pas.", "I’ve already told him, but he doesn’t listen to me.", "He already told me, but I wasn’t listening.", "I’ll tell him, if he listens to me."],
      ["Tu aurais dû me prévenir plus tôt.", "You should have let me know earlier.", "You have to let me know first.", "You would have told me earlier."],
      ["Bien qu’il ait plu, le match a quand même eu lieu.", "The match went ahead even though it rained.", "The match was called off because of the rain.", "The match was played before it rained."],
      ["Il m’en veut de ne pas avoir appelé.", "He holds it against me that I didn’t call.", "He wants me to call him.", "He’s sorry that he didn’t call me."],
      ["Au cas où vous changeriez d’avis, faites-le-moi savoir.", "Should you change your mind, let me know.", "Now that you’ve changed your mind, tell me.", "Tell me why you changed your mind."],
      ["Il a prêché pour sa paroisse pendant toute la réunion.", "He pushed his own interests all through the meeting.", "He kept everyone calm all through the meeting.", "He bored everyone all through the meeting."],
      ["Ce n’est pas que ça me déplaise, mais ça ne me fait ni chaud ni froid.", "I don’t dislike it, it just leaves me indifferent.", "I don’t like it, it makes me uncomfortable.", "I like it, but I’m a little nervous about it."],
      ["Il a noyé le poisson plutôt que d’admettre son erreur.", "He muddied the waters rather than admit his mistake.", "He kept quiet until his mistake was forgotten.", "He paid for his mistake rather than hide it."],
      ["Il commentait les propos d’autrui avec une suffisance mal dissimulée.", "He commented on what others said, barely hiding his smugness.", "He repeated what others said to help them along.", "He listened to everyone and said just enough."],
      ["Loin de trancher la question, l’arrêt l’a embrouillée davantage.", "Far from settling the matter, the ruling tangled it up further.", "After a long time, the ruling settled the matter.", "Stopping there left the question for another day."],
    ]),
    ...fromEasyToHard("fr", "say", [
      ["Thank you very much", "Merci beaucoup", "Beaucoup merci", "Merci très"],
      ["I’m hungry", "J’ai faim", "Je suis faim", "Je fais faim"],
      ["I don’t have a car", "Je n’ai pas de voiture", "Je n’ai pas la une voiture", "Je ne pas ai voiture"],
      ["We went to Paris", "Nous sommes allés à Paris", "Nous avons allé à Paris", "Nous sommes allés en Paris"],
      ["I’m going there tomorrow", "J’y vais demain", "Je vais y demain", "J’en vais demain"],
      ["I’ve lived here for three years", "J’habite ici depuis trois ans", "J’habite ici pour trois ans", "Je suis habité ici depuis trois ans"],
      ["I want you to come too", "Je veux que tu viennes aussi", "Je veux que tu viens aussi", "Je te veux venir aussi"],
      ["There are two left", "Il en reste deux", "Ils restent deux", "Il y reste deux"],
      ["The man I was talking about", "L’homme dont je parlais", "L’homme que je parlais", "L’homme qui je parlais de"],
      ["If I’d known, I would have come", "Si j’avais su, je serais venu", "Si j’aurais su, je serais venu", "Si j’avais su, j’aurais venu"],
      ["She told me she would call", "Elle m’a dit qu’elle appellerait", "Elle m’a dit qu’elle appelle", "Elle m’a dit qu’elle ait appelé"],
      ["Before he finds out", "Avant qu’il ne l’apprenne", "Avant qu’il l’apprend", "Avant de lui l’apprendre"],
      ["Whatever he says, don’t believe him", "Quoi qu’il dise, ne le crois pas", "Quoi qu’il dit, ne le crois pas", "Quoi qu’il dise, ne crois pas lui"],
      ["I couldn’t help laughing", "Je n’ai pas pu m’empêcher de rire", "Je n’ai pas pu aider de rire", "Je n’ai pas pu empêcher rire"],
      ["It goes without saying", "Ça va de soi", "Ça va sans disant", "Ça se dit de soi"],
      ["He brushed me off", "Il m’a envoyé promener", "Il m’a brossé dehors", "Il m’a fait marcher"],
      ["Had it not been for her support, we’d have given up", "N’eût été son soutien, nous aurions jeté l’éponge", "N’ayant été son soutien, nous avions jeté l’éponge", "Ne soit son soutien, nous jetterions l’éponge"],
      ["That’s beside the point", "C’est hors de propos", "C’est à côté du point", "C’est dehors de la question"],
    ]),
  ],
};

type Opener = { text: string; english: string };

const OPENERS: Record<LanguageCode, readonly [simple: Opener, middle: Opener, open: Opener]> = {
  it: [
    { text: "Presentati! Chi sei, dove vivi, cosa ti piace?", english: "Introduce yourself! Who are you, where do you live, what do you like?" },
    { text: "Cosa hai fatto lo scorso fine settimana?", english: "What did you do last weekend?" },
    { text: "Su cosa hai cambiato idea negli ultimi anni, e perché?", english: "What have you changed your mind about in recent years, and why?" },
  ],
  de: [
    { text: "Stell dich vor! Wer bist du, wo wohnst du, was magst du?", english: "Introduce yourself! Who are you, where do you live, what do you like?" },
    { text: "Was hast du letztes Wochenende gemacht?", english: "What did you do last weekend?" },
    { text: "Wozu hast du in den letzten Jahren deine Meinung geändert, und warum?", english: "What have you changed your mind about in recent years, and why?" },
  ],
  es: [
    { text: "¡Preséntate! ¿Quién eres, dónde vives, qué te gusta?", english: "Introduce yourself! Who are you, where do you live, what do you like?" },
    { text: "¿Qué hiciste el fin de semana pasado?", english: "What did you do last weekend?" },
    { text: "¿Sobre qué has cambiado de opinión en los últimos años, y por qué?", english: "What have you changed your mind about in recent years, and why?" },
  ],
  fr: [
    { text: "Présente-toi ! Tu es qui, tu habites où, tu aimes quoi ?", english: "Introduce yourself! Who are you, where do you live, what do you like?" },
    { text: "Tu as fait quoi le week-end dernier ?", english: "What did you do last weekend?" },
    { text: "Sur quoi as-tu changé d’avis ces dernières années, et pourquoi ?", english: "What have you changed your mind about in recent years, and why?" },
  ],
};

export function sampleQuestion(language: LanguageCode, speaking: number) {
  return OPENERS[language][speaking < 200 ? 0 : speaking < 400 ? 1 : 2];
}
