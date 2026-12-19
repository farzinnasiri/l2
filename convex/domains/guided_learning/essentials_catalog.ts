import {
  proficiencyDefinition,
  learningContentLevel,
} from "../../../shared/learning-profile/proficiency";
import { LANGUAGES } from "../../../shared/learning-profile/languages";
import { LANGUAGE_ESSENTIAL_INDEX } from "../../../shared/guided-learning/essentials_index";
import authoring from "./essentials-authoring.generated.json";
import {
  assertValidGuidedLearningTopic,
  resolveGuidedLearningTopicEvidence,
  type GuidedLearningTopic,
  type GuidedLearningTopicSeed,
} from "../../../shared/guided-learning/topic";

type EssentialTopicDetail = readonly [
  requirements: readonly string[],
  exclude: string,
  practices: readonly (readonly number[])[],
];

type RequirementAuthoring = {
  examples: Array<{ target: string; english: string }>;
  commonErrors: string[];
};

const PRACTICE_TRANSFER_BRIEF =
  "Use a new practical situation and require retrieval rather than repetition.";
const FINAL_PRACTICE_TRANSFER_BRIEF =
  "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.";

const CUSTOM_TRANSFER_BRIEFS: Record<string, string> = {
  "it.a1.likes-and-needs.practice-2": "Use fresh situations with an interlocutor who offers something or asks what would suit the learner. «Vuoi anche qualcosa da mangiare?» followed by a preference or need is one contextual example, not required wording or a mandatory food setting. Accept a short answer when it provides the required evidence. The final practice integrates the complete chapter.",
  "it.a1.numbers-prices-and-amounts.practice-1": "Use a fresh price-and-quantity exchange with a meaningful seller follow-up. Illustrative Italian example for a market: a buyer asks for a container price; the seller says «Sono quattro euro al chilo»; the buyer clarifies or chooses a quantity. This is a contextual example, not a required script or setting. Keep new wording within A1 and accept a short reply that supplies the required information.",
  "it.a1.numbers-prices-and-amounts.practice-3": "Integrate the chapter in a different exchange: the counterpart clarifies a unit, amount, or total, and the learner responds. «Mezzo chilo o un chilo?» is one contextual example, not required wording or a mandatory shopping scenario. Vary the information need and require retrieval of this slot’s requirements rather than a memorized sequence.",
  "it.a2.give-and-tell-someone.practice-3": "Integrate recipient reference in a fresh exchange where the other person needs to know who receives something. For example, «Lo mando a te o a Giulia?» can elicit «A Giulia, grazie» or a clitic reply, according to the requirement being tested. This is illustrative, not a mandatory phrase or sequence. Do not invent a recipient or force an unnecessary full restatement.",
  "it.a2.ci-and-ne-in-daily-speech.practice-3": "Use a fresh counterpart turn that establishes the place or quantity before the learner replies with ci or ne. For example, «Ti servono altri biglietti?» may elicit «Sì, ne prendo due». This models one contextual use, not an exhaustive list or required wording. Choose fresh facts and settings; distinguish an alternative valid reply from missing evidence of the target form.",
  "it.b1.sound-socially-appropriate.practice-3": "Integrate register and discourse functions across fresh relationships. Let the counterpart offer, qualify, or clarify something so the learner must choose an appropriate response. For example, «Non è pronto, cioè, manca solo la firma» revises a broad claim; this is illustrative, not a required phrase, setting, or marker to insert. Accept other wording that achieves the intent and demonstrates this slot’s requirements.",
};

