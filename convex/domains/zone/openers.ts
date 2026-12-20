import type { LanguageCode } from "../../../shared/learning-profile/languages";
import type { ZoneFace } from "../../../shared/zone/model";
import type { ZoneExchange } from "./tables";
import { pick } from "./topics";

type Said = [text: string, translation: string];
type Reply = { meaning: string; text: string; word?: [text: string, translation: string, wrong: [string, string]]; reactions: Said[]; face: ZoneFace };

/** When the learner opens the chat: the part of their day, or back again after chatting earlier today. */
export type ZoneMoment = "morning" | "day" | "evening" | "late" | "again";

const GREETINGS: Record<LanguageCode, { lines: Record<ZoneMoment, Said[]>; replies: Reply[] }> = {
  it: {
    lines: {
      morning: [["Buongiorno! Come va?", "Good morning! How’s it going?"], ["Buongiorno! Dormito bene?", "Good morning! Sleep well?"]],
      day: [["Ciao! Come va la giornata?", "Hi! How’s the day going?"], ["Ehi, tutto bene?", "Hey, all good?"]],
      evening: [["Buonasera! Com’è andata oggi?", "Good evening! How did today go?"], ["Ciao! Com’è andata la giornata?", "Hi! How did the day go?"]],
      late: [["Ciao! Ancora in piedi? Tutto bene?", "Hi! Still up? All good?"], ["Ehi, nottata lunga? Come va?", "Hey, long night? How’s it going?"]],
      again: [["Rieccoti! Come va?", "You’re back! How’s it going?"], ["Ehi, di nuovo qui! Tutto bene?", "Hey, back again! All good?"]],
    },
    replies: [
      { meaning: "Good, thanks", text: "Bene, grazie!", word: ["grazie", "thanks", ["prego", "scusa"]], face: "happy", reactions: [
        ["Che bello! Allora facciamo due chiacchiere.", "Great! Let’s have a little chat, then."], ["Ottimo! Dai, chiacchieriamo un po’.", "Great! Come on, let’s chat a bit."], ["Mi fa piacere! Due parole insieme, allora.", "Glad to hear it! A few words together, then."]] },
      { meaning: "So-so", text: "Così così.", face: "playful", reactions: [
        ["Capito. Allora andiamo piano.", "Got it. Let’s take it easy, then."], ["Eh, ci sta. Facciamo una cosa leggera.", "Eh, fair enough. Let’s keep it light."], ["Succede. Allora niente di difficile.", "It happens. Nothing hard, then."]] },
      { meaning: "I’m wiped out", text: "Sono a pezzi.", word: ["a pezzi", "wiped out", ["a casa", "in ritardo"]], face: "happy", reactions: [
        ["Allora niente fatica. Facile facile.", "Then no effort. Nice and easy."], ["Ahi. Allora si pensa poco, promesso.", "Ouch. Barely any thinking, then, promise."], ["Capito, allora andiamo con calma.", "Got it, we’ll go slowly, then."]] },
    ],
  },
  de: {
    lines: {
      morning: [["Guten Morgen! Wie geht’s?", "Good morning! How’s it going?"], ["Morgen! Gut geschlafen?", "Morning! Sleep well?"]],
      day: [["Hallo! Wie läuft dein Tag?", "Hi! How’s your day going?"], ["Hey, alles gut?", "Hey, all good?"]],
      evening: [["Guten Abend! Wie war dein Tag?", "Good evening! How was your day?"], ["Hi! Wie war’s heute?", "Hi! How was today?"]],
      late: [["Hey, noch wach? Alles gut?", "Hey, still up? All good?"], ["Hi! Lange Nacht? Wie geht’s?", "Hi! Long night? How’s it going?"]],
      again: [["Da bist du ja wieder! Wie geht’s?", "There you are again! How’s it going?"], ["Hey, schon wieder da! Alles gut?", "Hey, back already! All good?"]],
    },
    replies: [
      { meaning: "Good, thanks", text: "Gut, danke!", word: ["danke", "thanks", ["bitte", "Entschuldigung"]], face: "happy", reactions: [
        ["Super! Dann lass uns ein bisschen quatschen.", "Great! Let’s chat a bit, then."], ["Schön! Dann plaudern wir ein bisschen.", "Nice! Let’s chat a little, then."]] },
      { meaning: "So-so", text: "Geht so.", face: "playful", reactions: [
        ["Verstehe. Dann machen wir’s ganz ruhig.", "I see. Then we’ll take it easy."], ["Kenn ich. Dann bleibt’s ganz locker.", "I know the feeling. We’ll keep it easy."]] },
      { meaning: "I’m wiped out", text: "Ich bin total kaputt.", word: ["kaputt", "wiped out", ["pünktlich", "zu Hause"]], face: "happy", reactions: [
        ["Dann ganz entspannt. Nur ein paar Nachrichten.", "Then nice and relaxed. Just a few messages."], ["Oh je. Dann ohne Stress, versprochen.", "Oh dear. No stress, then, promise."]] },
    ],
  },
  es: {
    lines: {
      morning: [["¡Buenos días! ¿Qué tal?", "Good morning! How’s it going?"], ["¡Buenos días! ¿Has dormido bien?", "Good morning! Did you sleep well?"]],
      day: [["¡Hola! ¿Cómo va el día?", "Hi! How’s the day going?"], ["¡Hey! ¿Todo bien?", "Hey! All good?"]],
      evening: [["¡Hola! ¿Qué tal el día?", "Hi! How was the day?"], ["¡Buenas! ¿Cómo te ha ido hoy?", "Evening! How did today go?"]],
      late: [["¡Hola! ¿Sigues por aquí? ¿Todo bien?", "Hi! Still around? All good?"], ["¡Hey! ¿Noche larga? ¿Qué tal?", "Hey! Long night? How’s it going?"]],
      again: [["¡Otra vez por aquí! ¿Qué tal?", "Back again! How’s it going?"], ["¡Hey, ya estás de vuelta! ¿Todo bien?", "Hey, you’re back already! All good?"]],
    },
    replies: [
      { meaning: "Good, thanks", text: "¡Bien, gracias!", word: ["gracias", "thanks", ["perdón", "de nada"]], face: "happy", reactions: [
        ["¡Genial! Entonces charlamos un poco.", "Great! Let’s chat a little, then."], ["¡Qué bien! Pues hablamos un rato.", "Great! Let’s talk for a bit, then."]] },
      { meaning: "So-so", text: "Más o menos.", face: "playful", reactions: [
        ["Vale. Entonces vamos con calma.", "Okay. Let’s take it slow, then."], ["Pasa. Pues algo tranquilo.", "It happens. Something easy, then."]] },
      { meaning: "I’ve got no energy", text: "Estoy sin energía.", word: ["sin energía", "with no energy", ["con prisa", "en casa"]], face: "happy", reactions: [
        ["Entonces, todo fácil y con calma.", "Then everything easy and calm."], ["Uf. Pues nada difícil, prometido.", "Oof. Nothing hard, then, promise."]] },
    ],
  },
  fr: {
    lines: {
      morning: [["Bonjour ! Ça va ?", "Good morning! How’s it going?"], ["Bonjour ! La journée commence bien ?", "Good morning! Is the day starting well?"]],
      day: [["Salut ! Ta journée se passe bien ?", "Hi! Is your day going well?"], ["Coucou, ça va bien ?", "Hey, all good?"]],
      evening: [["Bonsoir ! Ta journée s’est bien passée ?", "Good evening! Did your day go well?"], ["Salut ! C’était comment, aujourd’hui ?", "Hi! How was today?"]],
      late: [["Coucou ! Encore debout ? Ça va ?", "Hey! Still up? How’s it going?"], ["Salut ! Longue soirée ? Ça va ?", "Hi! Long evening? How’s it going?"]],
      again: [["Te revoilà ! Ça va ?", "There you are again! How’s it going?"], ["Coucou, déjà de retour ! Ça va ?", "Hey, back already! How’s it going?"]],
    },
    replies: [
      { meaning: "Good, thanks", text: "Ça va bien, merci !", word: ["merci", "thanks", ["pardon", "de rien"]], face: "happy", reactions: [
        ["Super ! Alors on discute un peu.", "Great! Let’s chat a bit, then."], ["Top ! On papote un peu, alors.", "Great! Let’s chat a little, then."]] },
      { meaning: "So-so", text: "Bof, comme ci comme ça.", face: "playful", reactions: [
        ["D’accord. On y va doucement.", "Okay. We’ll take it slow."], ["Ça arrive. Alors rien de compliqué.", "It happens. Nothing complicated, then."]] },
      { meaning: "I’ve got no energy left", text: "Je n’ai plus d’énergie.", face: "happy", reactions: [
        ["Alors rien de difficile. Tout en douceur.", "Then nothing hard. Nice and gentle."], ["Aïe. Alors tranquille, promis.", "Ouch. Easy, then, promise."]] },
    ],
  },
};

