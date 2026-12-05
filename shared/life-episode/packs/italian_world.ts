import type {
  LifeBuilding, LifeCharacter, LifeMissionDefinition, LifeMissionStage, LifePoint, LifeProp, LifeRect,
  LifeText, LifeVenue, LifeWorldAtlasConfig, LifeWorldPack,
} from "../world_pack";

const point = (x: number, y: number): LifePoint => ({ x, y });
const rect = (x: number, y: number, width: number, height: number): LifeRect => ({ x, y, width, height });
const time = (hour: number, minute = 0) => hour * 60 + minute;
const hours = (opens: number, closes: number) => ({ opens, closes });
const line = (text: string, translation: string): LifeText => ({ text, translation });

const quarters = [
  { id: "piazza", name: "Piazza delle Tessere", region: "Centro", bounds: rect(1400, 280, 1700, 1360) },
  { id: "via_del_gusto", name: "Via del Gusto", region: "Sud-Ovest", bounds: rect(160, 1550, 2280, 1420) },
  { id: "borgo_nord", name: "Borgo Nord", region: "Nord-Ovest", bounds: rect(160, 180, 1240, 1370) },
  { id: "corso_stazione", name: "Corso della Stazione", region: "Est", bounds: rect(3100, 240, 1320, 1470) },
  { id: "lungofiume", name: "Lungofiume & Giardini", region: "Sud-Est", bounds: rect(2440, 1710, 1980, 1290) },
];

const venues: LifeVenue[] = [
  { id: "casa", name: "Casa tua", quarterId: "borgo_nord", entrance: point(635, 740) },
  { id: "farmacia", name: "Farmacia San Marco", quarterId: "borgo_nord", entrance: point(1110, 940),
    openingHours: [hours(time(8), time(13)), hours(time(15, 30), time(19, 30))] },
  { id: "mercato", name: "Mercato di Rita", quarterId: "piazza", entrance: point(1940, 805),
    openingHours: [hours(time(7), time(15))], shop: [{ itemId: "pomodori", costCents: 230 }, { itemId: "basilico", costCents: 100 }] },
  { id: "bar_aurora", name: "Bar Aurora", quarterId: "piazza", entrance: point(2690, 855),
    openingHours: [hours(time(7), time(23))], shop: [{ itemId: "espresso", costCents: 130 }],
    shift: { characterId: "matteo", payCents: 900 } },
  { id: "edicola", name: "Edicola & Posta", quarterId: "piazza", entrance: point(2845, 1425),
    openingHours: [hours(time(7, 30), time(20))] },
  { id: "pizzeria", name: "Pizzeria Da Gennaro", quarterId: "via_del_gusto", entrance: point(657, 2250),
    openingHours: [hours(time(11, 30), time(15)), hours(time(17), time(23))] },
  { id: "pasta_fresca", name: "Pasta Fresca da Bruna", quarterId: "via_del_gusto", entrance: point(1285, 2165),
    openingHours: [hours(time(8), time(17))] },
  { id: "alimentari", name: "Alimentari Piccolo", quarterId: "via_del_gusto", entrance: point(1920, 2575),
    openingHours: [hours(time(8), time(20, 30))],
    shop: [{ itemId: "pane", costCents: 200 }, { itemId: "latte", costCents: 170 }, { itemId: "limonata", costCents: 220 }] },
  { id: "stazione", name: "Stazione & Biglietteria", quarterId: "corso_stazione", entrance: point(3810, 930),
    openingHours: [hours(time(6), time(22))] },
  { id: "bottega", name: "Bottega di Bruno", quarterId: "corso_stazione", entrance: point(3420, 1470),
    openingHours: [hours(time(9), time(13)), hours(time(16), time(20, 30))] },
  { id: "lungofiume", name: "Lungofiume", quarterId: "lungofiume", entrance: point(3640, 2395) },
];

const atlases: LifeWorldAtlasConfig = {
  scenery: {
    base: {
      src: "/life/tessere/city-atlas.webp",
      sprites: {
        house: rect(24, 8, 435, 505), pharmacy: rect(499, 8, 502, 505),
        market: rect(1024, 70, 505, 420), fountain: rect(26, 542, 454, 464),
        tree: rect(504, 527, 500, 476), cafe_table: rect(1027, 525, 478, 468),
      },
    },
    venues: {
      src: "/life/tessere/city-atlas-venues.webp",
      grid: { columns: 3, rows: 2 },
      sprites: {
        pizzeria: { row: 0, column: 0 }, pasta_fresca: { row: 0, column: 1 }, alimentari: { row: 0, column: 2 },
        bar: { row: 1, column: 0 }, edicola: { row: 1, column: 1 }, cypress_bench: { row: 1, column: 2 },
      },
    },
  },
  paving: "/life/tessere/travertine.webp",
  cast: "/life/tessere/cast-directions.webp",
  players: { male: "/life/tessere/player-walk.webp", female: "/life/tessere/player-female.webp" },
};

