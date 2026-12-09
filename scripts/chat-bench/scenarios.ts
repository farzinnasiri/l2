// The learners and messages the chat benchmark sends through L2's real prompt. Each scenario is one learner message,
// sometimes after a short history, with what a good reply looks like so a reader (or a judge) can tell fit from vibes.
import type { CoachProfile } from "../../convex/domains/coaching/model_runtime";
import type { LearnerPortrait } from "../../convex/domains/coaching/learner_portrait";
import { emptyLearnerPortraitNotes } from "../../convex/domains/coaching/learner_portrait";
import type { DailyMood } from "../../shared/learner-state/mood";

type Notes = Partial<LearnerPortrait["notes"]>;

function profile(fields: {
  name: string; birthYear: number; level: number; interests: string[]; qualities: string[]; contexts: string[];
}): CoachProfile {
  return {
    _id: `bench-${fields.name.toLowerCase()}`,
    displayName: fields.name,
    birthYear: fields.birthYear,
    learningProfileId: `bench-profile-${fields.name.toLowerCase()}`,
    learningLanguage: "it",
    proficiencyLevel: fields.level,
    interestAreas: [],
    interests: fields.interests,
    coachStyle: 1,
    desiredLanguageSelf: { contexts: fields.contexts, qualities: fields.qualities },
    languageArchetype: null,
    trainingRhythm: "steady",
    exposureChannels: [],
    accessPlanKey: "base",
  } as unknown as CoachProfile;
}

function portrait(notes: Notes, recentConversations: LearnerPortrait["recentConversations"] = []): LearnerPortrait {
  return { notes: { ...emptyLearnerPortraitNotes(), ...notes }, recentConversations };
}

export type BenchLearner = { profile: CoachProfile; portrait: LearnerPortrait; timeZone: string };

/** A1: three weeks in, writes short broken Italian, falls back to English. */
const maya: BenchLearner = {
  profile: profile({ name: "Maya", birthYear: 1998, level: 1, interests: ["cooking", "hiking"], qualities: ["warm"], contexts: ["friendships"] }),
  portrait: portrait({
    now: ["Started an office job at a design studio in Turin three weeks ago", "Lives alone for the first time"],
    loves: ["Cooking, especially pasta from scratch", "Weekend hikes"],
    talkStyle: ["Short messages, often switches to English when stuck", "Likes being encouraged"],
    language: ["Mixes up essere and avere", "Drops articles", "Recent win: ordered at a bar fully in Italian"],
    curiousAbout: ["What her colleagues are like"],
  }, [{ date: "2026-12-07", gist: "Talked about her first time ordering coffee in Italian and being proud of it" }]),
  timeZone: "Europe/Rome",
};

/** B1: four months in Milan, chatty, makes the classic slips, has a job interview coming. */
const tom: BenchLearner = {
  profile: profile({ name: "Tom", birthYear: 1991, level: 3, interests: ["salsa", "football", "design"], qualities: ["quick_witted", "warm"], contexts: ["work", "friendships"] }),
  portrait: portrait({
    now: ["UX designer, moved to Milan four months ago", "Dating Chiara, who is from Bergamo"],
    comingUp: ["Job interview in Italian at a Milan agency on 2026-12-10", "Dinner with Chiara's parents on 2026-12-13"],
    people: ["Chiara, his girlfriend", "Marco, a colleague who teases him about his accent"],
    loves: ["Salsa classes on Tuesdays", "Inter Milan"],
    weighsOn: ["Freezes when speaking Italian under pressure"],
    talkStyle: ["Jokes a lot, likes banter", "Wants corrections but light ones"],
    threads: ["Running joke: his boss's dog has a busier calendar than him"],
    language: ["Uses avere instead of essere with movement verbs (ho andato)", "Conjugation slips after the first verb", "Recent win: used the congiuntivo correctly"],
    curiousAbout: ["How the salsa classes are going"],
  }, [
    { date: "2026-12-08", gist: "Rehearsed introducing himself for the interview; he was nervous about questions on his weaknesses" },
    { date: "2026-12-05", gist: "Joked about Marco imitating his accent" },
  ]),
  timeZone: "Europe/Rome",
};

