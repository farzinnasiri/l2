import type { LanguageCode } from "../../../shared/learning-profile/languages";
import type { ZoneFace } from "../../../shared/zone/model";

/** When the learner opens the chat: the part of their day, or back again after chatting earlier. */
export type ZoneMoment = "morning" | "day" | "evening" | "late" | "again";

type Said = [text: string, translation: string];
type Answer = { meaning: string; text: string; word?: [text: string, translation: string, wrong: [string, string]] };
type Mood = { face: ZoneFace; answers: Answer[]; reactions: Said[] };

/** How L2 says hi, and the three ways the learner can answer: fine, so-so, wiped out. */
export const GREETINGS: Record<LanguageCode, { lines: Record<ZoneMoment | "any", Said[]>; moods: [Mood, Mood, Mood] }> = {
  it: {
    lines: {
      any: [
        ["ciao! come va?", "Hi! How’s it going?"], ["ehi, tutto bene?", "Hey, all good?"], ["ciao!! come stai?", "Hi!! How are you?"],
        ["ehi ciao, come butta?", "Hey hi, how’s it going?"], ["eccoti! tutto ok?", "There you are! All OK?"], ["ciao 👋 come va?", "Hi 👋 How’s it going?"],
        ["ehi! tutto a posto?", "Hey! Everything alright?"], ["oh ciao! come te la passi?", "Oh hi! How are you getting on?"], ["ciao, come va la vita?", "Hi, how’s life?"],
      ],
      morning: [
        ["buongiorno! come va?", "Good morning! How’s it going?"], ["buongiorno 😊 dormito bene?", "Good morning 😊 Sleep well?"],
        ["buondì! come va stamattina?", "Morning! How’s it going this morning?"], ["buongiorno! com’è iniziata la giornata?", "Good morning! How has the day started?"],
        ["ehi buongiorno, tutto bene?", "Hey, good morning, all good?"],
      ],
      day: [
        ["ciao! come va la giornata?", "Hi! How’s the day going?"], ["ehi, come procede oggi?", "Hey, how’s today going?"],
        ["ciao! tutto bene oggi?", "Hi! All good today?"], ["ehi! giornata tranquilla?", "Hey! Quiet day?"], ["ciao, come sta andando oggi?", "Hi, how’s today going?"],
      ],
      evening: [
        ["buonasera! com’è andata oggi?", "Good evening! How did today go?"], ["ciao! com’è andata la giornata?", "Hi! How did the day go?"],
        ["ehi, giornata finita? com’è andata?", "Hey, day over? How did it go?"], ["ciao!! come va stasera?", "Hi!! How’s it going tonight?"],
        ["buonasera 😊 come stai?", "Good evening 😊 How are you?"],
      ],
      late: [
        ["ehi, ancora in piedi? tutto bene?", "Hey, still up? All good?"], ["ehi, nottata lunga? come va?", "Hey, long night? How’s it going?"],
        ["non si dorme stasera? 😄 come va?", "No sleeping tonight? 😄 How’s it going?"], ["ciao, a quest’ora? tutto ok?", "Hi, at this hour? All OK?"],
        ["ciao! giornata lunga, eh? come va?", "Hi! Long day, huh? How’s it going?"],
      ],
      again: [
        ["rieccoti! come va?", "You’re back! How’s it going?"], ["ehi, di nuovo qui! tutto bene?", "Hey, back again! All good?"],
        ["ancora tu! 😄 tutto ok?", "You again! 😄 All OK?"], ["ciao di nuovo! come va?", "Hi again! How’s it going?"], ["eccoti di nuovo! tutto bene?", "There you are again! All good?"],
      ],
    },
    moods: [
      { face: "happy", answers: [
        { meaning: "Good, thanks!", text: "bene grazie!", word: ["grazie", "thanks", ["prego", "scusa"]] }, { meaning: "All good!", text: "tutto bene dai!" },
        { meaning: "Great!", text: "alla grande!" }, { meaning: "All fine, thanks", text: "tutto a posto, grazie", word: ["grazie", "thanks", ["prego", "scusa"]] },
        { meaning: "Really good!", text: "benissimo!" },
      ], reactions: [
        ["che bello! allora due chiacchiere 😊", "Great! A little chat, then 😊"], ["evvai! dai, chiacchieriamo un po’", "Yay! Come on, let’s chat a bit"],
        ["mi fa piacere! allora parliamo un po’", "Glad to hear it! Let’s talk a bit, then"], ["grande! allora facciamo due chiacchiere", "Great! Let’s have a little chat, then"],
      ] },
      { face: "playful", answers: [
        { meaning: "So-so", text: "così così" }, { meaning: "Meh, so-so", text: "mah, insomma" }, { meaning: "Getting by", text: "si tira avanti" },
        { meaning: "Eh, could be better", text: "eh, potrebbe andare meglio" }, { meaning: "Dunno, normal", text: "boh, normale" },
      ], reactions: [
        ["capito… allora andiamo piano", "Got it… we’ll take it slow, then"], ["eh, ci sta. facciamo una cosa leggera", "Eh, fair enough. Let’s keep it light"],
        ["succede, dai. niente di difficile oggi", "It happens. Nothing hard today"], ["ok, allora tutto tranquillo, promesso", "OK, all easy then, promise"],
      ] },
      { face: "happy", answers: [
        { meaning: "I’m wiped out", text: "sono a pezzi", word: ["a pezzi", "wiped out", ["a casa", "in ritardo"]] }, { meaning: "I can’t take any more", text: "non ce la faccio più" },
        { meaning: "So tired…", text: "che stanchezza…" }, { meaning: "Zero energy today", text: "zero energie oggi" }, { meaning: "Heavy day", text: "giornata pesante" },
      ], reactions: [
        ["allora niente fatica, facile facile", "Then no effort, nice and easy"], ["ahi… allora si pensa poco, promesso", "Ouch… barely any thinking, then, promise"],
        ["capito, andiamo con calma allora", "Got it, we’ll go slowly, then"], ["ok, solo due parole leggere, promesso", "OK, just a few light words, promise"],
      ] },
    ],
  },
  de: {
    lines: {
      any: [
        ["hey, wie geht’s?", "Hey, how’s it going?"], ["na, alles gut?", "Hey, all good?"], ["hi! wie läuft’s?", "Hi! How’s it going?"],
        ["na du, alles klar?", "Hey you, all good?"], ["hey 👋 wie geht’s dir?", "Hey 👋 How are you?"], ["hallo! alles fit?", "Hi! All good?"],
        ["hi, alles gut bei dir?", "Hi, all good with you?"],
      ],
      morning: [
        ["guten Morgen! wie geht’s?", "Good morning! How’s it going?"], ["moin! gut geschlafen?", "Morning! Sleep well?"],
        ["morgen! alles gut bei dir?", "Morning! All good with you?"], ["guten Morgen 😊 wie ist der Start in den Tag?", "Good morning 😊 How’s the start of the day?"],
      ],
      day: [
        ["hey, wie läuft dein Tag?", "Hey, how’s your day going?"], ["na, wie läuft’s heute?", "Hey, how’s it going today?"],
        ["hi! alles gut heute?", "Hi! All good today?"], ["hallo! wie ist dein Tag bisher?", "Hi! How’s your day so far?"],
      ],
      evening: [
        ["guten Abend! wie war dein Tag?", "Good evening! How was your day?"], ["hi! wie war’s heute?", "Hi! How was today?"],
        ["na, Feierabend? wie war der Tag?", "Hey, done for the day? How was the day?"], ["hey, wie lief’s heute?", "Hey, how did today go?"],
        ["n’Abend! alles gut?", "Evening! All good?"],
      ],
      late: [
        ["hey, noch wach? alles gut?", "Hey, still up? All good?"], ["hi! lange Nacht? wie geht’s?", "Hi! Long night? How’s it going?"],
        ["na, noch nicht im Bett? 😄 alles gut?", "Hey, not in bed yet? 😄 All good?"], ["so spät noch da? wie geht’s?", "Still here this late? How’s it going?"],
      ],
      again: [
        ["da bist du ja wieder! wie geht’s?", "There you are again! How’s it going?"], ["hey, schon wieder da! alles gut?", "Hey, back already! All good?"],
        ["oh, hi nochmal! wie läuft’s?", "Oh, hi again! How’s it going?"], ["na, zurück? 😄 alles gut?", "Hey, back? 😄 All good?"],
      ],
    },
    moods: [
      { face: "happy", answers: [
        { meaning: "Good, thanks!", text: "gut, danke!", word: ["danke", "thanks", ["bitte", "Entschuldigung"]] }, { meaning: "All good!", text: "alles gut!" },
        { meaning: "Great, thanks!", text: "super, danke!", word: ["danke", "thanks", ["bitte", "Entschuldigung"]] }, { meaning: "Going well!", text: "läuft!" },
        { meaning: "Pretty good, actually", text: "ganz gut eigentlich" },
      ], reactions: [
        ["super! dann lass uns ein bisschen quatschen", "Great! Let’s chat a bit, then"], ["schön! dann plaudern wir ein bisschen 😊", "Nice! Let’s chat a little, then 😊"],
        ["freut mich! dann los", "Glad to hear it! Let’s go, then"], ["nice! dann quatschen wir ein bisschen", "Nice! Let’s chat a bit, then"],
      ] },
      { face: "playful", answers: [
        { meaning: "So-so", text: "geht so" }, { meaning: "Well, so-so", text: "naja, so mittel" }, { meaning: "Could be better", text: "könnte besser sein" },
        { meaning: "Getting by", text: "muss ja, ne" },
      ], reactions: [
        ["verstehe… dann machen wir’s ganz ruhig", "I see… then we’ll take it easy"], ["kenn ich. dann bleibt’s ganz locker", "I know the feeling. We’ll keep it easy"],
        ["okay, dann nichts Schweres heute", "Okay, nothing heavy today, then"],
      ] },
      { face: "happy", answers: [
        { meaning: "I’m totally wiped out", text: "ich bin total kaputt", word: ["kaputt", "wiped out", ["pünktlich", "zu Hause"]] },
        { meaning: "I’m really beat", text: "bin echt platt", word: ["platt", "beat", ["pünktlich", "zu Hause"]] },
        { meaning: "So tired today", text: "total müde heute" }, { meaning: "Phew, long day", text: "puh, langer Tag" },
      ], reactions: [
        ["dann ganz entspannt, nur ein paar Nachrichten", "Then nice and relaxed, just a few messages"], ["oh je… dann ohne Stress, versprochen", "Oh dear… no stress, then, promise"],
        ["okay, dann ganz gemütlich", "Okay, nice and cosy, then"],
      ] },
    ],
  },
  es: {
    lines: {
      any: [
        ["hola! qué tal?", "Hi! How’s it going?"], ["ey, ¿todo bien?", "Hey, all good?"], ["holaa, ¿cómo estás?", "Hiii, how are you?"],
        ["buenas! ¿qué tal todo?", "Hey! How’s everything?"], ["hola 👋 ¿cómo va?", "Hi 👋 How’s it going?"], ["ey! ¿cómo andas?", "Hey! How are you doing?"],
        ["qué pasa! ¿todo bien?", "What’s up! All good?"],
      ],
      morning: [
        ["buenos días! ¿qué tal?", "Good morning! How’s it going?"], ["buenos días 😊 ¿has dormido bien?", "Good morning 😊 Did you sleep well?"],
        ["buenas! ¿qué tal la mañana?", "Hey! How’s the morning?"], ["hola! ¿cómo empieza el día?", "Hi! How’s the day starting?"],
      ],
      day: [
        ["hola! ¿cómo va el día?", "Hi! How’s the day going?"], ["ey, ¿qué tal el día?", "Hey, how’s the day?"],
        ["buenas! ¿cómo vas hoy?", "Hey! How are you doing today?"], ["hola, ¿todo bien por ahí?", "Hi, all good over there?"],
      ],
      evening: [
        ["hola! ¿qué tal el día?", "Hi! How was the day?"], ["buenas! ¿cómo te ha ido hoy?", "Hey! How did today go?"],
        ["ey, ¿qué tal ha ido el día?", "Hey, how did the day go?"], ["buenas noches! ¿cómo estás?", "Good evening! How are you?"],
      ],
      late: [
        ["hola! ¿sigues por aquí? ¿todo bien?", "Hi! Still around? All good?"], ["ey, ¿noche larga? ¿qué tal?", "Hey, long night? How’s it going?"],
        ["¿a estas horas? 😄 ¿todo bien?", "At this hour? 😄 All good?"], ["hola, ¿no tienes sueño? ¿qué tal?", "Hi, not sleepy? How’s it going?"],
      ],
      again: [
        ["otra vez por aquí! ¿qué tal?", "Back again! How’s it going?"], ["ey, ya estás de vuelta! ¿todo bien?", "Hey, you’re back already! All good?"],
        ["hola de nuevo! ¿cómo va?", "Hi again! How’s it going?"], ["anda, ¡tú otra vez! 😄 ¿qué tal?", "Oh, you again! 😄 How’s it going?"],
      ],
    },
    moods: [
      { face: "happy", answers: [
        { meaning: "Good, thanks!", text: "bien, gracias!", word: ["gracias", "thanks", ["perdón", "de nada"]] }, { meaning: "All good!", text: "todo bien!" },
        { meaning: "Great, thanks", text: "genial, gracias", word: ["gracias", "thanks", ["perdón", "de nada"]] }, { meaning: "Really good!", text: "muy bien!" },
        { meaning: "Good, good", text: "bien bien" },
      ], reactions: [
        ["genial! pues charlamos un poco", "Great! Let’s chat a little, then"], ["qué bien! pues hablamos un rato 😊", "Nice! Let’s talk for a bit, then 😊"],
        ["me alegro! venga, un poco de charla", "Glad to hear it! Come on, a little chat"], ["guay! pues charlamos un rato", "Cool! Let’s chat for a bit, then"],
      ] },
      { face: "playful", answers: [
        { meaning: "So-so", text: "más o menos" }, { meaning: "Getting there", text: "ahí vamos" }, { meaning: "Normal, getting by", text: "normal, tirando" },
        { meaning: "Could be better", text: "podría estar mejor" },
      ], reactions: [
        ["vale… pues vamos con calma", "Okay… let’s take it slow, then"], ["pasa, pasa. pues algo tranquilo", "It happens. Something easy, then"],
        ["ya… pues nada difícil hoy", "I hear you… nothing hard today, then"],
      ] },
      { face: "happy", answers: [
        { meaning: "I’ve got no energy", text: "estoy sin energía", word: ["sin energía", "with no energy", ["con prisa", "en casa"]] },
        { meaning: "Ugh, long day", text: "uf, día largo" }, { meaning: "I can’t do any more today", text: "hoy no puedo más" }, { meaning: "So tired…", text: "qué cansancio…" },
      ], reactions: [
        ["pues todo fácil y con calma", "Then everything easy and calm"], ["uf… pues nada difícil, prometido", "Oof… nothing hard, then, promise"],
        ["vale, solo un ratito, sin esfuerzo", "Okay, just a little while, no effort"],
      ] },
    ],
  },
  fr: {
    lines: {
      any: [
        ["salut ! ça va ?", "Hi! How’s it going?"], ["coucou, ça va bien ?", "Hey, all good?"], ["hello ! ça va ?", "Hello! How’s it going?"],
        ["coucou 👋 comment tu vas ?", "Hey 👋 How are you doing?"], ["hey, tout va bien ?", "Hey, all good?"], ["coucou ! la forme ?", "Hey! Feeling good?"],
        ["salut ! ça roule ?", "Hi! All good?"],
      ],
      morning: [
        ["bonjour ! ça va ?", "Good morning! How’s it going?"], ["bonjour ! la journée commence bien ?", "Good morning! Is the day starting well?"],
        ["coucou, bien dormi ?", "Hey, sleep well?"], ["hello, ça va ce matin ?", "Hi, how’s it going this morning?"],
      ],
      day: [
        ["salut ! ta journée se passe bien ?", "Hi! Is your day going well?"], ["hey, ça se passe comment aujourd’hui ?", "Hey, how’s it going today?"],
        ["coucou ! tout va bien aujourd’hui ?", "Hey! All good today?"], ["salut, ça va la journée ?", "Hi, is the day going OK?"],
      ],
      evening: [
        ["bonsoir ! ta journée s’est bien passée ?", "Good evening! Did your day go well?"], ["salut ! c’était comment aujourd’hui ?", "Hi! How was today?"],
        ["coucou ! bonne journée ?", "Hey! Good day?"], ["hey, alors cette journée ?", "Hey, so how was the day?"],
      ],
      late: [
        ["coucou ! encore debout ? ça va ?", "Hey! Still up? How’s it going?"], ["salut ! longue soirée ? ça va ?", "Hi! Long evening? How’s it going?"],
        ["hey, pas encore au lit ? 😄 ça va ?", "Hey, not in bed yet? 😄 How’s it going?"], ["à cette heure-ci ? tout va bien ?", "At this hour? All good?"],
      ],
      again: [
        ["te revoilà ! ça va ?", "There you are again! How’s it going?"], ["coucou, déjà de retour ! ça va ?", "Hey, back already! How’s it going?"],
        ["re ! ça va ?", "Hi again! How’s it going?"], ["encore toi ! 😄 ça va ?", "You again! 😄 How’s it going?"],
      ],
    },
    moods: [
      { face: "happy", answers: [
        { meaning: "I’m good, thanks!", text: "ça va bien, merci !", word: ["merci", "thanks", ["pardon", "de rien"]] },
        { meaning: "Great, thanks!", text: "super, merci !", word: ["merci", "thanks", ["pardon", "de rien"]] }, { meaning: "I’m fine, fine!", text: "ça va, ça va !" },
        { meaning: "Spot on!", text: "nickel !" }, { meaning: "All chill", text: "tranquille" },
      ], reactions: [
        ["super ! alors on discute un peu", "Great! Let’s chat a bit, then"], ["top ! on papote un peu, alors 😊", "Great! Let’s chat a little, then 😊"],
        ["cool ! allez, on discute", "Cool! Come on, let’s chat"],
      ] },
      { face: "playful", answers: [
        { meaning: "Meh, so-so", text: "bof, comme ci comme ça" }, { meaning: "It could be worse", text: "ça peut aller" }, { meaning: "Not great", text: "pas terrible" },
        { meaning: "So-so…", text: "moyen…" },
      ], reactions: [
        ["d’accord… on y va doucement", "Okay… we’ll take it slow"], ["ça arrive. alors rien de compliqué", "It happens. Nothing complicated, then"],
        ["ok, alors tout en douceur", "OK, nice and gentle, then"],
      ] },
      { face: "happy", answers: [
        { meaning: "I’ve got no energy left", text: "j’ai plus d’énergie" }, { meaning: "Crazy day…", text: "journée de dingue…" },
        { meaning: "Out of battery", text: "plus de batterie" }, { meaning: "Today was exhausting", text: "c’était crevant aujourd’hui" },
      ], reactions: [
        ["alors rien de difficile, tout en douceur", "Then nothing hard, nice and gentle"], ["aïe… alors tranquille, promis", "Ouch… easy, then, promise"],
        ["ok, juste deux mots, sans effort", "OK, just a few words, no effort"],
      ] },
    ],
  },
};