function building(id: string, atlasId: string, sprite: string, bounds: LifeRect, venueId?: string): LifeBuilding {
  const depth = bounds.y + bounds.height;
  return {
    id, atlasId, sprite, bounds, depth, ...(venueId ? { venueId } : {}),
    footprint: { kind: "rect", ...rect(bounds.x + 18, depth - 120, bounds.width - 36, 120) },
  };
}

const buildings = [
  building("home", "base", "house", rect(425, 200, 420, 450), "casa"),
  building("pharmacy", "base", "pharmacy", rect(930, 395, 360, 450), "farmacia"),
  building("north_house", "base", "house", rect(75, 650, 320, 425)),
  building("north_square_house", "base", "house", rect(1390, 225, 360, 410)),
  building("market", "base", "market", rect(1710, 350, 460, 360), "mercato"),
  building("bar", "venues", "bar", rect(2450, 290, 480, 470), "bar_aurora"),
  building("newsstand", "venues", "edicola", rect(2680, 1025, 330, 310), "edicola"),
  building("square_house", "base", "house", rect(1430, 1040, 340, 400)),
  building("pizzeria", "venues", "pizzeria", rect(420, 1650, 475, 505), "pizzeria"),
  building("pasta", "venues", "pasta_fresca", rect(1060, 1605, 450, 465), "pasta_fresca"),
  building("grocer", "venues", "alimentari", rect(1690, 1970, 460, 505), "alimentari"),
  building("gusto_house", "base", "house", rect(250, 2440, 450, 470)),
  building("station", "base", "house", rect(3480, 305, 660, 525), "stazione"),
  building("workshop", "base", "house", rect(3195, 935, 450, 440), "bottega"),
  building("east_house", "base", "house", rect(4080, 1095, 420, 450)),
  building("river_house", "base", "house", rect(3930, 1760, 415, 400)),
];

function prop(id: string, atlasId: string, sprite: string, at: LifePoint, size: [number, number], base: [number, number]): LifeProp {
  const [width, height] = size;
  const [rx, ry] = base;
  return {
    id, atlasId, sprite, bounds: rect(at.x - width / 2, at.y + ry - height, width, height),
    depth: at.y + ry, footprint: { kind: "ellipse", ...at, rx, ry },
  };
}

function lemon(id: string, x: number, y: number) {
  return prop(id, "base", "tree", point(x, y), [240, 230], [36, 26]);
}

const props: LifeProp[] = [
  prop("fountain", "base", "fountain", point(2190, 1080), [350, 358], [165, 117]),
  prop("bar_tables", "base", "cafe_table", point(2435, 965), [248, 246], [108, 65]),
  prop("piazza_tables", "base", "cafe_table", point(2455, 1320), [248, 246], [108, 65]),
  lemon("piazza_lemon_west", 1820, 1100), lemon("piazza_lemon_south", 2080, 1470),
  lemon("piazza_lemon_east", 2950, 925), lemon("north_lemon", 525, 1240),
  lemon("gusto_lemon_west", 315, 2250), lemon("gusto_lemon_east", 2180, 2670),
  lemon("station_lemon", 4010, 1030), lemon("garden_lemon", 2950, 2065),
  prop("riverside_bench_west", "venues", "cypress_bench", point(3170, 2460), [390, 410], [135, 60]),
  prop("riverside_bench_east", "venues", "cypress_bench", point(4060, 2495), [390, 410], [135, 60]),
  prop("garden_bench", "venues", "cypress_bench", point(3470, 2800), [390, 410], [135, 60]),
  { id: "piazza_laundry", kind: "laundry", from: point(1480, 420), to: point(1770, 400),
    bounds: rect(1468, 388, 314, 152), depth: 680 },
];

const schedule = (morning: string, afternoon: string, evening: string, night: string): LifeCharacter["schedule"] =>
  ({ morning, afternoon, evening, night });

function greetings(morning: LifeText, afternoon: LifeText, evening: LifeText, night: LifeText): LifeCharacter["greetingByTime"] {
  return { morning, afternoon, evening, night };
}