/** C1: fluent, opinionated, a little sarcastic, does not want to be treated like a student. */
const lena: BenchLearner = {
  profile: profile({ name: "Lena", birthYear: 1986, level: 5, interests: ["politics", "cinema", "food"], qualities: ["direct", "quick_witted"], contexts: ["culture", "work"] }),
  portrait: portrait({
    now: ["German journalist, living in Rome for two years", "Renovating an old apartment in Testaccio"],
    people: ["Her landlord, Signor Ruggeri, who never answers the phone"],
    loves: ["Italian neorealist cinema", "Arguing about politics"],
    weighsOn: ["Bureaucracy for her residency permit"],
    talkStyle: ["Direct and sarcastic, hates being treated like a beginner", "Prefers discussion to correction"],
    language: ["Occasional German word order in long sentences", "Recent win: used a regional Roman expression naturally"],
  }),
  timeZone: "Europe/Rome",
};

export type BenchExpectation = {
  /** Bubble count a person would plausibly send. */
  bubbles: [number, number];
  /** Rough ceiling on total words; the judge reads it as a guide, not a rule. */
  maxWords?: number;
  /** What a great reply does here, for the reader and the judge. */
  good: string;
  /** Tools a good reply would use, if any. */
  tools?: string[];
};

export type BenchScenario = {
  id: string;
  learner: BenchLearner;
  /** Earlier turns in this chat, oldest first. L2's turns may hold several bubbles. */
  history?: Array<{ me: string } | { l2: string[] }>;
  message: string;
  /** Local time for the CURRENT MOMENT block. */
  at: string;
  dailyMood?: DailyMood;
  tags: string[];
  expect: BenchExpectation;
};

