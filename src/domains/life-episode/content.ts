import type { Beat, CastId, EncounterId, Episode, Line, Place } from "./model";

export const CAST: Record<CastId, { name: string; role: string; sprite: number }> = {
  rita: { name: "Signora Rita", role: "Al mercato", sprite: 1 },
  davide: { name: "Davide", role: "Il corriere", sprite: 2 },
  nino: { name: "Nino", role: "Alla trattoria", sprite: 3 },
  chiara: { name: "Chiara", role: "La tua collega", sprite: 4 },
};
export const PLACES: { id: Place; name: string; x: number; y: number; walkX: number; walkY: number }[] = [
  { id: "casa", name: "Casa", x: 27, y: 32, walkX: 36, walkY: 48 },
  { id: "mercato", name: "Mercato", x: 24, y: 68, walkX: 36, walkY: 66 },
  { id: "piazzetta", name: "Piazzetta", x: 50, y: 46, walkX: 51, walkY: 58 },
  { id: "edicola", name: "Edicola", x: 77, y: 69, walkX: 68, walkY: 68 },
  { id: "trattoria", name: "Da Nino", x: 76, y: 34, walkX: 65, walkY: 48 },
];
export const REPAIR_LABELS = {
  answer_call: "Pronto?", ask_identity: "Chi parla?", ask_wait: "Un attimo, per favore.",
  ask_slower: "Può parlare più piano?", ask_repeat: "Può ripetere, per favore?",
  not_understood: "Non ho capito.", defer_callback: "La richiamo più tardi.",
} as const;
export const line = (speaker: CastId, it: string, en: string): Line => ({ speaker, it, en });
export function opening(id: EncounterId, state: Episode): Line {
  switch (id) {
    case "market": return line("rita", state.marketVisited ? "Ancora qui! Cosa le serve?" : "Buongiorno! Guardi che bei pomodori. Cosa le do?", "Good morning! Look at these lovely tomatoes. What can I get you?");
    case "call": return line("davide", "Pronto? … Pronto?", "Hello? … Hello?");
    case "parcel": return state.parcel === "kiosk"
      ? line("rita", "Buongiorno. È qui per un pacco? A che nome?", "Hello. Are you here for a parcel? Under what name?")
      : line("davide", `Lei è ${state.name}? Un pacco per lei. Firmi qui, per favore.`, `Are you ${state.name}? A parcel for you. Sign here, please.`);
    case "lunch": return line("nino", "Buongiorno! Si accomodi. Cosa le porto da bere?", "Hello! Take a seat. What can I bring you to drink?");
  }
}
export function deliveryLine(seed: number): Line {
  return seed % 2 === 0
    ? line("davide", "Sono il corriere. Ho un pacco per lei, ma non trovo il numero. È il dodici?", "I'm the courier. I have a parcel for you, but I can't find the number. Is it twelve?")
    : line("davide", "Buongiorno, sono il corriere. Sono sotto casa con un pacco. Può scendere?", "Hello, I'm the courier. I'm downstairs with a parcel. Can you come down?");
}
export function companyLine(state: Episode): Line {
  return state.seed % 2 === 0
    ? line("chiara", `${state.name}! Ciao! Hai visto la mail di Marco? Posso sedermi un momento?`, `${state.name}! Hi! Did you see Marco's email? Can I sit down for a moment?`)
    : line("chiara", `${state.name}! Ma ciao! Anche tu qui? Mi siedo con te?`, `${state.name}! Oh, hi! You're here too? Shall I sit with you?`);
}
export const BEAT_GOALS: Record<Beat, string> = {
  shopping: "Ask for tomatoes and basil. Only report items explicitly requested, not items merely mentioned by the shopkeeper.",
  quantity: "Agree on half a kilo of tomatoes, then ask whether they need basil or anything else.",
  extra: "Finish buying tomatoes and basil. Offer the seeded upsell once; accept a refusal gracefully.",
  hello: "The learner must open the phone call. Identify yourself as Davide the courier, then ask if they can come downstairs.",
  delivery: "Arrange the parcel: learner comes downstairs now, leaves it with a neighbor, or calls back later. A generic yes is only agreement if it answers your explicit delivery question.",
  collect: "Collect the parcel by giving a name or agreeing to sign.",
  order: "Take their drink order. Do not finalize lunch; another person will interrupt.",
  company: "Chiara has interrupted Nino. Determine whether the learner invites Chiara to sit, declines company, or ignores her by addressing Nino.",
  resume: "Nino returns to take a food order. Report order_placed only if the learner actually orders food. If they only greet, ask what they want to eat.",
};
export function turnPermissions(id: EncounterId, beat: Beat) {
  return {
    facts: id === "market" ? ["item:pomodori", "item:basilico"] : [],
    outcomes: id === "call" && beat === "delivery" ? ["agreed_arrive_now", "agreed_neighbor", "defer_callback"]
      : id === "lunch" && beat === "company" ? ["accepted_company", "declined_company", "ignored"]
      : id === "lunch" && beat === "resume" ? ["order_placed"] : [],
    cast: id === "market" ? ["rita"] : id === "call" ? ["davide"] : id === "lunch" ? [beat === "company" ? "chiara" : "nino"] : ["davide", "rita"],
  };
}
export function helpFor(state: Episode): { nudge: string; chunks: string[]; reply: string } {
  const beat = state.encounter?.beat;
  if (beat === "hello") return { nudge: "You're allowed to start with one word. Find out who's calling.", chunks: ["Pronto?", "Chi parla?"], reply: "Pronto? Chi parla?" };
  if (beat === "delivery") return { nudge: "The courier needs a plan. Come downstairs, or arrange another place.", chunks: ["Un attimo, per favore.", "Può ripetere, per favore?"], reply: "Arrivo subito, un attimo per favore." };
  if (beat === "company") return { nudge: "Two people, one mouth. Buy a moment, then answer Chiara.", chunks: ["Un attimo, per favore.", "Ciao, Chiara!"], reply: "Un attimo, per favore. Ciao Chiara! Certo, siediti con me." };
  if (beat === "collect") return { nudge: "Say you're here for the parcel, and give your name.", chunks: ["Sono qui per un pacco.", `Mi chiamo ${state.name}.`], reply: `Buongiorno, sono ${state.name}. Sono qui per il mio pacco.` };
  if (beat === "order" || beat === "resume") return { nudge: "You only need to ask for something you'd like.", chunks: ["Vorrei…", "Per me…"], reply: beat === "order" ? "Per me un'acqua naturale, per favore." : "Vorrei la pasta al pomodoro, per favore." };
  if (beat === "quantity") return { nudge: "Half a kilo is enough. Don't forget the basil.", chunks: ["Mezzo chilo, grazie.", "Anche del basilico."], reply: "Sì, mezzo chilo e del basilico, per favore." };
  return { nudge: "Tomatoes and basil. A greeting and a simple request will do.", chunks: ["Vorrei dei pomodori…", "E del basilico, grazie."], reply: "Buongiorno! Vorrei mezzo chilo di pomodori e del basilico, per favore." };
}