const characters: LifeCharacter[] = [
  {
    id: "rita", name: "Rita", role: "L’ortolana", originRegion: "Roma, Lazio (Centro)",
    personality: "Practical and generous, remembers what people cook and dislikes wasting produce.",
    speakingStyle: "Warm, brisk Roman Italian. Uses polite lei with newcomers and naturally says «ecco qua».",
    voiceId: "Sulafat", schedule: schedule("mercato", "mercato", "edicola", "bar_aurora"),
    wardrobeColor: "#819759", spriteKind: "woman",
    relationships: { gennaro: "Supplies his tomatoes", chiara: "Saves a bunch of basil for her" },
    greetingByTime: greetings(
      line("Buongiorno! Ha già deciso cosa cucinare?", "Good morning! Have you decided what to cook?"),
      line("Ecco qua, è arrivato il basilico fresco.", "Here we go, the fresh basil has arrived."),
      line("Oh, ci si rivede! Come va?", "Oh, we meet again! How's it going?"),
      line("Finalmente mi siedo. Mi fai compagnia?", "I'm finally sitting down. Will you keep me company?"),
    ),
    freeTalkStarters: [line("Che cosa cucina quando ha poco tempo?", "What do you cook when you don't have much time?"), line("Da quanto tempo lavora qui?", "How long have you worked here?")],
  },
  {
    id: "gennaro", name: "Gennaro", role: "Il pizzaiolo", originRegion: "Napoli, Campania (Sud)",
    personality: "Hospitable and expressive. Takes the dough seriously and enjoys explaining why it needs time.",
    speakingStyle: "Lively southern Italian, generous invitations and short questions when the oven is busy.",
    voiceId: "Charon", schedule: schedule("mercato", "pizzeria", "pizzeria", "pizzeria"),
    wardrobeColor: "#ae5344", spriteKind: "white",
    relationships: { rita: "Buys tomatoes from her", bruna: "Swaps advice about dough and flour" },
    greetingByTime: greetings(
      line("Sto scegliendo i pomodori per stasera. Che ne dici di questi?", "I'm choosing tomatoes for tonight. What do you think of these?"),
      line("Il forno è caldo. Hai fame?", "The oven's hot. Are you hungry?"),
      line("Buonasera! Hai già adocchiato una pizza?", "Good evening! Got your eye on a pizza yet?"),
      line("È l'ultima infornata. Ti fermi un minuto?", "It's the last batch. Can you stay a minute?"),
    ),
    freeTalkStarters: [line("Come capisci quando l'impasto è pronto?", "How do you know when the dough is ready?"), line("Qual è la prima pizza che hai imparato a fare?", "What's the first pizza you learned to make?")],
  },
  {
    id: "bruna", name: "Bruna", role: "La sfoglina", originRegion: "Bologna, Emilia-Romagna (Nord-Est)",
    personality: "Patient with curious cooks, exact about timing and portions, funny about kitchen mishaps.",
    speakingStyle: "Measured questions and precise quantities. Switches to informal Italian when the conversation warms up.",
    voiceId: "Aoede", schedule: schedule("pasta_fresca", "pasta_fresca", "alimentari", "lungofiume"),
    wardrobeColor: "#b97854", spriteKind: "woman",
    relationships: { gennaro: "Trades flour tips with him", lorenzo: "Keeps his family's weekend pasta order" },
    greetingByTime: greetings(
      line("Buongiorno, ho appena tirato la sfoglia.", "Good morning, I've just rolled out the pasta."),
      line("Quante persone mangiano con lei oggi?", "How many people are eating with you today?"),
      line("Passo a prendere due cose e poi vado a casa.", "I'm picking up a couple of things on my way home."),
      line("Dopo una giornata in piedi qui si sta bene.", "It's nice here after a whole day on your feet."),
    ),
    freeTalkStarters: [line("Che differenza c'è tra i due ripieni?", "What's the difference between the two fillings?"), line("Ti ricordi la prima volta che hai fatto la sfoglia?", "Do you remember the first time you rolled out pasta?")],
  },
  {
    id: "matteo", name: "Matteo", role: "Il barista", originRegion: "Milano, Lombardia (Nord-Ovest)",
    personality: "Fast, observant and dryly funny. Remembers regulars' orders and relaxes once the queue goes down.",
    speakingStyle: "Clipped questions during the rush, warmer and more conversational in the evening.",
    voiceId: "Zephyr", schedule: schedule("bar_aurora", "bar_aurora", "bar_aurora", "bar_aurora"),
    wardrobeColor: "#4c7b89", spriteKind: "white",
    relationships: { ada: "Pours her coffee before work", sofia: "Keeps her newspaper behind the counter" },
    greetingByTime: greetings(
      line("Ciao, dimmi pure. Al banco?", "Hi, go ahead. At the counter?"),
      line("Ora c'è un po' di calma. Tutto bene?", "It's a bit quieter now. Everything okay?"),
      line("Fuori si è liberato un tavolo, se ti va.", "A table has freed up outside, if you'd like."),
      line("Tra poco chiudo. Hai fatto una buona giornata?", "I'm closing soon. Did you have a good day?"),
    ),
    freeTalkStarters: [line("Qual è il momento più tranquillo al bar?", "What's the quietest time at the café?"), line("Cosa ti piace di questo quartiere?", "What do you like about this neighborhood?")],
  },
  {
    id: "sofia", name: "Sofia", role: "L’addetta alla biglietteria", originRegion: "Venezia, Veneto (Est)",
    personality: "Unflappable on a busy platform, quietly amused by strange requests and serious about accurate directions.",
    speakingStyle: "Clear standard Italian, concrete landmarks and deliberate repetition of times and platform numbers.",
    voiceId: "Leda", schedule: schedule("stazione", "stazione", "stazione", "lungofiume"),
    wardrobeColor: "#3f7a83", spriteKind: "woman",
    relationships: { matteo: "Leaves the paper at his bar", davide: "Receives parcels for the station office" },
    greetingByTime: greetings(
      line("Buongiorno. Ha già guardato il tabellone?", "Good morning. Have you checked the board yet?"),
      line("Salve, le serve una mano con il biglietto?", "Hello, do you need a hand with a ticket?"),
      line("Buonasera. Sono cambiati alcuni binari.", "Good evening. A few platforms have changed."),
      line("Che pace, senza gli annunci della stazione!", "It's so peaceful without the station announcements!"),
    ),
    freeTalkStarters: [line("Mettono sempre il binario all'ultimo momento?", "Do they always post the platform at the last minute?"), line("Dove vai quando hai un giorno libero?", "Where do you go when you have a day off?")],
  },
  {
    id: "lorenzo", name: "Lorenzo", role: "Il vicino dell’alimentari", originRegion: "Firenze, Toscana (Ovest)",
    personality: "Curious and teasing, helps customers carry groceries and knows the side streets.",
    speakingStyle: "Conversational Tuscan Italian with understated humor and occasional «via, dimmi».",
    voiceId: "Puck", schedule: schedule("alimentari", "alimentari", "alimentari", "pizzeria"),
    wardrobeColor: "#bc914c", spriteKind: "yellow",
    relationships: { bruna: "Orders pasta for his family", chiara: "Exchanges news about the neighbors" },
    greetingByTime: greetings(
      line("Buongiorno, il pane è ancora caldo!", "Good morning, the bread is still warm!"),
      line("Via, dimmi: cosa ti manca per cena?", "Go on then, what do you need for dinner?"),
      line("Siamo rimasti in due a fare la spesa, a quanto pare.", "Looks like we're the last two people doing the shopping."),
      line("Ciao! Gennaro ti ha già raccontato la storia del forno?", "Hi! Has Gennaro told you the story of the oven yet?"),
    ),
    freeTalkStarters: [line("Mi consigli un pane del posto?", "Can you recommend a local bread?"), line("Qual è la strada più bella per tornare in piazza?", "What's the nicest street back to the square?")],
  },
  {
    id: "ada", name: "Ada", role: "La farmacista", originRegion: "Torino, Piemonte (Nord-Ovest)",
    personality: "Attentive and discreet. Makes room for details and refers symptoms to a doctor when appropriate.",
    speakingStyle: "Calm, exact Italian and polite lei. Lets people finish before asking a question.",
    voiceId: "Kore", schedule: schedule("farmacia", "farmacia", "farmacia", "bar_aurora"),
    wardrobeColor: "#95a99a", spriteKind: "woman",
    relationships: { matteo: "Drinks her morning coffee at his counter", rita: "Shares seasonal recipes with her" },
    greetingByTime: greetings(
      line("Buongiorno, mi dica pure.", "Good morning, please go ahead."),
      line("Salve, ci possiamo spostare qui se preferisce.", "Hello, we can move over here if you prefer."),
      line("Buonasera. Ha bisogno di chiarire qualcosa?", "Good evening. Is there anything you need to clarify?"),
      line("Ho appena finito il turno. Com'è andata la sua giornata?", "I've just finished my shift. How was your day?"),
    ),
    freeTalkStarters: [line("Da quanto tempo lavora in questo quartiere?", "How long have you worked in this neighborhood?"), line("C'è un posto tranquillo dove passeggiare?", "Is there somewhere quiet to go for a walk?")],
  },
  {
    id: "bruno", name: "Bruno", role: "Il riparatore", originRegion: "Bari, Puglia (Sud-Est)",
    personality: "Resourceful and patient. Likes tracing a fault and making an old object useful again.",
    speakingStyle: "Low, warm voice, practical questions and informal Italian.",
    voiceId: "Fenrir", schedule: schedule("bottega", "bottega", "bottega", "lungofiume"),
    wardrobeColor: "#765b48", spriteKind: "yellow",
    relationships: { rita: "Repairs her scales", davide: "Keeps a spare bicycle pump for him" },
    greetingByTime: greetings(
      line("Buongiorno! Che mi porti di bello?", "Good morning! What have you brought me?"),
      line("Aspetta che mi pulisco le mani. Dimmi.", "Let me wipe my hands. Go ahead."),
      line("Ho rimesso in moto la vecchia radio. Senti?", "I've got the old radio working again. Can you hear it?"),
      line("Qui si sentono anche i grilli. Una meraviglia.", "You can even hear crickets here. Wonderful."),
    ),
    freeTalkStarters: [line("Qual è la riparazione più difficile che hai fatto?", "What's the hardest repair you've done?"), line("Come hai imparato a riparare le radio?", "How did you learn to repair radios?")],
  },
  {
    id: "chiara", name: "Chiara", role: "La vicina", originRegion: "Roma, Lazio (Centro)",
    personality: "Curious, social and practical. Finds a quiet corner when the piazza gets crowded.",
    speakingStyle: "Friendly tu, a light Roman rhythm and spontaneous asides.",
    voiceId: "Leda", schedule: schedule("mercato", "bar_aurora", "lungofiume", "lungofiume"),
    wardrobeColor: "#81629c", spriteKind: "woman",
    relationships: { rita: "Buys basil from her", lorenzo: "Knows him from the neighborhood", davide: "Helps him find hard-to-spot doors" },
    greetingByTime: greetings(
      line("Ciao! Anche tu qui per il basilico?", "Hi! Are you here for basil too?"),
      line("Ciao! Ti va di fare due passi più tardi?", "Hi! Do you feel like going for a walk later?"),
      line("Eccoti! L'aria qui è tutta un'altra cosa.", "There you are! The air is so different here."),
      line("Senti com'è tranquillo adesso. Restiamo ancora un po'?", "Listen to how quiet it is now. Shall we stay a little longer?"),
    ),
    freeTalkStarters: [line("Dove porti qualcuno che viene qui per la prima volta?", "Where do you take someone visiting for the first time?"), line("Ti va di raccontarmi com'era qui qualche anno fa?", "Would you tell me what it was like here a few years ago?")],
  },
  {
    id: "davide", name: "Davide", role: "Il corriere", originRegion: "Bari, Puglia (Sud-Est)",
    personality: "Rushed and reliable. Relieved by clear delivery instructions and never leaves a parcel in the rain.",
    speakingStyle: "Short, practical sentences. Repeats a key detail over noise and uses lei on delivery calls.",
    voiceId: "Schedar", schedule: schedule("edicola", "edicola", "stazione", "bar_aurora"),
    wardrobeColor: "#d29d48", spriteKind: "yellow",
    relationships: { chiara: "Helps him reach the right entrance", bruno: "Repairs his bicycle when it acts up" },
    greetingByTime: greetings(
      line("Buongiorno! Ha un pacco da ritirare?", "Good morning! Are you picking up a parcel?"),
      line("Un attimo che controllo il nome.", "Just a moment while I check the name."),
      line("Ultime consegne, poi ho finito. Come va?", "Last deliveries, then I'm done. How's it going?"),
      line("Finalmente senza borsa. Ti fermi anche tu?", "Finally free of my bag. Are you staying too?"),
    ),
    freeTalkStarters: [line("Qual è il portone più difficile da trovare qui?", "Which front door is the hardest to find around here?"), line("Fai tutto il giro in bicicletta?", "Do you ride a bike for the whole route?")],
  },
];