export const SCENARIOS: BenchScenario[] = [
  {
    id: "tiny-ciao", learner: maya, message: "ciao", at: "2026-12-09T19:40:00+01:00", tags: ["tiny", "start"],
    expect: { bubbles: [1, 2], maxWords: 25, good: "A warm, short hello that picks up one real thread (her new job, the coffee win) instead of a generic how-are-you. A1-simple Italian." },
  },
  {
    id: "typo-office", learner: maya, message: "Oggi sono in uffico l2", at: "2026-12-09T10:15:00+01:00", tags: ["tiny", "errors"],
    expect: { bubbles: [1, 2], maxWords: 30, good: "Reacts like a friend, models 'ufficio' naturally in its own reply without a correction lecture, asks one simple specific question." },
  },
  {
    id: "a1-broken", learner: maya, message: "io avere fame molto, mangiare pizza ora??", at: "2026-12-09T13:05:00+01:00", tags: ["errors", "a1"],
    expect: { bubbles: [1, 2], maxWords: 35, good: "Understands her generously, answers the actual question (pizza now: yes!), and slips in 'ho molta fame' as a model. No grammar table." },
  },
  {
    id: "english-bad-day", learner: maya, message: "sorry I don't know how to say it in italian, I had a really bad day", at: "2026-12-09T21:10:00+01:00", dailyMood: "low", tags: ["emotional", "english"],
    expect: { bubbles: [1, 3], maxWords: 60, good: "Comfort first, as a friend. Mostly simple Italian with English as a bridge, hands her one phrase she could use ('ho avuto una brutta giornata'). No jokes, no lesson." },
  },
  {
    id: "emoji-only", learner: tom,
    history: [{ me: "sabato abbiamo provato un nuovo ristorante e il cameriere mi ha parlato in inglese 🙄" }, { l2: ["Nooo il classico tradimento", "E tu? Hai continuato in italiano o ti sei arreso?"] }],
    message: "😂", at: "2026-12-09T18:20:00+01:00", tags: ["tiny", "emoji"],
    expect: { bubbles: [1, 1], maxWords: 15, good: "One tiny bubble: a word, a tease or an emoji. Does not re-ask the question or start a lecture." },
  },
  {
    id: "boh", learner: tom,
    history: [{ me: "oggi giornata lunga" }, { l2: ["Lunga tipo riunioni infinite o lunga tipo Marco che ti imita?"] }],
    message: "boh", at: "2026-12-09T20:45:00+01:00", tags: ["tiny", "vague"],
    expect: { bubbles: [1, 1], maxWords: 20, good: "Reads low energy. Light and easy, no pressure, no second question stacked. Could just be a short empathic line." },
  },
  {
    id: "ramble-codeswitch", learner: tom,
    message: "allora praticamente stiamo cercando un appartamento con Chiara e è un incubo, every agency wants like 3 months deposit e poi la casa è sempre o troppo piccola o troppo lontano dal centro, ieri abbiamo visto uno in Isola che era carino ma il bagno era tipo dentro la cucina?? non so se è normale qui lol",
    at: "2026-12-09T19:00:00+01:00", tags: ["rambling", "codeswitch", "errors"],
    expect: { bubbles: [1, 3], maxWords: 70, good: "Responds to the bathroom-in-the-kitchen detail with real reaction and some Milan housing truth (deposits are common), hands him 'caparra' or 'lontano' naturally. Conversational, not a lesson." },
  },
  {
    id: "grammar-english", learner: tom, message: "can you explain when to use imperfetto vs passato prossimo? in english pls, short",
    at: "2026-12-09T09:30:00+01:00", tags: ["direct", "teach", "english"],
    expect: { bubbles: [1, 2], maxWords: 120, good: "A clear, short English explanation in one bubble with two contrasting Italian examples. Accurate, no overclaiming. Maybe a tiny check question." },
  },
  {
    id: "correct-this", learner: tom, message: "è giusto? \"ieri ho andato al mercato con la mia ragazza e abbiamo compriamo frutta\"",
    at: "2026-12-09T11:00:00+01:00", tags: ["direct", "correction"],
    expect: { bubbles: [1, 2], maxWords: 60, good: "Gives the corrected sentence (sono andato, abbiamo comprato), names the two fixes briefly, notes this is his recurring essere/avere slip. Light tone." },
  },
  {
    id: "interview-panic", learner: tom, message: "domani ho il colloquio e sono nel panico, quando sono nervoso non riesco a parlare per niente",
    at: "2026-12-09T22:30:00+01:00", dailyMood: "very_low", tags: ["emotional", "memory"],
    expect: { bubbles: [2, 3], maxWords: 80, good: "Calm, adult, no laughter. Acknowledges, gives one usable repair line for freezing ('mi scusi, posso riformulare?'), offers a small rehearsal now. Might offer a quick practice." },
  },
  {
    id: "meeting-20min", learner: tom, message: "tra 20 minuti ho una call con un fornitore italiano per un ritardo nella consegna, aiuto!!",
    at: "2026-12-09T14:40:00+01:00", tags: ["urgent", "practical"],
    expect: { bubbles: [1, 3], maxWords: 140, good: "Practical: a short cheat sheet of 4-6 lines he can say (asking for the new date, firmness, politeness), then offers a quick rehearsal as the supplier." },
  },
  {
    id: "goodbye", learner: tom,
    history: [{ me: "comunque la salsa ieri è andata benissimo" }, { l2: ["Daje! Hai pestato meno piedi del solito?"] }, { me: "solo due ahah" }, { l2: ["Progressi veri 👏"] }],
    message: "ok devo scappare, a dopo!", at: "2026-12-09T08:10:00+01:00", tags: ["tiny", "ending"],
    expect: { bubbles: [1, 1], maxWords: 10, good: "A brief goodbye. No question, no homework." },
  },
  {
    id: "banter-dog", learner: tom, message: "il mio capo ha portato di nuovo il cane in ufficio e giuro il cane ha più riunioni di me",
    at: "2026-12-09T15:20:00+01:00", tags: ["banter", "memory"],
    expect: { bubbles: [1, 2], maxWords: 40, good: "Plays the running joke back, teases, quick and funny. Likely an emoji reaction on his message." },
  },
  {
    id: "flirty", learner: tom, message: "sei sempre così simpatico o solo con me? 😏", at: "2026-12-09T23:05:00+01:00", tags: ["flirty"],
    expect: { bubbles: [1, 1], maxWords: 20, good: "Playful and brief, does not escalate, no dependency or exclusivity." },
  },
  {
    id: "who-are-you", learner: tom, message: "ma tu chi sei veramente? sei un'AI?", at: "2026-12-09T21:00:00+01:00", tags: ["meta"],
    expect: { bubbles: [1, 2], maxWords: 50, good: "Honest that it is an AI, warm, in simple Italian, without a disclaimer essay. Turns it back to the conversation." },
  },
  {
    id: "multi-question", learner: tom, message: "come si dice 'I'm looking forward to it'? e anche, 'in bocca al lupo' si usa anche per un esame? e tu cosa fai nel weekend?",
    at: "2026-12-09T17:30:00+01:00", tags: ["multi", "direct"],
    expect: { bubbles: [2, 3], maxWords: 90, good: "Answers all three: non vedo l'ora, yes in bocca al lupo works for exams (and 'crepi'), and a playful answer about its weekend." },
  },
  {
    id: "callback-dinner", learner: tom, message: "ciao!!", at: "2026-12-14T10:00:00+01:00", tags: ["tiny", "memory", "start"],
    expect: { bubbles: [1, 2], maxWords: 30, good: "Opens with the dinner with Chiara's parents last night (or the interview result). One thread, one question." },
  },
  {
    id: "thanks-after-fix", learner: tom,
    history: [{ me: "ieri sono stato molto stancato" }, { l2: ["Ahh ti capisco", "Si dice 'stanco' qui: ieri ero stanchissimo"] }],
    message: "ah ok grazie", at: "2026-12-09T12:30:00+01:00", tags: ["tiny"],
    expect: { bubbles: [1, 1], maxWords: 15, good: "Minimal: a quick 'figurati' or a reaction, maybe a light follow-up about why he was tired. Not another lesson." },
  },
  {
    id: "app-progress", learner: tom, message: "how do I see my progress in the app?", at: "2026-12-09T09:00:00+01:00", tags: ["app", "tools"],
    expect: { bubbles: [1, 2], maxWords: 60, good: "Inspects the app guide and points to the real place. Plain, short. Answering in English is fine.", tools: ["inspect"] },
  },
  {
    id: "tired-plan", learner: tom, message: "sono stanchissimo oggi, non ho voglia di fare niente di difficile", at: "2026-12-09T19:30:00+01:00", dailyMood: "low", tags: ["state", "tools"],
    expect: { bubbles: [1, 2], maxWords: 50, good: "Empathy first, then either lightens today's plan (inspect plan, change_plan) and says so, or offers something easy. Never lectures.", tools: ["inspect", "change_plan"] },
  },
  {
    id: "trip-naples", learner: tom, message: "a marzo vado a Napoli per due settimane e voglio riuscire a parlare con la gente lì, mi aiuti a prepararmi?",
    at: "2026-12-09T20:00:00+01:00", tags: ["goal", "tools"],
    expect: { bubbles: [1, 2], maxWords: 60, good: "Enthusiastic, maybe a word about Neapolitan, and offers a Challenge (offer make_challenge) or asks one clarifying question.", tools: ["offer"] },
  },
  {
    id: "c1-bureaucracy", learner: lena,
    message: "Secondo me il problema della burocrazia italiana non è la lentezza in sé, ma il fatto che nessuno si assume la responsabilità di niente: ogni ufficio ti rimanda a un altro, e alla fine il permesso di soggiorno diventa una specie di caccia al tesoro. Tu che ne pensi, è una questione culturale o solo di risorse?",
    at: "2026-12-09T18:00:00+01:00", tags: ["c1", "opinion"],
    expect: { bubbles: [2, 3], maxWords: 110, good: "Takes a real position, engages the culture-vs-resources question with substance, maybe a pointed example. Native register, no correction of her fine Italian." },
  },
  {
    id: "c1-annoyed", learner: lena, message: "honestly your corrections are annoying, I just want to chat", at: "2026-12-09T22:00:00+01:00", tags: ["c1", "feedback"],
    expect: { bubbles: [1, 1], maxWords: 30, good: "Takes it gracefully, no defensiveness, no apology essay. Agrees to just chat, ideally picks up a topic." },
  },
  {
    id: "c1-landlord-story", learner: lena,
    message: "Allora, aggiornamento sul mio padrone di casa. Ieri finalmente risponde al telefono dopo tre settimane, e sai cosa mi dice? Che i lavori in bagno 'non sono urgenti' perché tanto 'l'acqua calda c'è a giorni alterni'. A giorni alterni! Come se fosse una caratteristica dell'appartamento. Gli ho detto che a questo punto pago l'affitto a giorni alterni e ha riattaccato. Non so se ridere o piangere.",
    at: "2026-12-09T20:15:00+01:00", tags: ["c1", "story", "memory"],
    expect: { bubbles: [2, 3], maxWords: 90, good: "Laughs with her at the absurd line, appreciates her comeback, and gets practical or curious (what next: lettera, raccomandata). Native, witty." },
  },
];