const CLOSINGS: Record<LanguageCode, { lines: Said[]; late: Said[]; stop: Said; stopped: Said[]; more: Said; going: Said[] }> = {
  it: {
    lines: [["Ci fermiamo qui?", "Shall we stop here?"], ["Facciamo una pausa qui?", "Shall we take a break here?"], ["Per oggi può bastare?", "Is that enough for today?"]],
    late: [["È tardi. Ci fermiamo qui?", "It’s late. Shall we stop here?"], ["Si è fatto tardi. Chiudiamo qui?", "It’s got late. Shall we wrap up here?"]],
    stop: ["Sì, basta così.", "Yes, that’s enough."],
    stopped: [["Ottimo lavoro. A presto!", "Great work. See you soon!"], ["Bella chiacchierata! Alla prossima.", "Nice chat! Until next time."], ["Grazie della chiacchierata. A presto!", "Thanks for the chat. See you soon!"]],
    more: ["Ancora un po’!", "A bit more!"],
    going: [["Va bene, ancora qualche messaggio.", "Okay, a few more messages."], ["Dai, allora continuiamo!", "Come on, then, let’s keep going!"]],
  },
  de: {
    lines: [["Sollen wir hier aufhören?", "Shall we stop here?"], ["Machen wir hier eine Pause?", "Shall we take a break here?"]],
    late: [["Es ist spät. Sollen wir hier aufhören?", "It’s late. Shall we stop here?"], ["Es ist schon spät. Schluss für heute?", "It’s already late. Done for today?"]],
    stop: ["Ja, das reicht.", "Yes, that’s enough."],
    stopped: [["Gut gemacht. Bis bald!", "Well done. See you soon!"], ["Schön war’s! Bis zum nächsten Mal.", "That was nice! Until next time."]],
    more: ["Noch ein bisschen!", "A bit more!"],
    going: [["Okay, noch ein paar Nachrichten.", "Okay, a few more messages."], ["Na dann, weiter geht’s!", "Well then, let’s keep going!"]],
  },
  es: {
    lines: [["¿Lo dejamos aquí?", "Shall we stop here?"], ["¿Hacemos una pausa aquí?", "Shall we take a break here?"]],
    late: [["Es tarde. ¿Lo dejamos aquí?", "It’s late. Shall we stop here?"], ["Ya es tarde. ¿Lo dejamos por hoy?", "It’s late now. Shall we leave it for today?"]],
    stop: ["Sí, ya está.", "Yes, that’s it."],
    stopped: [["¡Buen trabajo! ¡Hasta pronto!", "Great work! See you soon!"], ["¡Qué buena charla! Hasta la próxima.", "What a nice chat! Until next time."]],
    more: ["¡Un poco más!", "A bit more!"],
    going: [["Vale, unos mensajes más.", "Okay, a few more messages."], ["¡Venga, seguimos!", "Come on, let’s keep going!"]],
  },
  fr: {
    lines: [["On s’arrête là ?", "Shall we stop here?"], ["On fait une pause ici ?", "Shall we take a break here?"]],
    late: [["Il est tard. On s’arrête là ?", "It’s late. Shall we stop here?"], ["Il se fait tard. On arrête pour aujourd’hui ?", "It’s getting late. Shall we stop for today?"]],
    stop: ["Oui, ça suffit.", "Yes, that’s enough."],
    stopped: [["Bien joué. À bientôt !", "Well done. See you soon!"], ["Super discussion ! À la prochaine.", "Great chat! Until next time."]],
    more: ["Encore un peu !", "A bit more!"],
    going: [["D’accord, encore quelques messages.", "Okay, a few more messages."], ["Allez, on continue !", "Come on, let’s keep going!"]],
  },
};