const items = [
  { id: "pomodori", label: "Pomodori", grocery: true },
  { id: "zucchine", label: "Zucchine", grocery: true },
  { id: "basilico", label: "Basilico", grocery: true },
  { id: "prezzemolo", label: "Prezzemolo", grocery: true },
  { id: "pane", label: "Pane", grocery: true },
  { id: "latte", label: "Latte", grocery: true },
  { id: "limonata", label: "Limonata", grocery: true },
  { id: "pasta", label: "Pasta fresca", grocery: true },
  { id: "pizza", label: "Pizza da asporto" },
  { id: "espresso", label: "Espresso" },
  { id: "aperitivo", label: "Aperitivo" },
  { id: "biglietto", label: "Biglietto del treno" },
  { id: "pacco", label: "Pacco ritirato" },
  { id: "ricevuta", label: "Ricevuta di riparazione" },
];

function stage(
  id: string, goal: string, opening: LifeText, facts: string[], reply: string, chunks: string[],
): LifeMissionStage {
  return { id, goal, opening, facts, requiredFacts: facts, outcomes: ["agreed"], help: { nudge: goal, chunks, reply } };
}

const price = (text: string, costCents: number) => ({ text, costCents });
const reward = (itemId: string) => ({ itemId, count: 1 });

const missions: LifeMissionDefinition[] = [
  {
    id: "market-shopping", kind: "story", title: "La spesa da Rita", placeId: "mercato", characterId: "rita",
    goal: "Ask Rita for {quantity} of {produce} and a bunch of {herb}, then confirm the total.",
    parameters: {
      quantity: ["mezzo chilo", "un chilo"], produce: ["pomodori", "zucchine"],
      herb: ["basilico", "prezzemolo"], price: [price("3,60", 360), price("4,20", 420), price("4,80", 480)],
    },
    stages: [
      stage("request", "Ask for {quantity} of {produce} and a bunch of {herb}.",
        line("Buongiorno, {name}! Che cosa le do?", "Good morning, {name}! What can I get you?"),
        ["produce_requested", "quantity_given", "herb_requested"],
        "Vorrei {quantity} di {produce} e un mazzetto di {herb}, per favore.", ["Vorrei {quantity} di…", "e un mazzetto di…"]),
      stage("confirm", "Check and accept the total of €{price}.",
        line("Per tutto sono {price} euro. Va bene?", "It's {price} euros for everything. Is that all right?"),
        ["price_agreed"], "Sì, {price} euro va bene. Grazie!", ["Quanto viene in tutto?", "Va bene, grazie."]),
    ],
    rewards: { items: [reward("{produce}"), reward("{herb}")] },
    result: line("Ecco la sua spesa. Alla prossima, {name}!", "Here's your shopping. See you next time, {name}!"),
  },
  {
    id: "pizza-takeaway", kind: "side", title: "Una pizza da portare via", placeId: "pizzeria", characterId: "gennaro",
    goal: "Order a {pizza} to take away and check when it will be ready.",
    parameters: { pizza: ["marinara", "margherita"], wait: ["dieci", "quindici"], price: [price("7,50", 750), price("8,00", 800)] },
    stages: [
      stage("order", "Specify which pizza you want, ask for takeaway and confirm the wait and price.",
        line("Tra {wait} minuti posso sfornarla. Sono {price} euro. Quale pizza vuoi?", "I can have it out of the oven in {wait} minutes. It's {price} euros. Which pizza would you like?"),
        ["pizza_ordered", "takeaway_requested", "wait_confirmed", "price_agreed"],
        "Una {pizza} da portare via. Va bene, {wait} minuti e {price} euro, grazie.", ["Da portare via", "È pronta tra {wait} minuti?"]),
    ],
    rewards: { items: [reward("pizza")] },
    result: line("Perfetto, te la metto nel cartone.", "Perfect, I'll box it up for you."),
  },
  {
    id: "pizzeria_menu_water", kind: "side", title: "Il menù e l’acqua", placeId: "pizzeria", characterId: "gennaro",
    timeSlots: ["afternoon", "evening"],
    outcomeKey: "it:restaurant_menu", criterionKey: "menu_and_water_choice", variantKey: "borgo_da_gennaro",
    goal: "Ask Gennaro for the menu, choose still or sparkling water, and order a pizza.",
    parameters: {},
    stages: [
      stage("menu", "Ask for the menu.",
        line("Prego, accomodati. Ti porto qualcosa?", "Come in, take a seat. Can I bring you something?"),
        ["menu_requested"], "Posso avere il menù, per favore?", ["Il menù, per favore", "Posso avere…?"]),
      stage("order", "Choose still or sparkling water and order a pizza.",
        line("Ecco il menù. Intanto, acqua liscia o gassata? Oggi abbiamo la margherita e la marinara.", "Here's the menu. In the meantime, still or sparkling water? Today we have margherita and marinara."),
        ["water_chosen", "pizza_ordered"],
        "Liscia, per favore. E prendo una margherita.", ["Liscia, per favore", "Gassata, grazie", "Prendo una…"]),
    ],
    result: line("Perfetto, ti porto subito l’acqua e metto la pizza in forno.", "Perfect, I'll bring the water right away and put the pizza in the oven."),
  },
  {
    id: "fresh-pasta", kind: "side", title: "La pasta per cena", placeId: "pasta_fresca", characterId: "bruna",
    goal: "Ask Bruna for {pasta} for {people} people and find out how long it cooks.",
    parameters: { pasta: ["tortellini", "tagliatelle"], people: ["due", "tre"], price: [price("6,50", 650), price("8,90", 890)] },
    stages: [
      stage("portion", "Give the pasta and number of people, ask for the cooking time and accept the total.",
        line("Mi dica che pasta vuole e per quante persone. Sono {price} euro.", "Tell me what pasta you want and for how many people. It's {price} euros."),
        ["pasta_requested", "servings_given", "cooking_time_asked", "price_agreed"],
        "Vorrei {pasta} per {people} persone. Quanto tempo devono cuocere? Va bene, {price} euro.", ["Per {people} persone", "Quanto tempo devono cuocere?"]),
    ],
    rewards: { items: [reward("pasta")] },
    result: line("Le scrivo il tempo di cottura sul sacchetto.", "I'll write the cooking time on the bag."),
  },
  {
    id: "grocer-help", kind: "side", title: "Una mano all’alimentari", placeId: "alimentari", characterId: "lorenzo",
    goal: "Offer Lorenzo a hand with a crate of {crate} and confirm where he wants it.",
    parameters: { crate: ["mele", "arance"], shelf: ["accanto al banco", "sotto la bilancia"] },
    stages: [
      stage("help", "Offer to carry the crate of {crate} and repeat the destination.",
        line("Che fatica! Questa cassetta di {crate} va {shelf}.", "What a job! This crate of {crate} goes {shelf}."),
        ["help_offered", "crate_identified", "shelf_confirmed"],
        "Ti do una mano con la cassetta di {crate}. La metto {shelf}, giusto?", ["Ti do una mano", "La metto qui?"]),
    ],
    rewards: { cents: 450 },
    result: line("Grazie, mi hai risparmiato un bel lavoro. Tieni.", "Thanks, you saved me quite a job. Here you go."),
  },
  {
    id: "bar-espresso", kind: "side", title: "Un espresso al banco", placeId: "bar_aurora", characterId: "matteo",
    timeSlots: ["morning", "afternoon"],
    outcomeKey: "it:bar_order", criterionKey: "order_and_followup", variantKey: "borgo_bar_aurora",
    goal: "Order {coffee} at the counter and confirm the total.",
    parameters: { coffee: ["un espresso", "un caffè macchiato"], price: [price("1,30", 130), price("1,50", 150)] },
    stages: [
      stage("coffee", "Name the drink, say where you'll have it, and accept the price.",
        line("Al banco o al tavolo? Oggi al banco sono {price} euro.", "At the counter or at a table? At the counter it's {price} euros today."),
        ["coffee_ordered", "counter_requested", "price_agreed"],
        "{coffee} al banco, per favore. Sì, {price} euro va bene.", ["Al banco, per favore", "Quanto viene?"]),
    ],
    rewards: { items: [reward("espresso")] },
    result: line("Eccolo, appena fatto.", "Here it is, just made."),
  },
  {
    id: "morning_states_chat", kind: "side", title: "Come va stamattina?", placeId: "bar_aurora", characterId: "matteo",
    timeSlots: ["morning"],
    outcomeKey: "it:morning_states", criterionKey: "state_check_in", variantKey: "borgo_morning_piazza",
    goal: "Tell Matteo how you're doing this morning.",
    parameters: {},
    stages: [
      stage("check_in", "Answer Matteo naturally with how you feel this morning.",
        line("Ciao, {name}! Come va stamattina?", "Hi, {name}! How are you doing this morning?"),
        ["state_shared"], "Non c’è male, ma ho ancora sonno.", ["Ho sonno", "Ho fame", "Non c’è male", "Sono un po’ stanco/a"]),
    ],
    result: line("Mi ha fatto piacere vederti. Buona giornata!", "It was nice to see you. Have a good day!"),
  },
  {
    id: "bar-aperitivo", kind: "side", title: "Aperitivo in piazza", placeId: "bar_aurora", characterId: "matteo",
    timeSlots: ["evening", "night"],
    goal: "Ask for {drink}, find out what comes with it, and check the price.",
    parameters: { drink: ["un aperitivo analcolico", "una limonata"], snack: ["olive", "patatine"], price: [price("5,00", 500), price("6,00", 600)] },
    stages: [
      stage("aperitivo", "Order {drink}, clarify whether {snack} are included, and accept €{price}.",
        line("È l'ora dell'aperitivo. Con {snack} viene {price} euro. Cosa prendi?", "It's aperitivo time. With {snack}, that comes to {price} euros. What will you have?"),
        ["drink_ordered", "snack_checked", "price_agreed"],
        "Prendo {drink}. Ci sono anche le {snack}? Sì, {price} euro va bene.", ["Prendo…", "È compreso nel prezzo?"]),
    ],
    rewards: { items: [reward("aperitivo")] },
    result: line("Te lo porto fuori con uno stuzzichino.", "I'll bring it outside with a snack."),
  },
  {
    id: "pharmacy-questions", kind: "side", title: "Due parole in farmacia", placeId: "farmacia", characterId: "ada",
    goal: "Describe {symptom} and how long you've had it, then ask whom to contact.",
    parameters: { symptom: ["mal di gola", "un po’ di tosse"], duration: ["ieri", "due giorni"] },
    stages: [
      stage("symptoms", "Describe the symptom and duration, then ask whether to contact a doctor.",
        line("Buongiorno, mi dica che cosa sente e da quanto.", "Good morning, tell me how you feel and for how long."),
        ["symptom_described", "duration_given", "referral_requested"],
        "Ho {symptom} da {duration}. Secondo lei dovrei sentire un medico?", ["Ho… da…", "Dovrei sentire un medico?"]),
    ],
    result: line("Ora ho capito. Per un parere medico, senta il suo medico.", "I understand now. For a medical opinion, contact your doctor."),
  },
  {
    id: "station-ticket", kind: "side", title: "Un biglietto per {destination}", placeId: "stazione", characterId: "sofia",
    goal: "Buy a ticket to {destination} and confirm the changed platform.",
    parameters: { destination: ["Tivoli", "Frascati", "Velletri"], platform: ["due", "quattro", "sei"], price: [price("2,40", 240), price("3,00", 300)] },
    stages: [
      stage("ticket", "Request a ticket to {destination}, repeat platform {platform} and accept €{price}.",
        line("Hanno cambiato binario: adesso si parte dal {platform}. Il biglietto costa {price} euro. Dove va?", "They've changed the platform. It now leaves from platform {platform}. The ticket costs {price} euros. Where are you headed?"),
        ["destination_requested", "platform_confirmed", "price_agreed"],
        "Un biglietto per {destination}, per favore. Si parte dal binario {platform}, giusto? Va bene, {price} euro.", ["Un biglietto per…", "Da quale binario parte?"]),
    ],
    rewards: { items: [reward("biglietto")] },
    result: line("Ecco il biglietto. Controlli anche il tabellone prima di salire.", "Here's the ticket. Check the board too before boarding."),
  },
  {
    id: "newsstand-parcel", kind: "side", title: "Un pacco all’edicola", placeId: "edicola", characterId: "davide",
    goal: "Give Davide your name and identify the right parcel with collection code {code}.",
    parameters: { code: ["quattro sette due", "nove uno cinque", "tre sei otto"] },
    stages: [
      stage("collect", "State your name and request the parcel with code {code}.",
        line("Ho due pacchi simili. Mi dice il suo nome e il codice di ritiro?", "I've got two similar parcels. Can you give me your name and collection code?"),
        ["name_given", "collection_code_given", "parcel_requested"],
        "Sono {name}. Vorrei ritirare il pacco con il codice {code}.", ["Vorrei ritirare un pacco", "Il codice è…"]),
    ],
    rewards: { items: [reward("pacco")] },
    result: line("È questo. Grazie per aver controllato il codice!", "This is it. Thanks for checking the code!"),
  },
  {
    id: "workshop-repair", kind: "side", title: "Si può riparare?", placeId: "bottega", characterId: "bruno",
    goal: "Describe the fault with your {object}, ask about a repair and agree to pick it up {pickup}.",
    parameters: {
      object: ["orologio", "ventilatore"], fault: ["non parte", "si ferma dopo poco"],
      pickup: ["domani mattina", "venerdì pomeriggio"], price: [price("8,00", 800), price("12,00", 1200)],
    },
    stages: [
      stage("diagnose", "Name your {object}, explain that it {fault}, and request a repair.",
        line("Vediamo un po'. Che problema fa?", "Let's have a look. What's wrong with it?"),
        ["object_described", "fault_explained", "repair_requested"],
        "Il mio {object} {fault}. Si può riparare?", ["Il mio… non funziona", "Si può riparare?"]),
      stage("collect", "Accept the quote of €{price} and confirm when you'll pick it up.",
        line("Posso sistemarlo per {price} euro. Passi {pickup}?", "I can fix it for {price} euros. Can you come by {pickup}?"),
        ["quote_accepted", "pickup_confirmed"],
        "Va bene, {price} euro. Passo {pickup}, grazie.", ["Va bene il prezzo", "Passo {pickup}."]),
    ],
    rewards: { items: [reward("ricevuta")] },
    result: line("Affare fatto. Tieni la ricevuta per il ritiro.", "Deal. Keep the receipt for pickup."),
  },
  {
    id: "riverside-meetup", kind: "side", title: "Due passi con Chiara", placeId: "lungofiume", characterId: "chiara",
    goal: "Make a plan with Chiara to meet {landmark} at {meetingTime}.",
    parameters: { landmark: ["alla fontana", "alla panchina sotto i cipressi"], meetingTime: ["alle sei", "alle sette"] },
    stages: [
      stage("plans", "Invite Chiara, propose {landmark}, and agree on {meetingTime}.",
        line("Ciao, {name}! Ti va di fare due passi insieme? Dove ci vediamo?", "Hi, {name}! Would you like to go for a walk together? Where should we meet?"),
        ["invitation_made", "meeting_place_agreed", "meeting_time_agreed"],
        "Facciamo due passi domani? Ci vediamo {landmark}, {meetingTime}?", ["Ti va di fare due passi?", "Ci vediamo…"]),
    ],
    result: line("Aggiudicato! Mi segno il posto e l'ora.", "It's a plan! I'll make a note of the place and time."),
  },
  {
    id: "courier-call", kind: "event", title: "Davide ti cerca", placeId: "casa", characterId: "davide",
    goal: "Give your name over the phone and agree where Davide can leave your parcel.",
    parameters: { delivery: ["all’edicola", "al bar"] },
    stages: [
      stage("delivery", "Identify yourself and confirm that he should leave the parcel {delivery}.",
        line("Pronto? Sono Davide, il corriere. Se non è a casa, posso lasciare il pacco {delivery}. Va bene?", "Hello? It's Davide, the courier. If you're away from home, I can leave the parcel {delivery}. Is that okay?"),
        ["name_given", "delivery_place_confirmed"],
        "Pronto, sono {name}. Sì, lasci pure il pacco {delivery}, grazie.", ["Sono…", "Lasci pure il pacco…"]),
    ],
    result: line("Perfetto. Le mando un messaggio appena lo lascio.", "Perfect. I'll text you as soon as I drop it off."),
  },
];

export const italianWorld: LifeWorldPack = {
  id: "borgo-delle-tessere",
  language: "it",
  locale: "it-IT",
  name: "Borgo delle Tessere",
  currency: "EUR",
  width: 4600,
  height: 3200,
  homeId: "casa",
  spawn: point(635, 740),
  quarters, venues, characters, buildings, props, atlases, items, missions,
  walkingEvents: [
    { id: "davide-delivery", kind: "call", missionId: "courier-call", slots: ["morning", "afternoon"],
      text: "Davide ti sta chiamando.", translation: "Davide is calling you." },
    { id: "chiara-meetup", kind: "call", missionId: "riverside-meetup", slots: ["afternoon", "evening"],
      text: "Chiara ti sta chiamando.", translation: "Chiara is calling you." },
  ],
  rules: { initialWalletCents: 4000, callIntervalMs: 150_000, callChance: 0.24, ringMs: 12_000 },
  notices: {
    insufficientFunds: "Non hai abbastanza soldi.",
    groceriesUnpacked: "Hai messo via la spesa.",
    shiftComplete: "Hai finito il turno al Bar Aurora.",
  },
};