/** How L2 offers to stop, and the two answers: stop here, or a bit more. */
export const CLOSINGS: Record<LanguageCode, { lines: Said[]; late: Said[]; stop: Said; stopped: Said[]; more: Said; going: Said[] }> = {
  it: {
    lines: [["ci fermiamo qui?", "Shall we stop here?"], ["facciamo una pausa qui?", "Shall we take a break here?"], ["per oggi può bastare?", "Is that enough for today?"], ["dai, chiudiamo qui per oggi?", "Shall we wrap up here for today?"]],
    late: [["è tardi… ci fermiamo qui?", "It’s late… shall we stop here?"], ["si è fatto tardi, chiudiamo qui?", "It’s got late, shall we wrap up here?"]],
    stop: ["sì, basta così", "Yes, that’s enough"],
    stopped: [["bella chiacchierata! a presto 👋", "Nice chat! See you soon 👋"], ["grazie della chiacchierata, a presto!", "Thanks for the chat, see you soon!"], ["ci sentiamo! alla prossima", "Talk soon! Until next time"]],
    more: ["ancora un po’!", "A bit more!"],
    going: [["va bene, ancora qualche messaggio", "Okay, a few more messages"], ["dai, allora continuiamo!", "Come on, then, let’s keep going!"]],
  },
  de: {
    lines: [["sollen wir hier aufhören?", "Shall we stop here?"], ["machen wir hier eine Pause?", "Shall we take a break here?"], ["reicht’s für heute?", "Enough for today?"]],
    late: [["ist schon spät… sollen wir aufhören?", "It’s late… shall we stop?"], ["es ist spät, Schluss für heute?", "It’s late, done for today?"]],
    stop: ["ja, das reicht", "Yes, that’s enough"],
    stopped: [["schön war’s! bis bald 👋", "That was nice! See you soon 👋"], ["danke fürs Quatschen, bis zum nächsten Mal!", "Thanks for the chat, until next time!"]],
    more: ["noch ein bisschen!", "A bit more!"],
    going: [["okay, noch ein paar Nachrichten", "Okay, a few more messages"], ["na dann, weiter geht’s!", "Well then, let’s keep going!"]],
  },
  es: {
    lines: [["¿lo dejamos aquí?", "Shall we stop here?"], ["¿hacemos una pausa aquí?", "Shall we take a break here?"], ["¿por hoy ya está?", "Is that it for today?"]],
    late: [["es tarde… ¿lo dejamos aquí?", "It’s late… shall we stop here?"], ["ya es tarde, ¿lo dejamos por hoy?", "It’s late now, shall we leave it for today?"]],
    stop: ["sí, ya está", "Yes, that’s it"],
    stopped: [["qué buena charla! hasta pronto 👋", "What a nice chat! See you soon 👋"], ["gracias por la charla, hasta la próxima!", "Thanks for the chat, until next time!"]],
    more: ["un poco más!", "A bit more!"],
    going: [["vale, unos mensajes más", "Okay, a few more messages"], ["venga, seguimos!", "Come on, let’s keep going!"]],
  },
  fr: {
    lines: [["on s’arrête là ?", "Shall we stop here?"], ["on fait une pause ici ?", "Shall we take a break here?"], ["ça suffit pour aujourd’hui ?", "Enough for today?"]],
    late: [["il est tard… on s’arrête là ?", "It’s late… shall we stop here?"], ["il se fait tard, on arrête pour aujourd’hui ?", "It’s getting late, shall we stop for today?"]],
    stop: ["oui, ça suffit", "Yes, that’s enough"],
    stopped: [["super discussion ! à bientôt 👋", "Great chat! See you soon 👋"], ["merci pour la discussion, à la prochaine !", "Thanks for the chat, until next time!"]],
    more: ["encore un peu !", "A bit more!"],
    going: [["d’accord, encore quelques messages", "Okay, a few more messages"], ["allez, on continue !", "Come on, let’s keep going!"]],
  },
};