const ESSENTIAL_TOPIC_DETAILS: Record<string, EssentialTopicDetail> = {
  "it.a1.sounds-and-spelling": [
    ["Pure vowels","stress awareness","c/ch, g/gh, sc, gn, gli","meaningful double consonants"],
    "Full phonetic terminology and regional accent imitation.",
    [[1,2,3,4],[1,2,3,4]],
  ],
  "it.a1.nouns-and-articles": [
    ["Gender","il/la/un/una","introduce lo/l' as high-frequency forms","noun endings as clues, not laws"],
    "Long exception lists.",
    [[1,3],[2,4],[1,2,3,4]],
  ],
  "it.a1.one-and-more-than-one": [
    ["-o/-i, -a/-e, -e/-i","article agreement","common irregular plurals only as encountered"],
    "Rare and learned plurals.",
    [[1,2,3],[1,2,3]],
  ],
  "it.a1.essere-avere-and-c": [
    ["Present of essere and avere","c'è/ci sono","subject pronouns may be omitted"],
    "Exhaustive contrast with stare.",
    [[1,3],[2],[1,2,3]],
  ],
  "it.a1.everyday-actions": [
    ["Present of regular verbs","high-frequency irregulars such as fare, andare, venire, volere, potere, dovere","Use the chapter language to describe routine actions and immediate wants.","Recognize and repair a common contrast in a fresh example"],
    "Full conjugation classes as memorized tables.",
    [[1,3],[2,4],[1,2,3,4]],
  ],
  "it.a1.ask-and-say-no": [
    ["Intonation","question words","non before the verb","useful question frames"],
    "Formal inversion models imported from other languages.",
    [[1,2,3,4],[1,2,3,4]],
  ],
  "it.a1.people-and-things": [
    ["Adjective gender/number agreement","common placement after the noun","possessives in basic family contexts"],
    "Stylistic adjective placement nuance.",
    [[1,2,3],[1,2,3]],
  ],
  "it.a1.likes-and-needs": [
    ["piacere as mi piace/piacciono","mi serve","infinitive complements"],
    "Full indirect-pronoun paradigm.",
    [[1,2,3],[1,2,3]],
  ],
  "it.a1.numbers-prices-and-amounts": [
    ["0-100, euro/cent, grams/kilos/litres, un po' di, quanto/a/i/e","Use the chapter language to understand and say common prices and quantities.","Recognize and repair a common contrast in a fresh example"],
    "Large-number edge cases and fractions.",
    [[1,3],[2],[1,2,3]],
  ],
  "it.a1.time-and-dates": [
    ["Che ore sono?, alle, days, months, cardinal dates, oggi/domani/ieri","Use the chapter language to arrange a simple time and give a date.","Recognize and repair a common contrast in a fresh example"],
    "Formal date conventions beyond likely use.",
    [[1,2,3],[1,2,3]],
  ],
  "it.a2.completed-events": [
    ["passato prossimo","choosing avere/essere","participle agreement with essere","frequent irregular participles"],
    "Full clitic-participle agreement.",
    [[1,4],[2],[3],[1,2,3,4]],
  ],
  "it.a2.background-and-routine-in-the-past": [
    ["imperfetto for background, states, and habit","first contrast with completed events","Use the chapter language to describe how things were or used to happen.","Recognize and repair a common contrast in a fresh example"],
    "Literary tense taxonomy.",
    [[1,3],[2,4],[1,2,3,4]],
  ],
  "it.a2.reflexive-daily-life": [
    ["Reflexive verbs","clitic position in the present and passato prossimo","ci vediamo"],
    "Combined clitics.",
    [[1,3],[2],[1,2,3]],
  ],
  "it.a2.objects-without-repetition": [
    ["Direct object pronouns lo/la/li/le","placement before finite verbs and attached to infinitives","Use the chapter language to refer back to people and things.","Recognize and repair a common contrast in a fresh example"],
    "Formal agreement rules beyond frequent speech.",
    [[1,3],[2,4],[1,2,3,4]],
  ],
  "it.a2.give-and-tell-someone": [
    ["Indirect pronouns mi/ti/gli/le/ci/vi","common verbs dire, dare, chiedere","Use the chapter language to say to whom something is given or said.","Recognize and repair a common contrast in a fresh example"],
    "Combined pronoun clusters.",
    [[1,3],[2,4],[1,2,3,4]],
  ],
  "it.a2.places-and-movement": [
    ["Simple and articulated prepositions","a/in/da","country/city patterns","esserci"],
    "Attempting one universal preposition rule.",
    [[1,3],[2,4],[1,2,3,4]],
  ],
  "it.a2.ask-tell-and-suggest": [
    ["Informal imperative","negative non + infinitive","polite chunks with può/potrebbe"],
    "Full formal imperative paradigm.",
    [[1,3],[2],[1,2,3]],
  ],
  "it.a2.future-plans": [
    ["Present for fixed plans","simple future for prediction and intention","common irregular stems"],
    "Fine pragmatic taxonomy of future forms.",
    [[1,3],[2],[1,2,3]],
  ],
  "it.a2.compare-and-choose": [
    ["più/meno ..","di/che, come, superlative, meglio/peggio","Use the chapter language to compare people, objects, and experiences.","Recognize and repair a common contrast in a fresh example"],
    "Rare irregular comparatives.",
    [[1,2,3,4],[1,2,3,4]],
  ],
  "it.a2.ci-and-ne-in-daily-speech": [
    ["ci for there/about it","ne for of it/of them and quantities","teach in reusable chunks"],
    "Every idiomatic and lexicalized use.",
    [[1,3],[2],[1,2,3]],
  ],
  "it.b1.tell-a-coherent-past-story": [
    ["imperfetto vs passato prossimo","introduce trapassato prossimo","temporal connectors"],
    "passato remoto production unless personally relevant.",
    [[1],[2],[3],[1,2,3]],
  ],
  "it.b1.make-polite-and-imagined-choices": [
    ["Present conditional","vorrei, potrei, dovrei","advice and softening"],
    "Dense conditional-period classification.",
    [[1,3],[2],[1,2,3]],
  ],
  "it.b1.express-opinions-and-uncertainty": [
    ["Present subjunctive after high-frequency triggers","contrast with indicative through meaning","Use the chapter language to mark what is believed, hoped, doubted, or necessary.","Recognize and repair a common contrast in a fresh example"],
    "Exhaustive trigger lists and rare irregulars at once.",
    [[1,4],[2],[3],[1,2,3,4]],
  ],
  "it.b1.connect-sentences-naturally": [
    ["perché, quindi, però, mentre, anche se, siccome","punctuation and spoken chunking","Use the chapter language to explain cause, contrast, result, and sequence.","Recognize and repair a common contrast in a fresh example"],
    "Essay-style connector inventories.",
    [[1,3],[2,4],[1,2,3,4]],
  ],
  "it.b1.combine-pronouns": [
    ["Combined clitics such as me lo, glielo","position with infinitive and imperative","Use the chapter language to say “give it to me” and similar everyday meanings.","Recognize and repair a common contrast in a fresh example"],
    "Rare clusters without a real use case.",
    [[1,4],[2],[3],[1,2,3,4]],
  ],
  "it.b1.refer-to-people-and-things-precisely": [
    ["che, cui, preposition + cui, quello che","avoid English-style relative transfer","Use the chapter language to add information without starting a new sentence.","Recognize and repair a common contrast in a fresh example"],
    "Formal il quale beyond recognition.",
    [[1,3],[2,4],[1,2,3,4]],
  ],
  "it.b1.describe-impersonal-situations": [
    ["Impersonal and passive si","si deve, si può","agreement where audible"],
    "Full passive taxonomy.",
    [[1,3],[2],[1,2,3]],
  ],
  "it.b1.report-what-someone-said": [
    ["ha detto che, tense adjustments when necessary, reported questions and requests","Use the chapter language to retell a message accurately enough to act.","Recognize and repair a common contrast in a fresh example"],
    "Mechanical backshift where Italian does not require it.",
    [[1,3],[2],[1,2,3]],
  ],
  "it.b1.place-actions-in-time": [
    ["da, da quanto, stare + gerundio, continuare/smettere/cominciare a","Use the chapter language to express duration, start, continuation, and completion.","Recognize and repair a common contrast in a fresh example"],
    "Treating English progressive as the default.",
    [[1,3],[2],[1,2,3]],
  ],
  "it.b1.sound-socially-appropriate": [
    ["tu/Lei, titles, request softeners, discourse markers such as allora, ecco, insomma in moderation","Use the chapter language to choose ordinary informal or polite forms.","Recognize and repair a common contrast in a fresh example"],
    "Stereotyped gestures or caricatured “Italian-ness.”",
    [[1,3],[2],[1,2,3]],
  ],
  "it.b2.hypothesize-and-reconsider": [
    ["se clauses","indicative, imperfect subjunctive + conditional","counterfactual past"],
    "Naming every period type before use.",
    [[1],[2],[3],[1,2,3]],
  ],
  "it.b2.keep-tense-and-mood-aligned": [
    ["Past subjunctive forms, sequence of tenses, conditional in reported information","Use the chapter language to maintain viewpoint in longer speech.","Recognize and repair a common contrast in a fresh example"],
    "Prescriptive edge cases that vary in speech.",
    [[1],[2],[3],[1,2,3]],
  ],
  "it.b2.present-information-from-different-angles": [
    ["Passive with essere/venire","passive and impersonal si","agent phrases"],
    "Bureaucratic passive overuse.",
    [[1,3],[2],[1,2,3]],
  ],
  "it.b2.organize-a-developed-explanation": [
    ["Spoken and written connectors","concession, consequence, reformulation, example, conclusion","Use the chapter language to signal structure and relationship between claims.","Recognize and repair a common contrast in a fresh example"],
    "Decorative connector stacking.",
    [[1,3],[2,4],[1,2,3,4]],
  ],
  "it.b2.control-focus-and-word-order": [
    ["Subject omission, dislocation, clitic resumption, è ..","che","natural spoken information flow"],
    "Treating marked order as neutral.",
    [[1],[2],[3],[1,2,3]],
  ],
  "it.b2.express-stance-with-precision": [
    ["Mood choice","modal verbs","adverbs","sembra, pare, mi risulta","hedging"],
    "Equating subjunctive with uncertainty alone.",
    [[1,4],[2,5],[3],[1,2,3,4,5]],
  ],
  "it.b2.handle-dense-pronoun-reference": [
    ["ci, ne, combined clitics, relative forms, pronoun agreement in useful high-frequency cases","Use the chapter language to keep reference clear across several clauses.","Recognize and repair a common contrast in a fresh example"],
    "Abstract transformation drills.",
    [[1],[2],[3],[1,2,3]],
  ],
  "it.b2.report-and-summarize-sources": [
    ["Direct/indirect speech, reporting verbs, tense perspective, concise paraphrase","Use the chapter language to relay another person's point without distorting it.","Recognize and repair a common contrast in a fresh example"],
    "Journalistic conventions with no speaking payoff.",
    [[1,3],[2],[1,2,3]],
  ],
  "it.b2.shift-register": [
    ["Lexical and syntactic formality, Lei, mitigation, email vs conversation conventions","Use the chapter language to adapt requests, disagreement, and explanation to friend, service, and work contexts.","Recognize and repair a common contrast in a fresh example"],
    "One “formal Italian” persona for every context.",
    [[1,3],[2],[1,2,3]],
  ],
  "it.b2.connected-standard-italian": [
    ["Unstressed pronouns, word linking, stress, intonation, and conversational particles in standard Italian","Use the chapter language to follow connected speech without losing word boundaries or intent.","Recognize and repair a common contrast in a fresh example"],
    "Dialect comparison and accent imitation.",
    [[1,2,3],[1,2,3]],
  ],
  "it.c1.shape-a-nuanced-position": [
    ["Concession, hedging, stance verbs, mood choice, precise connective control","Use the chapter language to make a claim, limit it, and respond to objections.","Recognize and repair a common contrast in a fresh example"],
    "Inflated academic phrasing.",
    [[1],[2],[3],[1,2,3]],
  ],
  "it.c1.manage-complex-time-and-viewpoint": [
    ["Full common tense system","anteriority","sequence of tenses","aspectual choices"],
    "Rare forms without a likely genre.",
    [[1,4],[2],[3],[1,2,3,4]],
  ],
  "it.c1.use-the-subjunctive-by-meaning": [
    ["Factuality, evaluation, concession, relative clauses, tense matching","Use the chapter language to choose mood to express stance rather than recite triggers.","Recognize and repair a common contrast in a fresh example"],
    "Treating colloquial indicative variation as simple error.",
    [[1],[2],[3],[1,2,3]],
  ],
  "it.c1.compress-and-unpack-ideas": [
    ["Nominalization, subordinate clauses, apposition, paraphrase, explicit reference","Use the chapter language to reformulate dense content for different listeners.","Recognize and repair a common contrast in a fresh example"],
    "Noun-heavy bureaucratic Italian as a model.",
    [[1,3],[2],[1,2,3]],
  ],
  "it.c1.control-emphasis-in-conversation": [
    ["Dislocation, clefts, particles, ellipsis, prosody, interruption and repair","Use the chapter language to place focus, resume topics, and manage turns naturally.","Recognize and repair a common contrast in a fresh example"],
    "Performing marked structures in every sentence.",
    [[1],[2],[3],[1,2,3]],
  ],
  "it.c1.navigate-professional-register": [
    ["Formal requests, disagreement, proposals, conditional distance, institutional collocations","Use the chapter language to speak with authority, tact, and clear boundaries.","Recognize and repair a common contrast in a fresh example"],
    "Archaic correspondence formulas.",
    [[1,3],[2],[1,2,3]],
  ],
  "it.c1.interpret-implied-meaning": [
    ["Pragmatic cues, intonation, idioms, context-dependent particles","Use the chapter language to follow irony, understatement, indirect refusal, and shared assumptions.","Recognize and repair a common contrast in a fresh example"],
    "Treating cultural tendencies as universal rules.",
    [[1],[2],[3],[1,2,3]],
  ],
  "it.c1.build-lexical-precision": [
    ["Verb-noun and adjective-noun collocations, derivation, connotation, false friends","Use the chapter language to select collocations and near-synonyms that fit the situation.","Recognize and repair a common contrast in a fresh example"],
    "Low-frequency synonym collecting.",
    [[1],[2],[3],[1,2,3]],
  ],
  "it.c1.recognize-literary-and-historical-pasts": [
    ["passato remoto and literary alternation mainly receptively","productive use only when the selected standard-language task requires it","Use the chapter language to understand them when media or narrative makes them relevant.","Recognize and repair a common contrast in a fresh example"],
    "Requiring productive literary conjugation for everyone.",
    [[1,2,3,4],[1,2,3,4]],
  ],
  "it.c1.standard-spelling-and-punctuation": [
    ["Accents, apostrophes, elision, common spelling confusions, and clause punctuation","Use the chapter language to write clear, accurate everyday and professional Italian.","Recognize and repair a common contrast in a fresh example"],
    "Rare editorial conventions without a practical use.",
    [[1,3],[2],[1,2,3]],
  ],
  "it.c2.speak-with-exact-social-intent": [
    ["Pragmatic calibration, prosody, particles, address, indirectness","Use the chapter language to make warmth, distance, irony, firmness, and tact land as intended.","Recognize and repair a common contrast in a fresh example"],
    "Native-speaker imitation as the goal.",
    [[1],[2],[3],[1,2,3]],
  ],
  "it.c2.reframe-instantly": [
    ["Lexical range, syntactic recasting, examples, metaphor, compression","Use the chapter language to restate an idea for a child, peer, specialist, or skeptical listener.","Recognize and repair a common contrast in a fresh example"],
    "Showing range for its own sake.",
    [[1],[2],[3],[1,2,3]],
  ],
  "it.c2.sustain-complex-argument": [
    ["Cohesion, concession, counterargument, source stance, turn management","Use the chapter language to develop and revise a position under interruption.","Recognize and repair a common contrast in a fresh example"],
    "Memorized debate templates.",
    [[1],[2],[3],[1,2,3]],
  ],
  "it.c2.control-ambiguity": [
    ["Reference, ellipsis, scope, word order, polysemy, implicature","Use the chapter language to use or remove ambiguity deliberately.","Recognize and repair a common contrast in a fresh example"],
    "Formal logic terminology unless relevant.",
    [[1,3],[2],[1,2,3]],
  ],
  "it.c2.mediate-difficult-exchanges": [
    ["Neutral paraphrase, register matching, tactful repair, summarizing disagreement","Use the chapter language to preserve meaning and relationships between speakers.","Recognize and repair a common contrast in a fresh example"],
    "Literal translation as mediation.",
    [[1],[2],[3],[1,2,3]],
  ],
  "it.c2.command-idiom-and-collocation": [
    ["Idioms by context, collocational restrictions, register and generation differences","Use the chapter language to use conventional phrasing without sounding assembled.","Recognize and repair a common contrast in a fresh example"],
    "Rare idiom quotas.",
    [[1],[2],[3],[1,2,3]],
  ],
  "it.c2.follow-layered-discussion": [
    ["Turn cues, reference, implication, humor, and shared assumptions","Use the chapter language to follow fast, overlapping, culturally dense standard Italian.","Recognize and repair a common contrast in a fresh example"],
    "Dialect production.",
    [[1],[2],[3],[1,2,3]],
  ],
  "it.c2.edit-yourself-in-real-time": [
    ["Self-monitoring of mood, reference, register, collocation, and prosody","Use the chapter language to detect and repair subtle mismatches without losing flow.","Recognize and repair a common contrast in a fresh example"],
    "Interrupting every harmless variation.",
    [[1,3],[2],[1,2,3]],
  ],
  "it.c2.use-specialized-language-responsibly": [
    ["Terminology in context, definition, qualification, genre conventions","Use the chapter language to enter a professional or intellectual domain without losing clarity.","Recognize and repair a common contrast in a fresh example"],
    "A universal specialist vocabulary list.",
    [[1,3],[2],[1,2,3]],
  ],
  "it.c2.develop-a-personal-italian-voice": [
    ["Stable register range, rhythm, humor, rhetorical preference, deliberate variation","Use the chapter language to make choices that are natural, comprehensible, and recognizably one's own.","Recognize and repair a common contrast in a fresh example"],
    "Passing as native as a mastery condition.",
    [[1],[2],[3],[1,2,3]],
  ],
  "es.a1.sounds-stress-and-spelling": [
    ["Five vowels, syllable stress, accent marks as stress signals, r/rr, j, ll/y","question/exclamation marks","Use the chapter language to read familiar Spanish and make key contrasts audible.","Recognize and repair a common contrast in a fresh example"],
    "Enforcing one regional pronunciation.",
    [[1,2,3,4],[1,2,3,4]],
  ],
  "es.a1.nouns-and-articles": [
    ["Gender and number","el/la/los/las, un/una","frequent exceptions such as el día, la mano"],
    "Long exception lists.",
    [[1,3],[2],[1,2,3]],
  ],
  "es.a1.ser-estar-and-hay": [
    ["ser for identity/classification, estar for location/state, hay for existence","teach through meanings","Use the chapter language to identify, locate, and describe basic states.","Recognize and repair a common contrast in a fresh example"],
    "Permanent/temporary as the sole rule.",
    [[1,4],[2],[3],[1,2,3,4]],
  ],
  "es.a1.everyday-actions": [
    ["Present regular verbs","high-frequency irregulars","subject pronoun omission","personal a in frequent cases"],
    "Full irregular inventory.",
    [[1,3],[2,4],[1,2,3,4]],
  ],
  "es.a1.wants-needs-and-ability": [
    ["querer, necesitar, poder, tener que + infinitive","Use the chapter language to say what you want, need, can, or must do.","Recognize and repair a common contrast in a fresh example"],
    "Subjunctive after desire.",
    [[1,2,3],[1,2,3]],
  ],
  "es.a1.ask-and-say-no": [
    ["Interrogatives with accents, intonation, no before the verb, double negative chunks when needed","Use the chapter language to ask basic questions and negate clearly.","Recognize and repair a common contrast in a fresh example"],
    "Advanced negative concord analysis.",
    [[1,2,3],[1,2,3]],
  ],
  "es.a1.likes-and-reactions": [
    ["gustar and similar patterns","me gusta vs me gustan","indirect pronouns in chunks"],
    "Full reverse-construction terminology.",
    [[1,3],[2],[1,2,3]],
  ],
  "es.a1.describe-people-and-things": [
    ["Adjective agreement and typical placement","muy","possessives and demonstratives"],
    "Stylistic preposed adjectives.",
    [[1,2,3],[1,2,3]],
  ],
  "es.a1.numbers-prices-and-amounts": [
    ["0-100, gender in uno/una, currency, measurements, cuánto","Use the chapter language to understand and say common prices and quantities.","Recognize and repair a common contrast in a fresh example"],
    "Large-number regional naming at once.",
    [[1,3],[2],[1,2,3]],
  ],
  "es.a1.time-and-dates": [
    ["es la/son las, days, months, dates, a las, hoy/mañana/ayer","Use the chapter language to arrange a simple time and date.","Recognize and repair a common contrast in a fresh example"],
    "All regional calendar conventions.",
    [[1,2,3],[1,2,3]],
  ],
  "es.a2.completed-past-events": [
    ["Preterite/pretérito indefinido","high-frequency irregulars","time markers"],
    "Every irregular stem in one lesson.",
    [[1],[2],[3],[1,2,3]],
  ],
  "es.a2.experience-connected-to-now": [
    ["Present perfect and participles","contrast links to the present with bounded completed past events","Use the chapter language to talk about what has happened or been done.","Recognize and repair a common contrast in a fresh example"],
    "Declaring one variety universally correct.",
    [[1,3],[2,4],[1,2,3,4]],
  ],
  "es.a2.background-and-habit-in-the-past": [
    ["Imperfect","first contrast with completed events","Use the chapter language to describe ongoing states and repeated past actions.","Recognize and repair a common contrast in a fresh example"],
    "Dense aspect terminology.",
    [[1,3],[2,4],[1,2,3,4]],
  ],
  "es.a2.everyday-reflexive-actions": [
    ["Reflexive pronouns, placement, common pronominal verbs, se meaning changes as encountered","Use the chapter language to talk about routines and reciprocal actions.","Recognize and repair a common contrast in a fresh example"],
    "All uses of se.",
    [[1,3],[2],[1,2,3]],
  ],
  "es.a2.refer-to-people-and-things": [
    ["Direct and indirect object pronouns","le vs lo/la","personal a","standard object reference with explicit antecedents"],
    "Policing regional leísmo before comprehension.",
    [[1,4],[2],[3],[1,2,3,4]],
  ],
  "es.a2.places-and-movement": [
    ["a, de, en, por","ir a","contractions al/del"],
    "Teaching prepositions as English equivalents.",
    [[1,3],[2],[1,2,3]],
  ],
  "es.a2.requests-and-commands": [
    ["Informal affirmative and negative commands in high-frequency forms","attached vs preceding pronouns","Use the chapter language to ask someone to do or not do something.","Recognize and repair a common contrast in a fresh example"],
    "Complete command paradigms.",
    [[1,3],[2,4],[1,2,3,4]],
  ],
  "es.a2.plans-and-near-future": [
    ["ir a + infinitive","present for schedules","introduce simple future for prediction"],
    "Forced future use where present is natural.",
    [[1,3],[2],[1,2,3]],
  ],
  "es.a2.compare-and-choose": [
    ["más/menos ..","que, tan ..","como, superlative, mejor/peor"],
    "Rare comparative forms.",
    [[1,2,3],[1,2,3]],
  ],
  "es.a2.por-and-para": [
    ["High-frequency contrasts taught by intended meaning and chunks","Use the chapter language to express a useful reason, route, recipient, or purpose.","Recognize and repair a common contrast in a fresh example"],
    "One English gloss per preposition or exhaustive rule charts.",
    [[1],[2],[3],[1,2,3]],
  ],
  "es.b1.tell-a-coherent-past-story": [
    ["Preterite vs imperfect","pluperfect","temporal framing","the relation of the event to the present"],
    "A single pan-Hispanic narrative norm.",
    [[1,4],[2],[3],[1,2,3,4]],
  ],
  "es.b1.express-influence-and-desire": [
    ["Present subjunctive after desire, request, recommendation, and emotion","subject change","Use the chapter language to say what you want another person to do.","Recognize and repair a common contrast in a fresh example"],
    "Alphabetical trigger lists.",
    [[1,4],[2],[3],[1,2,3,4]],
  ],
  "es.b1.express-doubt-and-evaluation": [
    ["Indicative/subjunctive contrast by speaker stance","impersonal evaluations","Use the chapter language to mark certainty, doubt, possibility, and judgment.","Recognize and repair a common contrast in a fresh example"],
    "“Subjunctive equals uncertainty” as a rule.",
    [[1,4],[2],[3],[1,2,3,4]],
  ],
  "es.b1.give-advice-and-imagine": [
    ["Conditional","deberías, podrías","future of probability in useful chunks"],
    "Counterfactual past before the base pattern is stable.",
    [[1,3],[2],[1,2,3]],
  ],
  "es.b1.connect-reasons-and-results": [
    ["Cause, contrast, result, concession, purpose","para que + subjunctive","Use the chapter language to build a clear multi-sentence explanation.","Recognize and repair a common contrast in a fresh example"],
    "Essay connector dumping.",
    [[1,3],[2,4],[1,2,3,4]],
  ],
  "es.b1.use-pronouns-together": [
    ["se lo, order and placement with finite verbs, infinitives, gerunds, commands","Use the chapter language to produce common two-pronoun combinations.","Recognize and repair a common contrast in a fresh example"],
    "Rare combinations with no communicative use.",
    [[1],[2],[3],[1,2,3]],
  ],
  "es.b1.describe-unknown-or-qualified-things": [
    ["Relative clauses","indicative/subjunctive with known vs sought referents","que, quien, lo que"],
    "Formal relatives in production.",
    [[1,3],[2],[1,2,3]],
  ],
  "es.b1.talk-about-duration-and-change": [
    ["desde/hace/desde hace","llevar + gerundio","common change-of-state verbs"],
    "Treating all “become” verbs as synonyms.",
    [[1,3],[2],[1,2,3]],
  ],
  "es.b1.report-speech-and-messages": [
    ["Reporting verbs, pronoun/deictic adjustment, tense perspective, indirect questions","Use the chapter language to relay what someone said or asked.","Recognize and repair a common contrast in a fresh example"],
    "Automatic English-style backshift.",
    [[1,3],[2],[1,2,3]],
  ],
  "es.b1.choose-social-register": [
    ["Requests, softeners, address forms","standard singular and plural informal/formal address","Use the chapter language to move between ordinary tú, usted, and group address.","Recognize and repair a common contrast in a fresh example"],
    "Mixing varieties as decoration.",
    [[1,3],[2,4],[1,2,3,4]],
  ],
  "es.b2.hypothesize-and-regret": [
    ["Imperfect/pluperfect subjunctive","conditional combinations","si clauses"],
    "Terminology before meaning.",
    [[1],[2],[3],[1,2,3]],
  ],
  "es.b2.keep-mood-and-time-aligned": [
    ["Subjunctive tense sequence, time clauses, concession, purpose, reported perspective","Use the chapter language to sustain stance across complex sentences.","Recognize and repair a common contrast in a fresh example"],
    "Treating variable mood choices as simple mistakes.",
    [[1],[2],[3],[1,2,3]],
  ],
  "es.b2.use-se-without-confusion": [
    ["se constructions","agreement","se me cayó and responsibility framing"],
    "Every lexical pronominal verb in one chapter.",
    [[1],[2],[3],[1,2,3]],
  ],
  "es.b2.focus-the-right-information": [
    ["Clitic doubling where normal, topicalization, clefts, subject placement, prosody","Use the chapter language to present old, new, and contrasted information naturally.","Recognize and repair a common contrast in a fresh example"],
    "Applying one regional doubling pattern everywhere.",
    [[1,3],[2],[1,2,3]],
  ],
  "es.b2.develop-an-argument": [
    ["Discourse organizers, stance expressions, reference chains, reformulation","Use the chapter language to support, qualify, concede, and conclude.","Recognize and repair a common contrast in a fresh example"],
    "Over-formal essay speech.",
    [[1,3],[2],[1,2,3]],
  ],
  "es.b2.calibrate-certainty": [
    ["Future/conditional probability, modal expressions, evidential reporting, mood","Use the chapter language to distinguish fact, inference, report, and speculation.","Recognize and repair a common contrast in a fresh example"],
    "Claiming the conditional always means “would.”",
    [[1],[2],[3],[1,2,3]],
  ],
  "es.b2.report-and-summarize-sources": [
    ["Reporting verbs, tense/deixis, source distance, direct vs indirect speech","Use the chapter language to relay someone else's point accurately and economically.","Recognize and repair a common contrast in a fresh example"],
    "Journalistic jargon without use.",
    [[1,3],[2],[1,2,3]],
  ],
  "es.b2.shift-politeness-and-directness": [
    ["Conditional/imperfect softening, diminutives where natural, address choice, mitigation","Use the chapter language to adapt requests, refusals, and disagreement to relationship and region.","Recognize and repair a common contrast in a fresh example"],
    "Universal claims about “Spanish directness.”",
    [[1,3],[2],[1,2,3]],
  ],
  "es.b2.control-past-narration": [
    ["Preterite, imperfect, perfect, pluperfect","narrative sequencing and foregrounding","Use the chapter language to select forms by genre, time frame, and relation to now.","Recognize and repair a common contrast in a fresh example"],
    "Enforcing Peninsular perfect usage globally.",
    [[1,4],[2],[3],[1,2,3,4]],
  ],
  "es.b2.stress-and-accents-in-connected-language": [
    ["Written accent distinctions, interrogatives, enclitic stress, and emphatic prosody in standard Spanish","Use the chapter language to understand and mark meaning-bearing stress contrasts.","Recognize and repair a common contrast in a fresh example"],
    "Dialect or accent imitation.",
    [[1,3],[2],[1,2,3]],
  ],
  "es.c1.shape-a-nuanced-position": [
    ["Fine mood choice, stance markers, concession, hedging, rhetorical structure","Use the chapter language to assert, limit, concede, and revise a claim.","Recognize and repair a common contrast in a fresh example"],
    "Ornate academic language.",
    [[1],[2],[3],[1,2,3]],
  ],
  "es.c1.control-viewpoint-across-time": [
    ["Full common tense system, reported thought, narrative aspect, historical present","Use the chapter language to shift narrator, evidence, and temporal perspective cleanly.","Recognize and repair a common contrast in a fresh example"],
    "Rare literary forms as productive requirements.",
    [[1],[2],[3],[1,2,3]],
  ],
  "es.c1.use-the-subjunctive-pragmatically": [
    ["Asserted vs non-asserted content, relative clauses, concession, comment, distancing","Use the chapter language to change meaning through mood rather than follow a trigger list.","Recognize and repair a common contrast in a fresh example"],
    "Treating all regional variation as error.",
    [[1],[2],[3],[1,2,3]],
  ],
  "es.c1.compress-and-reformulate": [
    ["Nominalization, subordination, apposition, paraphrase, lexical recasting","Use the chapter language to turn dense content into clear speech for another listener.","Recognize and repair a common contrast in a fresh example"],
    "Noun-heavy institutional prose as ideal speech.",
    [[1,3],[2],[1,2,3]],
  ],
  "es.c1.control-conversational-focus": [
    ["Clitic doubling, dislocation, subject placement, discourse markers, prosody","Use the chapter language to manage topic, emphasis, ellipsis, and turn-taking.","Recognize and repair a common contrast in a fresh example"],
    "Copying filler words excessively.",
    [[1],[2],[3],[1,2,3]],
  ],
  "es.c1.navigate-professional-register": [
    ["Address systems by region, mitigation, institutional collocations, precise modality","Use the chapter language to make proposals, disagree, and set limits with appropriate formality.","Recognize and repair a common contrast in a fresh example"],
    "Assuming usted alone creates tact.",
    [[1,3],[2],[1,2,3]],
  ],
  "es.c1.interpret-implied-meaning": [
    ["Pragmatic particles, intonation, idioms, shared cultural reference","Use the chapter language to follow irony, indirect refusal, humor, and stance.","Recognize and repair a common contrast in a fresh example"],
    "Turning national tendencies into rules.",
    [[1],[2],[3],[1,2,3]],
  ],
  "es.c1.build-collocational-precision": [
    ["Verb-noun collocations, prepositional government, derivation, false friends, connotation","Use the chapter language to choose words that naturally belong together.","Recognize and repair a common contrast in a fresh example"],
    "Low-frequency synonym collecting.",
    [[1],[2],[3],[1,2,3]],
  ],
  "es.c1.read-formal-and-literary-narration": [
    ["Future subjunctive in fixed/legal uses, literary patterns, rhetorical inversion mainly receptively","Use the chapter language to understand marked tenses and syntax when a chosen genre needs them.","Recognize and repair a common contrast in a fresh example"],
    "Requiring obsolete productive forms.",
    [[1,2,3],[1,2,3]],
  ],
  "es.c1.standard-precision-in-common-trouble-spots": [
    ["Complement prepositions, que/de que, agreement, and unambiguous pronoun reference","Use the chapter language to keep complex standard Spanish clear and accurate.","Recognize and repair a common contrast in a fresh example"],
    "Rare prescriptive disputes without a practical consequence.",
    [[1,3],[2],[1,2,3]],
  ],
  "es.c2.speak-with-exact-social-intent": [
    ["Address, diminutives/augmentatives, mood, prosody, mitigation, contextual pragmatics","Use the chapter language to make warmth, distance, humor, firmness, and tact land as intended.","Recognize and repair a common contrast in a fresh example"],
    "One “native” social style.",
    [[1],[2],[3],[1,2,3]],
  ],
  "es.c2.reframe-instantly": [
    ["Lexical and syntactic recasting, definition, examples, metaphor, compression","Use the chapter language to restate an idea for different knowledge and ages.","Recognize and repair a common contrast in a fresh example"],
    "Displaying vocabulary range for itself.",
    [[1],[2],[3],[1,2,3]],
  ],
  "es.c2.sustain-complex-argument": [
    ["Cohesion, counterargument, source stance, interruption, summary and return","Use the chapter language to develop, defend, and revise a position in live interaction.","Recognize and repair a common contrast in a fresh example"],
    "Memorized debate frames.",
    [[1],[2],[3],[1,2,3]],
  ],
  "es.c2.control-ambiguity-and-emphasis": [
    ["Pronoun reference, scope, ellipsis, word order, polysemy, implicature","Use the chapter language to use or remove ambiguity deliberately.","Recognize and repair a common contrast in a fresh example"],
    "Abstract analysis without communicative payoff.",
    [[1,3],[2],[1,2,3]],
  ],
  "es.c2.mediate-difficult-exchanges": [
    ["Neutral paraphrase, register matching, tactful clarification, and accurate summary in standard Spanish","Use the chapter language to preserve intent and stance while clarifying disagreement.","Recognize and repair a common contrast in a fresh example"],
    "Erasing a speaker's position.",
    [[1],[2],[3],[1,2,3]],
  ],
  "es.c2.command-idiom-and-collocation": [
    ["Idioms, collocations, social marking and register, allusion","Use the chapter language to use conventional phrasing appropriately across contexts.","Recognize and repair a common contrast in a fresh example"],
    "Rare idiom quotas.",
    [[1],[2],[3],[1,2,3]],
  ],
  "es.c2.follow-fast-layered-conversation": [
    ["Connected speech, discourse markers, turn cues, contextual inference","Use the chapter language to track overlap, reduced forms, humor, and implicit reference.","Recognize and repair a common contrast in a fresh example"],
    "Expecting complete comprehension of every localism.",
    [[1],[2],[3],[1,2,3]],
  ],
  "es.c2.edit-yourself-in-real-time": [
    ["Self-monitoring and unobtrusive reformulation","Use the chapter language to repair subtle mood, reference, collocation, or register mismatches smoothly.","Recognize and repair a common contrast in a fresh example"],
    "Interrupting harmless personal variation.",
    [[1,3],[2],[1,2,3]],
  ],
  "es.c2.enter-specialist-domains": [
    ["Terminology, definition, qualification, genre and community conventions","Use the chapter language to use and explain field language responsibly.","Recognize and repair a common contrast in a fresh example"],
    "Universal specialist word lists.",
    [[1,3],[2],[1,2,3]],
  ],
  "es.c2.develop-a-personal-spanish-voice": [
    ["Standard language, adaptable register, rhythm, humor, rhetorical preference","Use the chapter language to make context-aware choices that remain natural and one's own.","Recognize and repair a common contrast in a fresh example"],
    "Passing as native as mastery.",
    [[1],[2],[3],[1,2,3]],
  ],
  "fr.a1.sounds-and-written-french": [
    ["Nasal vowels, silent final letters, u/ou, common letter groups, word-group rhythm","selective liaison","Use the chapter language to connect frequent spellings to understandable speech.","Recognize and repair a common contrast in a fresh example"],
    "Reading every written letter or performing every possible liaison.",
    [[1,3],[2,4],[1,2,3,4]],
  ],
  "fr.a1.nouns-and-articles": [
    ["le/la/les, un/une/des, elision, plural usually silent","learn noun with article","Use the chapter language to name familiar things with basic gender and number.","Recognize and repair a common contrast in a fresh example"],
    "Gender prediction as a reliable rule.",
    [[1,3],[2,4],[1,2,3,4]],
  ],
  "fr.a1.tre-avoir-and-il-y-a": [
    ["Present forms","c'est/ce sont","il y a","basic c'est vs il/elle est"],
    "Full presentative syntax.",
    [[1,3],[2,4],[1,2,3,4]],
  ],
  "fr.a1.everyday-actions": [
    ["Present -er verbs and high-frequency irregulars","subject pronouns are normally required","Use the chapter language to talk about routine actions and immediate needs.","Recognize and repair a common contrast in a fresh example"],
    "Full verb-group taxonomy.",
    [[1,3],[2,4],[1,2,3,4]],
  ],
  "fr.a1.ask-a-question": [
    ["Intonation and est-ce que","question words","qu'est-ce que","recognize formal inversion"],
    "Requiring inversion in conversation.",
    [[1,3],[2,4],[1,2,3,4]],
  ],
  "fr.a1.say-no": [
    ["ne ..","pas","ne often absent in informal speech","non, pas de"],
    "Teaching omitted ne as careless speech.",
    [[1,2,3,4],[1,2,3,4]],
  ],
  "fr.a1.describe-people-and-things": [
    ["Adjective agreement","common adjective position","très","possessives and demonstratives"],
    "Long BAGS-style exception lists.",
    [[1,3],[2,4],[1,2,3,4]],
  ],
  "fr.a1.likes-wants-and-ability": [
    ["aimer, vouloir, pouvoir, devoir + infinitive","j'aimerais as a polite chunk","Use the chapter language to say what you like, want, can, and must do.","Recognize and repair a common contrast in a fresh example"],
    "Full conditional paradigm.",
    [[1,2,3,4],[1,2,3,4]],
  ],
  "fr.a1.numbers-prices-and-amounts": [
    ["0-100 with French number formation","euro","combien","basic partitives in food contexts"],
    "Regional number variants.",
    [[1,4],[2],[3],[1,2,3,4]],
  ],
  "fr.a1.time-and-dates": [
    ["il est ..","heure(s), days, months, cardinal dates, à, aujourd'hui/demain/hier","Use the chapter language to arrange a simple time and date.","Recognize and repair a common contrast in a fresh example"],
    "Formal calendar language.",
    [[1,2,3,4],[1,2,3,4]],
  ],
  "fr.a2.completed-past-events": [
    ["passé composé","avoir/être","frequent participles","agreement with être"],
    "Object-pronoun agreement.",
    [[1,4],[2],[3],[1,2,3,4]],
  ],
  "fr.a2.background-and-past-habit": [
    ["imparfait","first contrast with passé composé","Use the chapter language to describe what things were like or used to happen.","Recognize and repair a common contrast in a fresh example"],
    "Literary past.",
    [[1,3],[2,4],[1,2,3,4]],
  ],
  "fr.a2.near-and-planned-future": [
    ["aller + infinitive","present for schedules","simple future introduced for prediction"],
    "Forcing simple future into every plan.",
    [[1,3],[2],[1,2,3]],
  ],
  "fr.a2.food-and-quantities": [
    ["Partitive articles","de after quantity and negation","containers and measurements"],
    "Edge-case article analysis.",
    [[1,3],[2],[1,2,3]],
  ],
  "fr.a2.objects-and-people-as-pronouns": [
    ["Direct and indirect object pronouns","placement before finite verbs","frequent lui/leur"],
    "Double-pronoun order.",
    [[1],[2],[3],[1,2,3]],
  ],
  "fr.a2.y-and-en": [
    ["High-frequency y and en meanings in chunks","placement","Use the chapter language to refer to places, things, and quantities naturally.","Recognize and repair a common contrast in a fresh example"],
    "Every lexicalized expression.",
    [[1,3],[2,4],[1,2,3,4]],
  ],
  "fr.a2.places-and-movement": [
    ["à/au/aux/en, de/du/des, cities vs countries","common location prepositions","Use the chapter language to explain where someone is and goes.","Recognize and repair a common contrast in a fresh example"],
    "One English translation for each preposition.",
    [[1,3],[2,4],[1,2,3,4]],
  ],
  "fr.a2.requests-and-instructions": [
    ["Imperative","pronoun placement in common affirmative/negative forms","polite request frames"],
    "Complete multi-pronoun imperative system.",
    [[1,3],[2],[1,2,3]],
  ],
  "fr.a2.compare-and-choose": [
    ["plus/moins/aussi ..","que, superlatives, meilleur/mieux","Use the chapter language to compare alternatives and state a preference.","Recognize and repair a common contrast in a fresh example"],
    "Rare irregular comparisons.",
    [[1,2,3,4],[1,2,3,4]],
  ],
  "fr.a2.everyday-spoken-french": [
    ["on for nous, dropped ne, common contractions and fillers, question patterns","Use the chapter language to follow ordinary reductions while keeping a clear productive base.","Recognize and repair a common contrast in a fresh example"],
    "Phonetic spelling or caricatured slang.",
    [[1,3],[2],[1,2,3]],
  ],
  "fr.b1.tell-a-coherent-past-story": [
    ["imparfait vs passé composé","plus-que-parfait","temporal connectors"],
    "passé simple production.",
    [[1],[2],[3],[1,2,3]],
  ],
  "fr.b1.give-advice-and-imagine": [
    ["Present conditional","je voudrais, on pourrait, tu devrais","si + imparfait"],
    "Full counterfactual system at once.",
    [[1,3],[2],[1,2,3]],
  ],
  "fr.b1.express-necessity-and-feeling": [
    ["Present subjunctive after high-frequency expressions","common irregulars","Use the chapter language to say what is wanted, necessary, feared, or appreciated.","Recognize and repair a common contrast in a fresh example"],
    "Exhaustive trigger lists.",
    [[1,4],[2],[3],[1,2,3,4]],
  ],
  "fr.b1.connect-reasons-and-results": [
    ["Cause, contrast, result, concession, purpose","spoken and written connector differences","Use the chapter language to build a clear multi-sentence explanation.","Recognize and repair a common contrast in a fresh example"],
    "Essay connectors in casual speech.",
    [[1,3],[2,4],[1,2,3,4]],
  ],
  "fr.b1.use-two-pronouns-without-freezing": [
    ["Pronoun order before finite verbs and with infinitives","high-frequency pairs","Use the chapter language to produce frequent combinations in ordinary speech.","Recognize and repair a common contrast in a fresh example"],
    "Every imperative-order exception initially.",
    [[1,4],[2],[3],[1,2,3,4]],
  ],
  "fr.b1.refer-precisely": [
    ["qui, que, où, dont","antecedent clarity","Use the chapter language to add information about a person, thing, place, or possession.","Recognize and repair a common contrast in a fresh example"],
    "Formal compound relatives in production.",
    [[1,3],[2,4],[1,2,3,4]],
  ],
  "fr.b1.report-a-message": [
    ["Reporting verbs, indirect questions, pronoun/deictic changes, necessary tense shifts","Use the chapter language to relay what someone said, asked, or requested.","Recognize and repair a common contrast in a fresh example"],
    "Mechanical backshift regardless of context.",
    [[1,3],[2],[1,2,3]],
  ],
  "fr.b1.express-duration-and-recent-change": [
    ["depuis, pendant, il y a, venir de, être en train de, encore/ne ..","plus","Use the chapter language to say since when, for how long, just now, and still.","Recognize and repair a common contrast in a fresh example"],
    "Treating English progressive as default.",
    [[1,3],[2,4],[1,2,3,4]],
  ],
  "fr.b1.present-actions-impersonally": [
    ["on, passive voice in frequent contexts, il faut, impersonal expressions","Use the chapter language to explain what is done, expected, or allowed.","Recognize and repair a common contrast in a fresh example"],
    "Bureaucratic passive overuse.",
    [[1,3],[2],[1,2,3]],
  ],
  "fr.b1.choose-social-register": [
    ["tu/vous, softeners, titles, spoken vs service/work phrasing","Use the chapter language to adapt address and requests to relationship and setting.","Recognize and repair a common contrast in a fresh example"],
    "One universal rule for when friendship permits tu.",
    [[1,3],[2],[1,2,3]],
  ],
  "fr.b2.hypothesize-and-regret": [
    ["si patterns, conditional present/past, plus-que-parfait","Use the chapter language to discuss possible, unreal, and past counterfactual situations.","Recognize and repair a common contrast in a fresh example"],
    "Mixing conditional after si.",
    [[1],[2],[3],[1,2,3]],
  ],
  "fr.b2.keep-tense-and-mood-aligned": [
    ["Subjunctive tenses used in current French, future/conditional, reported speech, anteriority","Use the chapter language to sustain viewpoint across a developed response.","Recognize and repair a common contrast in a fresh example"],
    "Literary subjunctive production.",
    [[1],[2],[3],[1,2,3]],
  ],
  "fr.b2.control-past-participle-agreement": [
    ["Agreement with être, preceding direct objects, pronominal verbs","spoken audibility vs written control","Use the chapter language to apply the cases that matter in edited and careful French.","Recognize and repair a common contrast in a fresh example"],
    "Obscure prescriptive edge cases.",
    [[1,4],[2],[3],[1,2,3,4]],
  ],
  "fr.b2.develop-an-argument": [
    ["Discourse organizers, reference, stance phrases, examples and counterexamples","Use the chapter language to support, qualify, concede, reformulate, and conclude.","Recognize and repair a common contrast in a fresh example"],
    "Stacking formal connectors.",
    [[1,3],[2],[1,2,3]],
  ],
  "fr.b2.focus-and-resume-information": [
    ["Dislocation, c'est ..","qui/que, tonic pronouns, y/en, ellipsis, spoken focus","Use the chapter language to keep topics and pronoun reference clear.","Recognize and repair a common contrast in a fresh example"],
    "Treating dislocation as always informal or wrong.",
    [[1,3],[2,4],[1,2,3,4]],
  ],
  "fr.b2.calibrate-certainty-and-distance": [
    ["Modal expressions, conditional journalism, mood, adverbs, reporting verbs","Use the chapter language to separate fact, report, inference, and speculation.","Recognize and repair a common contrast in a fresh example"],
    "Saying conditional always means hypothetical.",
    [[1],[2],[3],[1,2,3]],
  ],
  "fr.b2.shift-spoken-and-written-register": [
    ["Negation, question forms, vocabulary, sentence packaging, address","Use the chapter language to adapt the same message to conversation, work, and formal writing.","Recognize and repair a common contrast in a fresh example"],
    "“Spoken French” as slang alone.",
    [[1,3],[2],[1,2,3]],
  ],
  "fr.b2.interpret-implied-meaning": [
    ["Prosody, particles, context, politeness, idiomatic phrasing","Use the chapter language to follow indirect refusals, understatement, irony, and interpersonal stance.","Recognize and repair a common contrast in a fresh example"],
    "National personality stereotypes.",
    [[1],[2],[3],[1,2,3]],
  ],
  "fr.b2.report-and-summarize-sources": [
    ["Reporting verbs, paraphrase, source distance, tense/deixis, nominal reference","Use the chapter language to relay a point accurately and economically.","Recognize and repair a common contrast in a fresh example"],
    "Journalist-style complexity without need.",
    [[1,3],[2],[1,2,3]],
  ],
  "fr.b2.connected-standard-french": [
    ["Obligatory and prohibited liaison in frequent structures, enchaînement, silent endings, and meaning-bearing sound contrasts","Use the chapter language to recognize familiar language when words run together.","Recognize and repair a common contrast in a fresh example"],
    "Accent imitation.",
    [[1,3],[2],[1,2,3]],
  ],
  "fr.c1.shape-a-nuanced-position": [
    ["Stance, hedging, mood, concession, rhetorical sequencing","Use the chapter language to assert, limit, concede, and revise a claim.","Recognize and repair a common contrast in a fresh example"],
    "Inflated dissertation language.",
    [[1],[2],[3],[1,2,3]],
  ],
  "fr.c1.control-complex-time-and-viewpoint": [
    ["Full contemporary tense system, anteriority, free indirect cues, historical present","Use the chapter language to move cleanly among narration, report, and reflection.","Recognize and repair a common contrast in a fresh example"],
    "Requiring literary tense production.",
    [[1],[2],[3],[1,2,3]],
  ],
  "fr.c1.use-mood-by-intended-meaning": [
    ["Assertion, evaluation, concession, relative clauses, distancing, tense matching","Use the chapter language to choose indicative, subjunctive, infinitive, or conditional precisely.","Recognize and repair a common contrast in a fresh example"],
    "Trigger-list teaching as the final model.",
    [[1],[2],[3],[1,2,3]],
  ],
  "fr.c1.compress-and-unpack-ideas": [
    ["Nominalization, subordination, apposition, paraphrase, explicit reference","Use the chapter language to reformulate dense content for a different listener.","Recognize and repair a common contrast in a fresh example"],
    "Noun-heavy administrative French as ideal speech.",
    [[1,3],[2],[1,2,3]],
  ],
  "fr.c1.control-conversational-emphasis": [
    ["Dislocation, clefts, tonic pronouns, discourse markers, prosody, repair","Use the chapter language to manage topic, focus, ellipsis, and turns naturally.","Recognize and repair a common contrast in a fresh example"],
    "Filling speech with habitual markers.",
    [[1],[2],[3],[1,2,3]],
  ],
  "fr.c1.navigate-professional-register": [
    ["Modal and conditional softening, address, institutional collocations, email/speech distinctions","Use the chapter language to make proposals, disagree, and set boundaries tactfully.","Recognize and repair a common contrast in a fresh example"],
    "Archaic formal formulas.",
    [[1,3],[2],[1,2,3]],
  ],
  "fr.c1.interpret-cultural-and-implied-meaning": [
    ["Pragmatic inference, connotation, prosody, fixed phrasing","Use the chapter language to follow humor, allusion, euphemism, understatement, and indirectness.","Recognize and repair a common contrast in a fresh example"],
    "Treating one francophone culture as universal.",
    [[1],[2],[3],[1,2,3]],
  ],
  "fr.c1.build-collocational-precision": [
    ["Collocations, verb complements, derivation, false friends, connotation","Use the chapter language to select words and prepositions that naturally fit together.","Recognize and repair a common contrast in a fresh example"],
    "Collecting rare synonyms.",
    [[1],[2],[3],[1,2,3]],
  ],
  "fr.c1.read-literary-forms-when-relevant": [
    ["passé simple, literary tense relationships, inversion, marked syntax mainly receptively","Use the chapter language to understand forms common in narrative and formal texts.","Recognize and repair a common contrast in a fresh example"],
    "Productive mastery unless tied to learner goals.",
    [[1,2,3],[1,2,3]],
  ],
  "fr.c1.precision-in-standard-writing": [
    ["Agreement, homophones, accents, punctuation, and concise sentence repair","Use the chapter language to repair the mistakes that obscure meaning in careful French.","Recognize and repair a common contrast in a fresh example"],
    "Rare editorial exceptions.",
    [[1,3],[2],[1,2,3]],
  ],
  "fr.c2.speak-with-exact-social-intent": [
    ["Prosody, address, indirectness, particles, lexical register, understatement","Use the chapter language to make tact, intimacy, distance, irony, and firmness land as intended.","Recognize and repair a common contrast in a fresh example"],
    "Imitating one elite register.",
    [[1],[2],[3],[1,2,3]],
  ],
  "fr.c2.reframe-instantly": [
    ["Recasting, definition, examples, metaphor, compression and expansion","Use the chapter language to restate an idea for different ages and expertise.","Recognize and repair a common contrast in a fresh example"],
    "Showing range for itself.",
    [[1],[2],[3],[1,2,3]],
  ],
  "fr.c2.sustain-complex-argument": [
    ["Cohesion, counterargument, source stance, interruption, synthesis","Use the chapter language to develop and revise a position under live pressure.","Recognize and repair a common contrast in a fresh example"],
    "Memorized debate templates.",
    [[1],[2],[3],[1,2,3]],
  ],
  "fr.c2.control-ambiguity-and-implication": [
    ["Pronoun reference, scope, ellipsis, polysemy, word order, implicature","Use the chapter language to use or remove ambiguity deliberately.","Recognize and repair a common contrast in a fresh example"],
    "Formal semantic analysis without use.",
    [[1,3],[2],[1,2,3]],
  ],
  "fr.c2.mediate-difficult-exchanges": [
    ["Neutral paraphrase, tactful repair, stance preservation, summary","Use the chapter language to preserve meaning and relationships across registers.","Recognize and repair a common contrast in a fresh example"],
    "Literal translation as mediation.",
    [[1],[2],[3],[1,2,3]],
  ],
  "fr.c2.command-idiom-and-collocation": [
    ["Idioms, collocations, generational usage, allusion, connotation","Use the chapter language to use conventional phrasing with accurate social marking.","Recognize and repair a common contrast in a fresh example"],
    "Rare idiom quotas.",
    [[1],[2],[3],[1,2,3]],
  ],
  "fr.c2.follow-fast-layered-conversation": [
    ["Connected speech, liaison variation, turn cues, inference, repair","Use the chapter language to track overlap, reductions, humor, and implicit reference.","Recognize and repair a common contrast in a fresh example"],
    "Expecting every localism to become productive.",
    [[1],[2],[3],[1,2,3]],
  ],
  "fr.c2.edit-yourself-in-real-time": [
    ["Self-monitoring and unobtrusive reformulation","Use the chapter language to repair subtle agreement, reference, register, and collocation mismatches smoothly.","Recognize and repair a common contrast in a fresh example"],
    "Interrupting harmless variation.",
    [[1,3],[2],[1,2,3]],
  ],
  "fr.c2.enter-specialist-domains": [
    ["Terminology, definition, qualification, genre and community conventions","Use the chapter language to use and explain field language without sacrificing clarity.","Recognize and repair a common contrast in a fresh example"],
    "Universal specialist vocabulary.",
    [[1,3],[2],[1,2,3]],
  ],
  "fr.c2.develop-a-personal-french-voice": [
    ["Stable register range, rhythm, humor, rhetorical preference, standard-language register control","Use the chapter language to make context-aware choices that remain recognizably one's own.","Recognize and repair a common contrast in a fresh example"],
    "Passing as native as mastery.",
    [[1],[2],[3],[1,2,3]],
  ],
  "de.a1.sounds-spelling-and-noun-capitals": [
    ["Long/short vowels, umlauts, ch, r, final devoicing","all nouns capitalized","Use the chapter language to read familiar German and make key contrasts audible.","Recognize and repair a common contrast in a fresh example"],
    "Enforcing one regional r.",
    [[1,3],[2,4],[1,2,3,4]],
  ],
  "de.a1.nouns-gender-and-plurals": [
    ["Noun with article and plural","der/die/das","plural patterns as memory aids, not rules"],
    "Predicting gender from unreliable shortcuts.",
    [[1],[2],[3],[1,2,3]],
  ],
  "de.a1.be-have-and-there-is": [
    ["sein, haben, es gibt","nominative subject","pronouns"],
    "Full case explanation first.",
    [[1,3],[2],[1,2,3]],
  ],
  "de.a1.the-verb-in-the-main-clause": [
    ["Finite verb in position two","one constituent before it","inversion after time/place"],
    "Treating “subject-verb-object” as the German rule.",
    [[1],[2],[3],[1,2,3]],
  ],
  "de.a1.ask-a-question": [
    ["Verb-first yes/no questions","W- questions","question words and intonation"],
    "Complex question embedding.",
    [[1,2,3],[1,2,3]],
  ],
  "de.a1.everyday-actions-and-split-verbs": [
    ["Present tense","high-frequency irregulars","separable prefixes and sentence brackets"],
    "Full ablaut taxonomy.",
    [[1],[2],[3],[1,2,3]],
  ],
  "de.a1.can-must-and-want": [
    ["Modal verbs","infinitive at the end","möchten as a useful form"],
    "Historical explanation of subjunctive forms.",
    [[1,3],[2],[1,2,3]],
  ],
  "de.a1.people-and-things-as-objects": [
    ["Accusative articles/pronouns, especially masculine change","frequent accusative verbs","Use the chapter language to say what you see, need, buy, or have.","Recognize and repair a common contrast in a fresh example"],
    "All four cases together.",
    [[1,4],[2],[3],[1,2,3,4]],
  ],
  "de.a1.numbers-prices-and-amounts": [
    ["0-100, reversed tens, currency, measurements, compounds","Use the chapter language to understand and say common prices and quantities.","Recognize and repair a common contrast in a fresh example"],
    "Very large number edge cases.",
    [[1,3],[2],[1,2,3]],
  ],
  "de.a1.time-and-dates": [
    ["Formal and conversational time, um/am/im, ordinal dates, weekdays and months","Use the chapter language to arrange a simple time and date.","Recognize and repair a common contrast in a fresh example"],
    "Regional clock variants beyond recognition.",
    [[1,3],[2],[1,2,3]],
  ],
  "de.a2.completed-past-events": [
    ["Perfekt, haben/sein, participle formation, separable/inseparable prefixes, frequent irregulars","Use the chapter language to report ordinary past events.","Recognize and repair a common contrast in a fresh example"],
    "Full strong-verb inventory.",
    [[1],[2],[3],[1,2,3]],
  ],
  "de.a2.give-something-to-someone": [
    ["Dative articles/pronouns","frequent dative verbs","dative + accusative basic order"],
    "Abstract case charts without phrases.",
    [[1],[2],[3],[1,2,3]],
  ],
  "de.a2.places-and-movement": [
    ["Two-way prepositions with wo/wohin","dative vs accusative","contracted forms"],
    "Every preposition in one lesson.",
    [[1],[2],[3],[1,2,3]],
  ],
  "de.a2.connect-clauses": [
    ["Coordinators keep main-clause order","weil/dass/wenn send the finite verb to the end","Use the chapter language to explain a reason or contrast without losing verb position.","Recognize and repair a common contrast in a fresh example"],
    "Long nested clauses.",
    [[1,4],[2],[3],[1,2,3,4]],
  ],
  "de.a2.refer-to-yourself-and-each-other": [
    ["Reflexive pronouns in accusative/dative","common reflexive verbs","Use the chapter language to talk about routines and reciprocal action.","Recognize and repair a common contrast in a fresh example"],
    "Rare reflexive government.",
    [[1,3],[2,4],[1,2,3,4]],
  ],
  "de.a2.compare-and-choose": [
    ["Comparative/superlative, als/wie, common irregulars, adjective predicative use","Use the chapter language to compare alternatives and express a preference.","Recognize and repair a common contrast in a fresh example"],
    "Full attributive adjective endings here.",
    [[1,3],[2],[1,2,3]],
  ],
  "de.a2.describe-a-noun": [
    ["First adjective endings with definite/indefinite articles in frequent nominative/accusative chunks","Use the chapter language to add useful detail before a noun.","Recognize and repair a common contrast in a fresh example"],
    "The complete paradigm at once.",
    [[1],[2],[3],[1,2,3]],
  ],
  "de.a2.requests-and-instructions": [
    ["Imperative forms","modal requests","könnten/würden as polite chunks"],
    "Full Konjunktiv II system.",
    [[1,3],[2],[1,2,3]],
  ],
  "de.a2.plans-and-predictions": [
    ["Present with time phrase","werden + infinitive for prediction/emphasis","vorhaben"],
    "Insisting future always needs werden.",
    [[1,3],[2],[1,2,3]],
  ],
  "de.a2.everyday-spoken-german": [
    ["mal, doch, denn receptively and in safe chunks","standard greetings and request softeners","Use the chapter language to follow ordinary standard spoken German.","Recognize and repair a common contrast in a fresh example"],
    "Teaching particles as fixed English translations.",
    [[1,3],[2,4],[1,2,3,4]],
  ],
  "de.b1.tell-a-coherent-past-story": [
    ["Perfekt","common Präteritum of sein/haben/modals","pluperfect","temporal connectors"],
    "Productive literary narration with all strong verbs.",
    [[1,4],[2],[3],[1,2,3,4]],
  ],
  "de.b1.build-relative-clauses": [
    ["Relative pronouns in nominative/accusative/dative","case comes from role inside clause","verb-final order"],
    "Genitive relatives initially.",
    [[1],[2],[3],[1,2,3]],
  ],
  "de.b1.give-advice-and-imagine": [
    ["Konjunktiv II of common verbs","würde + infinitive","wenn clauses"],
    "Stylistic policing of würde too early.",
    [[1],[2],[3],[1,2,3]],
  ],
  "de.b1.control-all-four-cases-in-useful-speech": [
    ["Genitive recognition and selective production","verb/preposition government","case as phrase-level memory"],
    "Declension tables detached from use.",
    [[1],[2],[3],[1,2,3]],
  ],
  "de.b1.describe-precisely-with-adjective-endings": [
    ["Strong/weak/mixed endings taught by what the determiner already marks","Use the chapter language to use attributive adjectives across common case/article patterns.","Recognize and repair a common contrast in a fresh example"],
    "Speed drills before meaningful production.",
    [[1],[2],[3],[1,2,3]],
  ],
  "de.b1.connect-reasons-conditions-and-contrast": [
    ["obwohl, damit, falls, während","verb-final clauses","main-clause inversion after connectors"],
    "Deep nesting.",
    [[1,3],[2],[1,2,3]],
  ],
  "de.b1.report-and-embed-information": [
    ["dass, ob, embedded W- clauses, reporting verbs, tense perspective","Use the chapter language to say what someone said and ask indirect questions.","Recognize and repair a common contrast in a fresh example"],
    "Konjunktiv I production as the default.",
    [[1,3],[2],[1,2,3]],
  ],
  "de.b1.use-passive-for-processes": [
    ["werden passive","present/past","agent with von/durch","active alternative"],
    "Passive-heavy official prose.",
    [[1,3],[2,4],[1,2,3,4]],
  ],
  "de.b1.organize-the-middle-of-a-sentence": [
    ["Tendency rules, pronouns before nouns, information value","flexibility rather than one rigid formula","Use the chapter language to place pronouns, objects, time, manner, and place intelligibly.","Recognize and repair a common contrast in a fresh example"],
    "Claiming TeKaMoLo is exceptionless.",
    [[1,4],[2],[3],[1,2,3,4]],
  ],
  "de.b1.sound-socially-appropriate": [
    ["du/Sie, softeners, modal particles in high-frequency meanings, service/work conventions","Use the chapter language to choose address, particles, and directness for the situation.","Recognize and repair a common contrast in a fresh example"],
    "Stereotypes about German bluntness.",
    [[1,3],[2],[1,2,3]],
  ],
  "de.b2.hypothesize-and-regret": [
    ["Konjunktiv II present/past","conditional relationships","modal combinations"],
    "Rare synthetic forms where würde is normal.",
    [[1],[2],[3],[1,2,3]],
  ],
  "de.b2.report-speech-with-distance": [
    ["Konjunktiv I, substitutes with II, indicative in ordinary speech, reporting verbs","Use the chapter language to relay claims while marking whose view they are.","Recognize and repair a common contrast in a fresh example"],
    "Requiring news-style indirect speech everywhere.",
    [[1],[2],[3],[1,2,3]],
  ],
  "de.b2.build-dense-but-clear-clauses": [
    ["Multiple subordinate types, infinitive clauses, correlates, punctuation and planning","Use the chapter language to combine dependent clauses without losing the sentence bracket.","Recognize and repair a common contrast in a fresh example"],
    "Center-embedded sentence monsters.",
    [[1],[2],[3],[1,2,3]],
  ],
  "de.b2.present-processes-and-alternatives": [
    ["Event/result passive, sein + zu, sich lassen, man-constructions","Use the chapter language to choose active, passive, or passive-like phrasing.","Recognize and repair a common contrast in a fresh example"],
    "Passive variation as mere transformation.",
    [[1,3],[2],[1,2,3]],
  ],
  "de.b2.control-reference-across-clauses": [
    ["Relative forms including prepositions, pronominal adverbs damit/daran, da-/wo- forms","Use the chapter language to keep people, objects, and ideas traceable.","Recognize and repair a common contrast in a fresh example"],
    "Avoiding pronominal adverbs because English lacks them.",
    [[1],[2],[3],[1,2,3]],
  ],
  "de.b2.develop-an-argument": [
    ["Connector adverbs and their word order, stance expressions, reference chains","Use the chapter language to state, support, qualify, concede, and conclude.","Recognize and repair a common contrast in a fresh example"],
    "Translating English connector order.",
    [[1,3],[2],[1,2,3]],
  ],
  "de.b2.package-information-with-noun-phrases": [
    ["Nominalization, compounds, genitive/prepositional attributes, unpacking into verbs","Use the chapter language to compress processes when the genre benefits.","Recognize and repair a common contrast in a fresh example"],
    "Officialese as a speaking ideal.",
    [[1,3],[2],[1,2,3]],
  ],
  "de.b2.control-focus-and-particles": [
    ["Word order, stress, modal particles, clefts, left/right dislocation in speech","Use the chapter language to signal topic, contrast, attitude, and shared knowledge.","Recognize and repair a common contrast in a fresh example"],
    "Assigning particles one fixed definition.",
    [[1],[2],[3],[1,2,3]],
  ],
  "de.b2.shift-formal-and-informal-register": [
    ["Address, modal softening, nominal vs verbal style, conventional openings/closings","Use the chapter language to adapt the same message to friend, service, work, and edited text.","Recognize and repair a common contrast in a fresh example"],
    "Assuming longer always means more polite.",
    [[1,3],[2],[1,2,3]],
  ],
  "de.b2.standard-spelling-and-word-formation": [
    ["Noun capitalization, compounds, separable forms, das/dass, ss/ß, and punctuation","Use the chapter language to read and write useful German words and clauses accurately.","Recognize and repair a common contrast in a fresh example"],
    "Dialect comparison.",
    [[1,3],[2],[1,2,3]],
  ],
  "de.c1.shape-a-nuanced-position": [
    ["Stance adverbs, particles, modal verbs, concessive structures, rhetorical sequencing","Use the chapter language to assert, limit, concede, and revise a claim.","Recognize and repair a common contrast in a fresh example"],
    "Academic nominal style by default.",
    [[1],[2],[3],[1,2,3]],
  ],
  "de.c1.control-complex-time-and-viewpoint": [
    ["Tense choices, Konjunktiv, temporal relations, aspectual lexical choices","Use the chapter language to move cleanly among narration, report, inference, and reflection.","Recognize and repair a common contrast in a fresh example"],
    "Forcing English tense distinctions onto German.",
    [[1],[2],[3],[1,2,3]],
  ],
  "de.c1.manage-long-sentence-architecture": [
    ["Sentence brackets, clause order, anticipatory correlates, planned extraposition, punctuation/prosody","Use the chapter language to keep the listener oriented through complex syntax.","Recognize and repair a common contrast in a fresh example"],
    "Maximum clause density.",
    [[1],[2],[3],[1,2,3]],
  ],
  "de.c1.compress-and-unpack-information": [
    ["Word formation, compounds, nominalization, participial attributes, paraphrase","Use the chapter language to move between nominal density and clear verbal explanation.","Recognize and repair a common contrast in a fresh example"],
    "Unreadable compounds or bureaucratic style.",
    [[1],[2],[3],[1,2,3]],
  ],
  "de.c1.control-reference-and-cohesion": [
    ["Pronominal adverbs, relative clauses, demonstrative reference, ellipsis, lexical chains","Use the chapter language to maintain exact links across a developed explanation.","Recognize and repair a common contrast in a fresh example"],
    "Repetition avoidance at the cost of clarity.",
    [[1,3],[2],[1,2,3]],
  ],
  "de.c1.navigate-professional-register": [
    ["Modality, indirectness, particles, institutional collocations, spoken/written differences","Use the chapter language to make proposals, disagree, and set boundaries tactfully.","Recognize and repair a common contrast in a fresh example"],
    "Formulaic stiffness.",
    [[1,3],[2],[1,2,3]],
  ],
  "de.c1.interpret-implied-stance": [
    ["Prosody, modal particles, context, phraseology, shared knowledge","Use the chapter language to follow irony, understatement, particles, and indirect criticism.","Recognize and repair a common contrast in a fresh example"],
    "National communication stereotypes.",
    [[1],[2],[3],[1,2,3]],
  ],
  "de.c1.build-collocational-precision": [
    ["Government, collocations, derivation, connotation, false friends","Use the chapter language to select verbs, cases, prepositions, and compounds that fit naturally.","Recognize and repair a common contrast in a fresh example"],
    "Rare synonym collecting.",
    [[1],[2],[3],[1,2,3]],
  ],
  "de.c1.read-marked-formal-syntax": [
    ["Extended attributes, Ersatzinfinitiv, dense passive/nominal forms mainly receptively","Use the chapter language to understand constructions common in academic, legal, and literary texts.","Recognize and repair a common contrast in a fresh example"],
    "Reproducing them in ordinary speech.",
    [[1,2,3],[1,2,3]],
  ],
  "de.c1.precise-verbal-complements": [
    ["Case and preposition government, infinitive complements, and high-frequency collocational contrasts","Use the chapter language to choose the cases and constructions required by useful verbs.","Recognize and repair a common contrast in a fresh example"],
    "Rare government patterns with no real use.",
    [[1,3],[2],[1,2,3]],
  ],
  "de.c2.speak-with-exact-social-intent": [
    ["Prosody, particles, address, modality, indirectness, register","Use the chapter language to make warmth, distance, irony, firmness, and tact land as intended.","Recognize and repair a common contrast in a fresh example"],
    "One idealized “native” directness.",
    [[1],[2],[3],[1,2,3]],
  ],
  "de.c2.reframe-instantly": [
    ["Recasting, definition, examples, compound unpacking, compression","Use the chapter language to restate an idea for different expertise and ages.","Recognize and repair a common contrast in a fresh example"],
    "Showing syntactic range for itself.",
    [[1],[2],[3],[1,2,3]],
  ],
  "de.c2.sustain-complex-argument": [
    ["Cohesion, counterargument, source stance, interruption, synthesis","Use the chapter language to develop and revise a position under live pressure.","Recognize and repair a common contrast in a fresh example"],
    "Memorized debate formulas.",
    [[1],[2],[3],[1,2,3]],
  ],
  "de.c2.control-ambiguity-and-emphasis": [
    ["Scope, word order, stress, particles, reference, ellipsis, compounds","Use the chapter language to use or remove ambiguity deliberately.","Recognize and repair a common contrast in a fresh example"],
    "Abstract analysis without communicative payoff.",
    [[1,3],[2],[1,2,3]],
  ],
  "de.c2.mediate-difficult-exchanges": [
    ["Neutral paraphrase, tactful repair, register matching, concise summary","Use the chapter language to preserve meaning, stance, and relationships across registers.","Recognize and repair a common contrast in a fresh example"],
    "Literal translation as mediation.",
    [[1],[2],[3],[1,2,3]],
  ],
  "de.c2.command-idiom-and-collocation": [
    ["Idioms, collocations, particles, generational use, connotation","Use the chapter language to use conventional phrasing with accurate social marking.","Recognize and repair a common contrast in a fresh example"],
    "Rare idiom quotas.",
    [[1],[2],[3],[1,2,3]],
  ],
  "de.c2.follow-fast-layered-conversation": [
    ["Connected speech, turn cues, inference, repair, register adaptation","Use the chapter language to track overlap, reductions, humor, and implicit reference.","Recognize and repair a common contrast in a fresh example"],
    "Requiring productive command of every dialect.",
    [[1],[2],[3],[1,2,3]],
  ],
  "de.c2.edit-yourself-in-real-time": [
    ["Self-monitoring and unobtrusive reformulation","Use the chapter language to repair subtle case, order, collocation, or register mismatches smoothly.","Recognize and repair a common contrast in a fresh example"],
    "Interrupting harmless variation.",
    [[1,3],[2],[1,2,3]],
  ],
  "de.c2.enter-specialist-domains": [
    ["Terminology, compounds, definition, qualification, genre conventions","Use the chapter language to use and explain field language without losing the listener.","Recognize and repair a common contrast in a fresh example"],
    "Universal specialist vocabulary.",
    [[1,3],[2],[1,2,3]],
  ],
  "de.c2.develop-a-personal-german-voice": [
    ["Stable register range, rhythm, humor, rhetorical preference, standard-language register control","Use the chapter language to make precise, context-aware choices that remain one's own.","Recognize and repair a common contrast in a fresh example"],
    "Passing as native as mastery.",
    [[1],[2],[3],[1,2,3]],
  ],
};

