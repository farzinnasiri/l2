import type { GameContent, MissionDefinition, MissionStage } from "../episode-pack";
const stage = (id: string, goal: string, text: string, translation: string, facts: string[], reply: string): MissionStage => ({
  id, goal, opening: { text, translation }, facts, requiredFacts: facts, outcomes: ["agreed"],
  help: { nudge: goal, chunks: [reply.split(",")[0], "Un attimo, per favore."], reply },
});
const mission = (input: Partial<MissionDefinition> & Pick<MissionDefinition, "id" | "title" | "goal" | "place" | "characterId" | "stages">): MissionDefinition => ({
  kind: "side", minDay: 1, bands: ["low", "mid", "high"], parameters: {}, maxTurns: 10,
  complications: [
    { id: "misheard", text: "The character mishears the first request. Ask or clarify once before agreeing.", opening: "Scusi, con questo rumore sento poco.", translation: "Sorry, with this noise I can hardly hear." },
    { id: "queue", text: "There is a queue. The character is rushed but responds to clear requests.", opening: "C'è un po' di fila oggi, mi dica pure.", translation: "There's a bit of a queue today; go ahead." },
  ], rewards: [], result: { text: "D'accordo, grazie! A presto.", translation: "Agreed, thank you! See you soon." }, ...input,
});

