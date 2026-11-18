import type { CastId, Episode, Line, Move, TurnResult } from "../model";
import type { EpisodePack } from "../episode-pack";
import { italianCast } from "./italian-cast";
import { italianGame } from "./italian-missions";
import { italianWorld } from "./italian-world";

const line = (speaker: CastId, text: string, translation: string): Line => ({ speaker, text, translation });
function normalize(text: string) {
  return text.toLocaleLowerCase("it").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}
function detectRepair(text: string): Move | null {
  const t = normalize(text);
  if (/^pronto chi parla( per favore)?$/.test(t)) return "ask_identity";
  if (/^pronto( per favore)?$/.test(t)) return "answer_call";
  if (/^(scusi )?(chi parla|con chi parlo|chi e)( per favore)?$/.test(t)) return "ask_identity";
  if (/^(scusi )?(un attimo|un momento|aspetti|aspetta)( per favore| grazie)?$/.test(t)) return "ask_wait";
  if (/^(scusi )?((puo|puoi|potrebbe) )?(parlare |parli |parla )?(piu piano|piu lentamente)( per favore| grazie)?$/.test(t)) return "ask_slower";
  if (/^(scusi )?((puo|puoi|potrebbe) )?(ripetere|ripeta|ripeti|ancora una volta)( per favore| grazie)?$/.test(t)) return "ask_repeat";
  if (/^(scusi )?(non ho capito|non capisco)( niente| bene)?$/.test(t)) return "not_understood";
  if (/^(scusi )?(la |ti )?richiamo( io)?( piu tardi| dopo)( grazie)?$/.test(t)) return "defer_callback";
  return null;
}

// The explicit offline path recognizes the authored help line, not arbitrary lexical guesses.
function classifyFallback(state: Episode, text: string): TurnResult {
  const e = state.encounter!;
  const authored = normalize(text) === normalize(helpFor(state).reply);
  return {
    npcLines: [], learnerMove: authored ? "request" : "unintelligible", npcMood: "neutral", languageNote: null,
    facts: authored && e.id === "market" ? ["shopping:primary", "shopping:secondary"] : [],
    proposedOutcome: !authored ? null : e.beat === "delivery" ? "agreed_arrive_now" : e.beat === "company" ? "accepted_company" : e.beat === "resume" ? "order_placed" : null,
  };
}

function helpFor(state: Episode): { nudge: string; chunks: string[]; reply: string } {
  const beat = state.encounter?.beat;
  if (beat === "hello") return { nudge: "You're allowed to start with one word. Find out who's calling.", chunks: ["Pronto?", "Chi parla?"], reply: "Pronto? Chi parla?" };
  if (beat === "delivery") return { nudge: "The courier needs a plan. Come downstairs, or arrange another place.", chunks: ["Un attimo, per favore.", "Può ripetere, per favore?"], reply: "Arrivo subito, un attimo per favore." };
  if (beat === "company") return { nudge: "Two people, one mouth. Buy a moment, then answer Chiara.", chunks: ["Un attimo, per favore.", "Ciao, Chiara!"], reply: "Un attimo, per favore. Ciao Chiara! Certo, siediti con me." };
  if (beat === "collect") return { nudge: "Say you're here for the parcel, and give your name.", chunks: ["Sono qui per un pacco.", `Mi chiamo ${state.name}.`], reply: `Buongiorno, sono ${state.name}. Sono qui per il mio pacco.` };
  if (beat === "order" || beat === "resume") return { nudge: "You only need to ask for something you'd like.", chunks: ["Vorrei…", "Per me…"], reply: beat === "order" ? "Per me un'acqua naturale, per favore." : "Vorrei la pasta al pomodoro, per favore." };
  if (beat === "quantity") return { nudge: "Half a kilo is enough. Don't forget the basil.", chunks: ["Mezzo chilo, grazie.", "Anche del basilico."], reply: "Sì, mezzo chilo e del basilico, per favore." };
  return { nudge: "Tomatoes and basil. A greeting and a simple request will do.", chunks: ["Vorrei dei pomodori…", "E del basilico, grazie."], reply: "Buongiorno! Vorrei mezzo chilo di pomodori e del basilico, per favore." };
}