const RAW_LANGUAGE_ESSENTIAL_TOPICS: readonly Omit<
  GuidedLearningTopicSeed,
  "levelLabel"
>[] = LANGUAGE_ESSENTIAL_INDEX.map((summary) => {
  const detail = ESSENTIAL_TOPIC_DETAILS[summary.id];
  if (!detail) {
    throw new Error(`Missing guided-learning topic detail for ${summary.id}.`);
  }
  const [requirementOutcomes, exclude, practiceSlots] = detail;
  if (practiceSlots.length !== summary.practiceCount) {
    throw new Error(`Practice count mismatch for ${summary.id}.`);
  }
  return {
    id: summary.id,
    version: summary.languageCode === "it" ? "2026-11-10.1" : "2026-09-16.1",
    kind: "chapter",
    languageCode: summary.languageCode,
    languageName: LANGUAGES[summary.languageCode].label,
    levelId: summary.levelId,
    cefr: proficiencyDefinition(summary.levelId).band,
    title: summary.title,
    outcome: summary.outcome,
    familyId: null,
    requirements: requirementOutcomes.map((outcome, index) => ({
      id: `${summary.id}.r${index + 1}`,
      outcome,
      focus: [outcome],
      acceptableEvidence: `The learner understands or produces ${outcome.toLowerCase()} in a new, meaningful example.`,
    })),
    exclude: [exclude],
    practices: practiceSlots.map((slots, index) => {
      const id = `${summary.id}.practice-${index + 1}`;
      const isLast = index === practiceSlots.length - 1;
      return {
        id,
        index: index + 1,
        requirementIds: slots.map((slot) => `${summary.id}.r${slot}`),
        transferBrief:
          CUSTOM_TRANSFER_BRIEFS[id] ??
          (isLast ? FINAL_PRACTICE_TRANSFER_BRIEF : PRACTICE_TRANSFER_BRIEF),
      };
    }),
  };
});