export const italianMissions: MissionDefinition[] = [
  mission({ id: "market", kind: "story", title: "La spesa da Rita", goal: "Buy {quantity} of {produce}, and {herb}. Confirm the price: €{price}.", place: "market", characterId: "merchant",
    parameters: { quantity: ["mezzo chilo", "un chilo"], produce: ["pomodori", "zucchine"], herb: ["basilico", "prezzemolo"], price: ["3.60", "4.20", "4.80"] }, priceParameter: "price",
    complications: [
      { id: "out_of_stock", text: "Only one small bunch of the herb remains; agree on it explicitly.", opening: "Di {herb} mi è rimasto solo un mazzetto, va bene?", translation: "I only have one little bunch of {herb} left, is that okay?" },
      { id: "wrong_change", text: "Rita almost charges one euro extra. Learner should confirm the displayed price before completion.", opening: "Oggi il totale è {price} euro, controlliamo insieme.", translation: "Today the total is {price} euros; let's check it together." },
    ], stages: [
      stage("request", "Ask for {quantity} of {produce} and {herb}.", "Buongiorno! Cosa le do oggi?", "Good morning! What can I get you today?", ["produce_requested", "herb_requested"], "Buongiorno, vorrei {quantity} di {produce} e del {herb}, per favore."),
      stage("confirm", "Resolve the complication and explicitly confirm €{price}. A greeting or a bare thanks does not confirm the price.", "Allora, {price} euro. Le va bene?", "So, {price} euros. Is that all right?", ["price_agreed"], "Va bene il mazzetto, confermo {price} euro, grazie."),
    ], rewards: [{ item: "produce", label: "{quantity} di {produce}" }, { item: "herb", label: "{herb}" }], result: { text: "Ecco {produce} e {herb}. Alla prossima, {name}!", translation: "Here's your {produce} and {herb}. See you next time, {name}!" } }),
  mission({ id: "parcel", title: "Il pacco di Davide", goal: "Arrange a delivery and collect the parcel at the kiosk.", place: "kiosk", characterId: "courier",
    stages: [stage("delivery", "Give your name and arrange collection here.", "Ho un pacco. Mi ricorda il suo nome?", "I have a parcel. Remind me of your name?", ["name_given", "collection_agreed"], "Sono {name}, ritiro qui il mio pacco, grazie.")], rewards: [{ item: "parcel", label: "Il pacco" }] }),
  mission({ id: "lunch", title: "Pranzo con Chiara", goal: "Order {food} for lunch and ask Chiara to join you.", place: "restaurant", characterId: "host",
    parameters: { food: ["la pasta al pomodoro", "un'insalata"], price: ["9.50", "11.50"] }, priceParameter: "price",
    stages: [stage("order", "Order {food} and ask for a table for two, mentioning Chiara.", "Chiara arriva tra poco. Per lei cosa porto?", "Chiara will be here shortly. What can I bring you?", ["food_ordered", "company_invited"], "Vorrei {food}, per favore. Un tavolo per due, viene anche Chiara."), stage("confirm", "Confirm the price €{price} and finish the order.", "Sono {price} euro. Va bene?", "That's {price} euros. Is that okay?", ["price_agreed"], "Sì, {price} euro va bene, grazie.")], rewards: [{ item: "lunch", label: "{food}" }] }),
  mission({ id: "station-ticket", title: "Un biglietto per {destination}", goal: "Buy a ticket to {destination} and confirm the changed platform.", place: "station", characterId: "stationkeeper", generatedContext: true,
    parameters: { destination: ["Ostia", "Tivoli", "Fiumicino"], platform: ["due", "quattro", "sei"], price: ["2.00", "3.00"] }, priceParameter: "price",
    complications: [{ id: "platform_changed", text: "The platform has changed to {platform}. Get the learner to confirm the new platform before selling the ticket.", opening: "Attenzione, oggi si parte dal binario {platform}.", translation: "Attention, today departure is from platform {platform}." }],
    stages: [stage("ticket", "Request a ticket to {destination}, confirm platform {platform} and €{price}.", "Dove vuole andare? Il biglietto costa {price} euro.", "Where would you like to go? The ticket costs {price} euros.", ["destination_requested", "platform_confirmed", "price_agreed"], "Un biglietto per {destination}, per favore. Binario {platform}, giusto? Va bene, {price} euro.")], rewards: [{ item: "ticket", label: "Biglietto per {destination}" }] }),
  mission({ id: "pharmacy", title: "Due parole in farmacia", goal: "Describe {symptom}, for {duration}, and ask whom to contact. Language rehearsal, no medical advice.", place: "pharmacy", characterId: "pharmacist",
    parameters: { symptom: ["un mal di gola", "un po' di tosse"], duration: ["due giorni", "ieri" ] },
    stages: [stage("symptom", "Describe {symptom}, how long ({duration}), and ask whether to speak with a doctor. Do not recommend medicines, doses or diagnoses.", "Buongiorno. Mi dica, che cosa sente?", "Good morning. Tell me, what are you feeling?", ["symptom_described", "duration_given", "referral_requested"], "Ho {symptom}, da {duration}. Posso parlare con un medico?")], result: { text: "Grazie, ora ho capito. Per un parere medico senta il suo medico.", translation: "Thank you, now I understand. For medical advice, contact your doctor." } }),
  mission({ id: "cafe", title: "Un caffè al banco", goal: "Order {drink} at the counter and confirm the price.", place: "cafe", characterId: "barista",
    parameters: { drink: ["un caffè", "un decaffeinato", "un cappuccino"], price: ["1.20", "1.50", "1.80"] }, priceParameter: "price",
    stages: [stage("coffee", "Order {drink} at the counter and confirm €{price}.", "Buongiorno! Al banco o al tavolo? Sono {price} euro.", "Good morning! At the counter or at a table? That's {price} euros.", ["drink_ordered", "counter_requested", "price_agreed"], "{drink} al banco, per favore. Sì, {price} euro va bene.")], rewards: [{ item: "coffee", label: "{drink}" }] }),
  mission({ id: "river-favor", title: "Sul Lungotevere", goal: "Return a dropped {object} to Bruno and check it is his.", place: "river", characterId: "neighbor",
    parameters: { object: ["portafoglio", "taccuino"] },
    stages: [stage("return", "Explain you found a {object} and ask Bruno if it belongs to him.", "Aspetta, mi manca qualcosa…", "Wait, I'm missing something…", ["object_described", "owner_checked"], "Scusi, ho trovato un {object}. È suo?")]}),
  mission({ id: "forum-directions", title: "Ci vediamo al Foro", goal: "Arrange to meet Chiara by the holograms at the forum at {time}.", place: "forum", characterId: "colleague",
    parameters: { time: ["le tre", "le quattro", "le cinque"] },
    stages: [stage("meeting", "Propose meeting by the forum's holograms at {time} and agree a location.", "Ciao! Dove ci vediamo più tardi?", "Hi! Where shall we meet later?", ["place_agreed", "time_agreed"], "Ci vediamo al Foro, vicino agli ologrammi, alle {time}, va bene?")]}),
  mission({ id: "tower-return", title: "Si può riparare?", goal: "Explain that your {object} does not work and request a repair.", place: "tower", characterId: "neighbor", minDay: 2, bands: ["mid", "high"], relationship: { characterId: "neighbor", meetings: 1 },
    parameters: { object: ["caricatore solare", "orologio"] },
    stages: [stage("fault", "Describe the broken {object}, explain the fault and request repair rather than replacement.", "Vediamo un po', che problema ha?", "Let's see, what's the problem?", ["fault_explained", "repair_requested"], "Il mio {object} non si accende. Si può riparare, per favore?")]}),
  mission({ id: "courier-call", kind: "event", title: "Davide ti cerca", goal: "Agree where Davide should leave a parcel.", place: "home", characterId: "courier",
    complications: [{ id: "bad_line", text: "A noisy phone line. Ask for or provide a clear delivery location.", opening: "Pronto? Sono Davide, il corriere. Mi sente?", translation: "Hello? It's Davide, the courier. Can you hear me?" }],
    stages: [stage("delivery", "Agree to collect a parcel from the kiosk. Repair alone cannot finish the mission.", "Lo lascio all'edicola, va bene?", "I'll leave it at the kiosk, is that okay?", ["delivery_agreed"], "Pronto, sì, lasci pure il pacco all'edicola, grazie.")]}),
];

export const italianGame: GameContent = {
  home: "home", initialWalletCents: 4000, missions: italianMissions, moods: ["relaxed", "busy", "cheerful", "thoughtful"],
  eventCooldownMs: 120_000, eventChance: 0.35,
  events: [
    { id: "phone", kind: "call", missionId: "courier-call", text: "Davide ti sta chiamando.", translation: "Davide is calling you." },
    { id: "lost-object", kind: "notice", missionId: "river-favor", text: "Bruno ha perso qualcosa sul Lungotevere.", translation: "Bruno has dropped something on the river walk." },
    { id: "greeting", kind: "notice", text: "Chiara: «Ciao! Ci vediamo in giro!»", translation: "Chiara: 'Hi! See you around!'" },
    { id: "meet", kind: "notice", missionId: "forum-directions", text: "Un messaggio di Chiara: «Passi al Foro?»", translation: "A message from Chiara: 'Coming to the forum?'" },
  ],
};