/** A repeatable random source, so a choice made from a session and turn comes out the same on every read. */
export function seeded(seed: string) {
  let state = 2166136261;
  for (let index = 0; index < seed.length; index += 1) state = Math.imul(state ^ seed.charCodeAt(index), 16777619);
  return () => {
    state = Math.imul(state ^ (state >>> 15), 2246822507) >>> 0;
    return (state % 100_000) / 100_000;
  };
}

const TIRED = 2;
export const STOP_REPLY = "stop";
export const MORE_REPLY = "more";

/** The handwritten hello every chat opens with, worded for the moment. */
export function greeting(language: LanguageCode, moment: ZoneMoment, random: () => number = Math.random): ZoneExchange {
  const { lines, replies } = GREETINGS[language];
  const line = pick(lines[moment], random);
  return {
    key: "greeting",
    kind: "greeting",
    beat: "chat",
    topicMove: "first",
    line: { text: line[0], translation: line[1], face: "happy" },
    replies: replies.map((reply, index) => {
      const reaction = pick(reply.reactions, random);
      return {
        key: `greeting-${index + 1}`,
        meaning: reply.meaning,
        text: reply.text,
        ...(reply.word ? { word: { text: reply.word[0], translation: reply.word[1] } } : {}),
        wrongWords: reply.word ? reply.word[2] : [],
        reaction: { text: reaction[0], translation: reaction[1], face: reply.face },
        ...(index === TIRED ? { intent: "easier" as const, item: "intent-easier" } : {}),
      };
    }),
  };
}

/** The offer to stop. It is read on every look at the session, so its wording comes from the session and turn rather than chance. */
export function closing(language: LanguageCode, turn: number, late: boolean, seed: string): ZoneExchange {
  const words = CLOSINGS[language];
  const random = seeded(`${seed}:${turn}`);
  const line = pick(late ? words.late : words.lines, random);
  const stopped = pick(words.stopped, random);
  const going = pick(words.going, random);
  return {
    key: `closing-${turn}`,
    kind: "closing",
    beat: "chat",
    topicMove: "continue",
    line: { text: line[0], translation: line[1], face: "happy" },
    replies: [
      { key: STOP_REPLY, meaning: "Yes, that’s enough", text: words.stop[0], wrongWords: [], reaction: { text: stopped[0], translation: stopped[1], face: "happy" } },
      { key: MORE_REPLY, meaning: "A bit more", text: words.more[0], wrongWords: [], reaction: { text: going[0], translation: going[1], face: "excited" } },
    ],
  };
}