export const italianNeighborhood: EpisodePack = {
  id: "italian-neighborhood", language: "it", languageName: "Italian", locale: "it-IT", direction: "ltr",
  title: "Sabato in Piazzetta", neighborhood: "Piazzetta dei Limoni", dayLabel: "Sabato",
  cast: italianCast,
  places: [
    { id: "home", name: "Casa", entrance: { x: 10, y: 7 } },
    { id: "market", name: "Mercato", entrance: { x: 8, y: 17 } },
    { id: "square", name: "Piazzetta", entrance: { x: 15, y: 15 } },
    { id: "kiosk", name: "Edicola", entrance: { x: 23, y: 18 } },
    { id: "restaurant", name: "Da Nino", entrance: { x: 23, y: 9 } },
    { id: "station", name: "Stazione", entrance: { x: 43, y: 12 } },
    { id: "pharmacy", name: "Farmacia", entrance: { x: 35, y: 25 } },
    { id: "cafe", name: "Bar Aurora", entrance: { x: 38, y: 29 } },
    { id: "river", name: "Lungotevere", entrance: { x: 46, y: 39 } },
    { id: "forum", name: "Foro", entrance: { x: 18, y: 42 } },
    { id: "tower", name: "Torre verde", entrance: { x: 66, y: 43 } },
  ],
  game: italianGame,
  world: italianWorld,
  rules: {
    callAfterMs: 45_000, ringMs: 18_000, waitMs: 15_000, patience: 3,
    silenceMs: { low: 9000, mid: 7000, high: 6000 },
    maxTurns: { market: 8, call: 7, parcel: 4, lunch: 10 },
    companyAfterTurn: 2, shoppingMinimumTurns: 2, seedOffset: 0,
  },
  scripts: {
    marketOpening: line("merchant", "Buongiorno! Guardi che bei pomodori. Cosa le do?", "Good morning! Look at these lovely tomatoes. What can I get you?"),
    marketReturn: line("merchant", "Ancora qui! Cosa le serve?", "Back again! What do you need?"),
    callOpening: line("courier", "Pronto? … Pronto?", "Hello? … Hello?"),
    parcelKioskOpening: line("merchant", "Buongiorno. È qui per un pacco? A che nome?", "Hello. Are you here for a parcel? Under what name?"),
    parcelHomeOpening: line("courier", "Lei è {name}? Un pacco per lei. Firmi qui, per favore.", "Are you {name}? A parcel for you. Sign here, please."),
    lunchOpening: line("host", "Buongiorno! Si accomodi. Cosa le porto da bere?", "Hello! Take a seat. What can I bring you to drink?"),
    delivery: [line("courier", "Sono il corriere. Ho un pacco per lei, ma non trovo il numero. È il dodici?", "I'm the courier. I have a parcel for you, but I can't find the number. Is it twelve?"), line("courier", "Buongiorno, sono il corriere. Sono sotto casa con un pacco. Può scendere?", "Hello, I'm the courier. I'm downstairs with a parcel. Can you come down?")],
    company: [line("colleague", "{name}! Ciao! Hai visto la mail di Marco? Posso sedermi un momento?", "{name}! Hi! Did you see Marco's email? Can I sit down for a moment?"), line("colleague", "{name}! Ma ciao! Anche tu qui? Mi siedo con te?", "{name}! Oh, hi! You're here too? Shall I sit with you?")],
    callArrive: line("courier", "Va bene, l'aspetto qui sotto. A subito!", "All right, I'll wait downstairs. See you in a moment!"),
    callNeighbor: line("courier", "Perfetto, lo lascio alla vicina. Buona giornata!", "Perfect, I'll leave it with the neighbor. Have a good day!"),
    callDefer: line("courier", "Va bene, lo lascio all'edicola. Lo può ritirare lì.", "All right, I'll leave it at the newspaper kiosk. You can collect it there."),
    callMissed: line("courier", "Sono il corriere. Le ho lasciato il pacco all'edicola.", "I'm the courier. I've left your parcel at the newspaper kiosk."),
    companyAccepted: line("colleague", "Volentieri! Che bello vederti.", "Gladly! Lovely to see you."),
    companyDeclined: line("colleague", "Certo, tranquillo! Ci vediamo lunedì.", "Of course, no worries! See you Monday."),
    companyIgnored: line("colleague", "Vabbè, ci vediamo lunedì!", "All right, see you Monday!"),
    resumeAlone: line("host", "Eccomi. Oggi abbiamo pasta al pomodoro. Cosa prende?", "Here I am. Today we have pasta with tomato sauce. What would you like?"),
    resumeCompany: line("host", "Allora, per due? Per lei abbiamo pasta al pomodoro. Cosa prende?", "So, a table for two? We have pasta with tomato sauce for you. What would you like?"),
    marketCap: line("merchant", "Le do i pomodori, va bene? Ecco qui. Buona giornata!", "I'll give you the tomatoes, all right? Here you go. Have a good day!"),
    lunchCap: line("host", "Le porto il piatto del giorno. Si rilassi, arrivo subito!", "I'll bring you the dish of the day. Relax, I'll be right back!"),
    parcelCollected: line("courier", "Ecco il suo pacco. Buona giornata!", "Here's your parcel. Have a good day!"),
    waitAck: line("host", "Certo, prego.", "Of course, take your time."),
    slowDelivery: line("courier", "Ho un pacco. Sono sotto casa. Può scendere?", "I have a parcel. I'm downstairs. Can you come down?"),
    slowShopping: line("merchant", "Cosa vuole? Pomodori? Basilico?", "What would you like? Tomatoes? Basil?"),
    slowCompany: line("colleague", "Ciao! Posso sedermi qui?", "Hi! Can I sit here?"),
    slowDrink: line("host", "Cosa vuole da bere? Acqua?", "What would you like to drink? Water?"),
    slowCollect: line("courier", "Un pacco per lei. Come si chiama?", "A parcel for you. What's your name?"),
    slowFood: line("host", "Cosa vuole mangiare? Pasta?", "What would you like to eat? Pasta?"),
    mealConfirmed: line("host", "Perfetto. La pasta arriva subito. Buon appetito!", "Perfect. Your pasta will be right out. Enjoy your meal!"),
    parcelClarify: line("courier", "È qui per il pacco? Come si chiama?", "Are you here for the parcel? What's your name?"),
    marketDone: line("merchant", "Pomodori e basilico, ecco qua. Buona giornata!", "Tomatoes and basil, here you go. Have a good day!"),
    marketQuantity: line("merchant", "Mezzo chilo, va bene? Vuole anche del basilico?", "Half a kilo, all right? Would you like some basil too?"),
    marketExtra: [line("merchant", "Vuole anche delle zucchine? O solo il basilico?", "Would you also like some zucchini? Or just the basil?"), line("merchant", "E dei limoni? O le manca solo il basilico?", "And some lemons? Or are you just missing the basil?")],
    lunchFoodQuestion: line("host", "Un'acqua, certo. E da mangiare? Oggi abbiamo pasta al pomodoro.", "Water, of course. And to eat? Today we have pasta with tomato sauce."),
    callBadLine: line("courier", "Scusi, la linea è disturbata. Può scendere, o lo lascio alla vicina?", "Sorry, the line is bad. Can you come down, or shall I leave it with the neighbor?"),
  },
  notices: {
    start: "A sunny Saturday. Start at the market; lunch can wait.", wait: "A moment to breathe. They're waiting for you.", repeat: "One more time, a little slower.",
    restaurantClosed: "Nino: «Siamo ancora chiusi. Apriamo alle dodici e mezza!»", kioskEmpty: "Today's newspapers, a shady bench. No parcel here yet.",
    homeEmpty: "Your front door. The parcel hasn't arrived yet.", square: "A little shade by the fountain. Where to next?",
    parcelHome: "Davide is waiting downstairs. Head home for your parcel.", parcelKiosk: "Your parcel is at the edicola. Drop by and collect it.",
    lunchReady: "12:30. The tables at Nino's are ready.", nextPlace: "Your phone is in your pocket. Where to next?",
  },
  repairLabels: { answer_call: "Pronto?", ask_identity: "Chi parla?", ask_wait: "Un attimo, per favore.", ask_slower: "Può parlare più piano?", ask_repeat: "Può ripetere, per favore?", not_understood: "Non ho capito.", defer_callback: "La richiamo più tardi." },
  detectRepair, classifyFallback, help: helpFor,
  acceptsParcelReply: (name, text) => { const t = normalize(text); return t.includes(normalize(name)) || /\b(si|certo|firmo|grazie|pacco)\b/.test(t); },
  copy: {
    items: { tomatoes: "Pomodori", basil: "Basilico", parcel: "Il tuo pacco", lunch: "Pasta al pomodoro" },
    later: "Più tardi…", messagesTitle: "Messaggi", postcardGreeting: name => `Ciao ${name},`, stamp: "ITALIA · 1,20 €",
    introEyebrow: "One neighborhood. One Saturday.", introTitle: ["A little Italian.", "A whole little life."],
    introDescription: "Tomatoes at the market. A parcel on its way. Lunch at Nino’s. And a world that doesn’t always wait for the perfect sentence.",
    introCoach: "I’m right here if a sentence ambushes you.", errandsTitle: "Il tuo sabato", postcardEyebrow: "Un sabato tutto tuo",
    phone: { answer: "Rispondi", decline: "Rifiuta", hangUp: "Riaggancia", showWords: "Mostra le parole", hideWords: "Nascondi le parole", incoming: "Chiamata in arrivo", unknown: "Numero sconosciuto", active: "Chiamata in corso", missed: "Chiamata persa · Messaggio vocale", ended: "Chiamata terminata", caller: "Davide · Corriere" },
    errands: s => [
      { title: "Pomodori e basilico", detail: s.items.length === 2 ? "Nella borsa" : s.items.length === 1 ? "Non dimenticare il basilico" : "Un salto al mercato" },
      { title: "Il pacco arriva oggi", detail: s.parcel === "kiosk" ? "Ti aspetta all'edicola" : s.parcel === "home" ? "Il corriere è sotto casa" : s.parcel === "neighbor" ? "Al sicuro dalla vicina" : s.parcel === "collected" ? "Ritirato" : "Tieni il telefono vicino" },
      { title: "Pranzo da Nino", detail: ["collected", "neighbor"].includes(s.parcel) ? "Il tuo tavolo è pronto" : "Alle dodici e mezza" },
    ],
    interact: (place, s) => place === "market" ? "Parla con Rita"
      : place === "restaurant" ? ["collected", "neighbor"].includes(s.parcel) ? "Siediti da Nino" : "Leggi il cartello"
      : place === "kiosk" ? s.parcel === "kiosk" ? "Ritira il pacco" : "Sfoglia i giornali"
      : place === "home" ? s.parcel === "home" ? "Vai dal corriere" : "Il tuo portone" : "Riposati alla fontana",
    messages: [
      { from: "Mamma", time: "9:12", text: "Ricordati il basilico! Un bacio.", translation: "Remember the basil! Love you." },
      { from: "Chiara", time: "Ieri", text: "Buon weekend! Ci vediamo lunedì in ufficio.", translation: "Have a good weekend! See you Monday at the office." },
    ],
    postcard: s => [
      ...(s.items.includes("shopping:primary") ? [{ text: s.items.includes("shopping:secondary") ? "Ho comprato i pomodori e il basilico." : "Ho comprato i pomodori.", translation: s.items.includes("shopping:secondary") ? "I bought tomatoes and basil." : "I bought tomatoes." }] : []),
      ...(["collected", "neighbor"].includes(s.parcel) ? [{ text: s.parcel === "neighbor" ? "Ho lasciato il pacco alla vicina." : "Ho ritirato il pacco.", translation: s.parcel === "neighbor" ? "I left the parcel with my neighbor." : "I collected the parcel." }] : []),
      ...(s.lunchOrdered ? [{ text: s.company === "accepted" ? "Ho pranzato con Chiara." : "Ho ordinato il pranzo.", translation: s.company === "accepted" ? "I had lunch with Chiara." : "I ordered lunch." }] : []),
    ],
  },
};