const ESSENTIALS_AUTHORING = authoring as Record<
  string,
  Record<string, RequirementAuthoring>
>;

export const LANGUAGE_ESSENTIAL_TOPICS: readonly GuidedLearningTopic[] =
  RAW_LANGUAGE_ESSENTIAL_TOPICS.map((topic, index) => {
    const topicAuthoring = ESSENTIALS_AUTHORING[topic.id];
    if (!topicAuthoring) {
      throw new Error(`Missing guided-learning authoring for ${topic.id}.`);
    }
    const previousTopic = RAW_LANGUAGE_ESSENTIAL_TOPICS[index - 1];
    const prerequisites =
      previousTopic?.languageCode === topic.languageCode
        ? previousTopic.requirements.slice(-2).map((requirement) => requirement.id)
        : [];
    const resolved = resolveGuidedLearningTopicEvidence({
      ...topic,
      levelLabel: proficiencyDefinition(topic.levelId).title,
      prerequisites,
      requirements: topic.requirements.map((requirement) => {
        const requirementAuthoring = topicAuthoring[requirement.id];
        if (!requirementAuthoring) {
          throw new Error(`Missing guided-learning authoring for ${requirement.id}.`);
        }
        return { ...requirement, ...requirementAuthoring };
      }),
    });
    return assertValidGuidedLearningTopic(resolved);
  });

const ALL_ESSENTIAL_REQUIREMENT_IDS = new Set(
  LANGUAGE_ESSENTIAL_TOPICS.flatMap((topic) =>
    topic.requirements.map((requirement) => requirement.id),
  ),
);
for (const topic of LANGUAGE_ESSENTIAL_TOPICS) {
  if (topic.prerequisites.some((id) => !ALL_ESSENTIAL_REQUIREMENT_IDS.has(id))) {
    throw new Error(`Unknown prerequisite in guided-learning topic ${topic.id}.`);
  }
}

export function findLanguageEssentialTopic(id: string) {
  return LANGUAGE_ESSENTIAL_TOPICS.find((topic) => topic.id === id);
}

export function languageEssentialTopics(
  languageCode: GuidedLearningTopic["languageCode"],
  maximumLevel: number,
) {
  return LANGUAGE_ESSENTIAL_TOPICS.filter(
    (topic) =>
      topic.languageCode === languageCode &&
      topic.levelId <= learningContentLevel(maximumLevel),
  );
}
