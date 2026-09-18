import authoring from "./essentials-authoring.generated.json";
import {
  assertValidGuidedLearningTopic,
  resolveGuidedLearningTopicEvidence,
  type GuidedLearningTopic,
  type GuidedLearningTopicSeed,
} from "./topic";

const RAW_LANGUAGE_ESSENTIAL_TOPICS = [
  {
    id: "it.a1.sounds-and-spelling",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 1,
    levelLabel: "Beginner 1",
    cefr: "A1",
    title: "Sounds and spelling",
    outcome: "Read and repeat familiar words intelligibly.",
    familyId: null,
    requirements: [
      {
        id: "it.a1.sounds-and-spelling.r1",
        outcome: "Pure vowels",
        focus: ["Pure vowels"],
        acceptableEvidence:
          "The learner understands or produces pure vowels in a new, meaningful example.",
      },
      {
        id: "it.a1.sounds-and-spelling.r2",
        outcome: "stress awareness",
        focus: ["stress awareness"],
        acceptableEvidence:
          "The learner understands or produces stress awareness in a new, meaningful example.",
      },
      {
        id: "it.a1.sounds-and-spelling.r3",
        outcome: "c/ch, g/gh, sc, gn, gli",
        focus: ["c/ch, g/gh, sc, gn, gli"],
        acceptableEvidence:
          "The learner understands or produces c/ch, g/gh, sc, gn, gli in a new, meaningful example.",
      },
      {
        id: "it.a1.sounds-and-spelling.r4",
        outcome: "meaningful double consonants",
        focus: ["meaningful double consonants"],
        acceptableEvidence:
          "The learner understands or produces meaningful double consonants in a new, meaningful example.",
      },
    ],
    exclude: ["Full phonetic terminology and regional accent imitation."],
    practices: [
      {
        id: "it.a1.sounds-and-spelling.practice-1",
        index: 1,
        requirementIds: [
          "it.a1.sounds-and-spelling.r1",
          "it.a1.sounds-and-spelling.r2",
          "it.a1.sounds-and-spelling.r3",
          "it.a1.sounds-and-spelling.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.a1.sounds-and-spelling.practice-2",
        index: 2,
        requirementIds: [
          "it.a1.sounds-and-spelling.r1",
          "it.a1.sounds-and-spelling.r2",
          "it.a1.sounds-and-spelling.r3",
          "it.a1.sounds-and-spelling.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.a1.nouns-and-articles",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 1,
    levelLabel: "Beginner 1",
    cefr: "A1",
    title: "Nouns and articles",
    outcome: "Name common things with the right basic article.",
    familyId: null,
    requirements: [
      {
        id: "it.a1.nouns-and-articles.r1",
        outcome: "Gender",
        focus: ["Gender"],
        acceptableEvidence:
          "The learner understands or produces gender in a new, meaningful example.",
      },
      {
        id: "it.a1.nouns-and-articles.r2",
        outcome: "il/la/un/una",
        focus: ["il/la/un/una"],
        acceptableEvidence:
          "The learner understands or produces il/la/un/una in a new, meaningful example.",
      },
      {
        id: "it.a1.nouns-and-articles.r3",
        outcome: "introduce lo/l' as high-frequency forms",
        focus: ["introduce lo/l' as high-frequency forms"],
        acceptableEvidence:
          "The learner understands or produces introduce lo/l' as high-frequency forms in a new, meaningful example.",
      },
      {
        id: "it.a1.nouns-and-articles.r4",
        outcome: "noun endings as clues, not laws",
        focus: ["noun endings as clues, not laws"],
        acceptableEvidence:
          "The learner understands or produces noun endings as clues, not laws in a new, meaningful example.",
      },
    ],
    exclude: ["Long exception lists."],
    practices: [
      {
        id: "it.a1.nouns-and-articles.practice-1",
        index: 1,
        requirementIds: [
          "it.a1.nouns-and-articles.r1",
          "it.a1.nouns-and-articles.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.a1.nouns-and-articles.practice-2",
        index: 2,
        requirementIds: [
          "it.a1.nouns-and-articles.r2",
          "it.a1.nouns-and-articles.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.a1.nouns-and-articles.practice-3",
        index: 3,
        requirementIds: [
          "it.a1.nouns-and-articles.r1",
          "it.a1.nouns-and-articles.r2",
          "it.a1.nouns-and-articles.r3",
          "it.a1.nouns-and-articles.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.a1.one-and-more-than-one",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 1,
    levelLabel: "Beginner 1",
    cefr: "A1",
    title: "One and more than one",
    outcome: "Talk about one or several familiar things.",
    familyId: null,
    requirements: [
      {
        id: "it.a1.one-and-more-than-one.r1",
        outcome: "-o/-i, -a/-e, -e/-i",
        focus: ["-o/-i, -a/-e, -e/-i"],
        acceptableEvidence:
          "The learner understands or produces -o/-i, -a/-e, -e/-i in a new, meaningful example.",
      },
      {
        id: "it.a1.one-and-more-than-one.r2",
        outcome: "article agreement",
        focus: ["article agreement"],
        acceptableEvidence:
          "The learner understands or produces article agreement in a new, meaningful example.",
      },
      {
        id: "it.a1.one-and-more-than-one.r3",
        outcome: "common irregular plurals only as encountered",
        focus: ["common irregular plurals only as encountered"],
        acceptableEvidence:
          "The learner understands or produces common irregular plurals only as encountered in a new, meaningful example.",
      },
    ],
    exclude: ["Rare and learned plurals."],
    practices: [
      {
        id: "it.a1.one-and-more-than-one.practice-1",
        index: 1,
        requirementIds: [
          "it.a1.one-and-more-than-one.r1",
          "it.a1.one-and-more-than-one.r2",
          "it.a1.one-and-more-than-one.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.a1.one-and-more-than-one.practice-2",
        index: 2,
        requirementIds: [
          "it.a1.one-and-more-than-one.r1",
          "it.a1.one-and-more-than-one.r2",
          "it.a1.one-and-more-than-one.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.a1.essere-avere-and-c",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 1,
    levelLabel: "Beginner 1",
    cefr: "A1",
    title: "Essere, avere, and c'è",
    outcome: "Say who someone is, what they have, and what is present.",
    familyId: null,
    requirements: [
      {
        id: "it.a1.essere-avere-and-c.r1",
        outcome: "Present of essere and avere",
        focus: ["Present of essere and avere"],
        acceptableEvidence:
          "The learner understands or produces present of essere and avere in a new, meaningful example.",
      },
      {
        id: "it.a1.essere-avere-and-c.r2",
        outcome: "c'è/ci sono",
        focus: ["c'è/ci sono"],
        acceptableEvidence:
          "The learner understands or produces c'è/ci sono in a new, meaningful example.",
      },
      {
        id: "it.a1.essere-avere-and-c.r3",
        outcome: "subject pronouns may be omitted",
        focus: ["subject pronouns may be omitted"],
        acceptableEvidence:
          "The learner understands or produces subject pronouns may be omitted in a new, meaningful example.",
      },
    ],
    exclude: ["Exhaustive contrast with stare."],
    practices: [
      {
        id: "it.a1.essere-avere-and-c.practice-1",
        index: 1,
        requirementIds: [
          "it.a1.essere-avere-and-c.r1",
          "it.a1.essere-avere-and-c.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.a1.essere-avere-and-c.practice-2",
        index: 2,
        requirementIds: ["it.a1.essere-avere-and-c.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.a1.essere-avere-and-c.practice-3",
        index: 3,
        requirementIds: [
          "it.a1.essere-avere-and-c.r1",
          "it.a1.essere-avere-and-c.r2",
          "it.a1.essere-avere-and-c.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.a1.everyday-actions",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 1,
    levelLabel: "Beginner 1",
    cefr: "A1",
    title: "Everyday actions",
    outcome: "Describe routine actions and immediate wants.",
    familyId: null,
    requirements: [
      {
        id: "it.a1.everyday-actions.r1",
        outcome: "Present of regular verbs",
        focus: ["Present of regular verbs"],
        acceptableEvidence:
          "The learner understands or produces present of regular verbs in a new, meaningful example.",
      },
      {
        id: "it.a1.everyday-actions.r2",
        outcome:
          "high-frequency irregulars such as fare, andare, venire, volere, potere, dovere",
        focus: [
          "high-frequency irregulars such as fare, andare, venire, volere, potere, dovere",
        ],
        acceptableEvidence:
          "The learner understands or produces high-frequency irregulars such as fare, andare, venire, volere, potere, dovere in a new, meaningful example.",
      },
      {
        id: "it.a1.everyday-actions.r3",
        outcome:
          "Use the chapter language to describe routine actions and immediate wants.",
        focus: [
          "Use the chapter language to describe routine actions and immediate wants.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to describe routine actions and immediate wants. in a new, meaningful example.",
      },
      {
        id: "it.a1.everyday-actions.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Full conjugation classes as memorized tables."],
    practices: [
      {
        id: "it.a1.everyday-actions.practice-1",
        index: 1,
        requirementIds: [
          "it.a1.everyday-actions.r1",
          "it.a1.everyday-actions.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.a1.everyday-actions.practice-2",
        index: 2,
        requirementIds: [
          "it.a1.everyday-actions.r2",
          "it.a1.everyday-actions.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.a1.everyday-actions.practice-3",
        index: 3,
        requirementIds: [
          "it.a1.everyday-actions.r1",
          "it.a1.everyday-actions.r2",
          "it.a1.everyday-actions.r3",
          "it.a1.everyday-actions.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.a1.ask-and-say-no",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 1,
    levelLabel: "Beginner 1",
    cefr: "A1",
    title: "Ask and say no",
    outcome: "Ask basic questions and negate a statement.",
    familyId: null,
    requirements: [
      {
        id: "it.a1.ask-and-say-no.r1",
        outcome: "Intonation",
        focus: ["Intonation"],
        acceptableEvidence:
          "The learner understands or produces intonation in a new, meaningful example.",
      },
      {
        id: "it.a1.ask-and-say-no.r2",
        outcome: "question words",
        focus: ["question words"],
        acceptableEvidence:
          "The learner understands or produces question words in a new, meaningful example.",
      },
      {
        id: "it.a1.ask-and-say-no.r3",
        outcome: "non before the verb",
        focus: ["non before the verb"],
        acceptableEvidence:
          "The learner understands or produces non before the verb in a new, meaningful example.",
      },
      {
        id: "it.a1.ask-and-say-no.r4",
        outcome: "useful question frames",
        focus: ["useful question frames"],
        acceptableEvidence:
          "The learner understands or produces useful question frames in a new, meaningful example.",
      },
    ],
    exclude: ["Formal inversion models imported from other languages."],
    practices: [
      {
        id: "it.a1.ask-and-say-no.practice-1",
        index: 1,
        requirementIds: [
          "it.a1.ask-and-say-no.r1",
          "it.a1.ask-and-say-no.r2",
          "it.a1.ask-and-say-no.r3",
          "it.a1.ask-and-say-no.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.a1.ask-and-say-no.practice-2",
        index: 2,
        requirementIds: [
          "it.a1.ask-and-say-no.r1",
          "it.a1.ask-and-say-no.r2",
          "it.a1.ask-and-say-no.r3",
          "it.a1.ask-and-say-no.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.a1.people-and-things",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 1,
    levelLabel: "Beginner 1",
    cefr: "A1",
    title: "People and things",
    outcome: "Give a short useful description.",
    familyId: null,
    requirements: [
      {
        id: "it.a1.people-and-things.r1",
        outcome: "Adjective gender/number agreement",
        focus: ["Adjective gender/number agreement"],
        acceptableEvidence:
          "The learner understands or produces adjective gender/number agreement in a new, meaningful example.",
      },
      {
        id: "it.a1.people-and-things.r2",
        outcome: "common placement after the noun",
        focus: ["common placement after the noun"],
        acceptableEvidence:
          "The learner understands or produces common placement after the noun in a new, meaningful example.",
      },
      {
        id: "it.a1.people-and-things.r3",
        outcome: "possessives in basic family contexts",
        focus: ["possessives in basic family contexts"],
        acceptableEvidence:
          "The learner understands or produces possessives in basic family contexts in a new, meaningful example.",
      },
    ],
    exclude: ["Stylistic adjective placement nuance."],
    practices: [
      {
        id: "it.a1.people-and-things.practice-1",
        index: 1,
        requirementIds: [
          "it.a1.people-and-things.r1",
          "it.a1.people-and-things.r2",
          "it.a1.people-and-things.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.a1.people-and-things.practice-2",
        index: 2,
        requirementIds: [
          "it.a1.people-and-things.r1",
          "it.a1.people-and-things.r2",
          "it.a1.people-and-things.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.a1.likes-and-needs",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 1,
    levelLabel: "Beginner 1",
    cefr: "A1",
    title: "Likes and needs",
    outcome: "Say what you like, need, and feel like doing.",
    familyId: null,
    requirements: [
      {
        id: "it.a1.likes-and-needs.r1",
        outcome: "piacere as mi piace/piacciono",
        focus: ["piacere as mi piace/piacciono"],
        acceptableEvidence:
          "The learner understands or produces piacere as mi piace/piacciono in a new, meaningful example.",
      },
      {
        id: "it.a1.likes-and-needs.r2",
        outcome: "mi serve",
        focus: ["mi serve"],
        acceptableEvidence:
          "The learner understands or produces mi serve in a new, meaningful example.",
      },
      {
        id: "it.a1.likes-and-needs.r3",
        outcome: "infinitive complements",
        focus: ["infinitive complements"],
        acceptableEvidence:
          "The learner understands or produces infinitive complements in a new, meaningful example.",
      },
    ],
    exclude: ["Full indirect-pronoun paradigm."],
    practices: [
      {
        id: "it.a1.likes-and-needs.practice-1",
        index: 1,
        requirementIds: [
          "it.a1.likes-and-needs.r1",
          "it.a1.likes-and-needs.r2",
          "it.a1.likes-and-needs.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.a1.likes-and-needs.practice-2",
        index: 2,
        requirementIds: [
          "it.a1.likes-and-needs.r1",
          "it.a1.likes-and-needs.r2",
          "it.a1.likes-and-needs.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.a1.numbers-prices-and-amounts",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 1,
    levelLabel: "Beginner 1",
    cefr: "A1",
    title: "Numbers, prices, and amounts",
    outcome: "Understand and say common prices and quantities.",
    familyId: null,
    requirements: [
      {
        id: "it.a1.numbers-prices-and-amounts.r1",
        outcome:
          "0-100, euro/cent, grams/kilos/litres, un po' di, quanto/a/i/e",
        focus: [
          "0-100, euro/cent, grams/kilos/litres, un po' di, quanto/a/i/e",
        ],
        acceptableEvidence:
          "The learner understands or produces 0-100, euro/cent, grams/kilos/litres, un po' di, quanto/a/i/e in a new, meaningful example.",
      },
      {
        id: "it.a1.numbers-prices-and-amounts.r2",
        outcome:
          "Use the chapter language to understand and say common prices and quantities.",
        focus: [
          "Use the chapter language to understand and say common prices and quantities.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to understand and say common prices and quantities. in a new, meaningful example.",
      },
      {
        id: "it.a1.numbers-prices-and-amounts.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Large-number edge cases and fractions."],
    practices: [
      {
        id: "it.a1.numbers-prices-and-amounts.practice-1",
        index: 1,
        requirementIds: [
          "it.a1.numbers-prices-and-amounts.r1",
          "it.a1.numbers-prices-and-amounts.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.a1.numbers-prices-and-amounts.practice-2",
        index: 2,
        requirementIds: ["it.a1.numbers-prices-and-amounts.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.a1.numbers-prices-and-amounts.practice-3",
        index: 3,
        requirementIds: [
          "it.a1.numbers-prices-and-amounts.r1",
          "it.a1.numbers-prices-and-amounts.r2",
          "it.a1.numbers-prices-and-amounts.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.a1.time-and-dates",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 1,
    levelLabel: "Beginner 1",
    cefr: "A1",
    title: "Time and dates",
    outcome: "Arrange a simple time and give a date.",
    familyId: null,
    requirements: [
      {
        id: "it.a1.time-and-dates.r1",
        outcome:
          "Che ore sono?, alle, days, months, cardinal dates, oggi/domani/ieri",
        focus: [
          "Che ore sono?, alle, days, months, cardinal dates, oggi/domani/ieri",
        ],
        acceptableEvidence:
          "The learner understands or produces che ore sono?, alle, days, months, cardinal dates, oggi/domani/ieri in a new, meaningful example.",
      },
      {
        id: "it.a1.time-and-dates.r2",
        outcome:
          "Use the chapter language to arrange a simple time and give a date.",
        focus: [
          "Use the chapter language to arrange a simple time and give a date.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to arrange a simple time and give a date. in a new, meaningful example.",
      },
      {
        id: "it.a1.time-and-dates.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Formal date conventions beyond likely use."],
    practices: [
      {
        id: "it.a1.time-and-dates.practice-1",
        index: 1,
        requirementIds: [
          "it.a1.time-and-dates.r1",
          "it.a1.time-and-dates.r2",
          "it.a1.time-and-dates.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.a1.time-and-dates.practice-2",
        index: 2,
        requirementIds: [
          "it.a1.time-and-dates.r1",
          "it.a1.time-and-dates.r2",
          "it.a1.time-and-dates.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.a2.completed-events",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 2,
    levelLabel: "Beginner 2",
    cefr: "A2",
    title: "Completed events",
    outcome: "Say what happened in a simple sequence.",
    familyId: null,
    requirements: [
      {
        id: "it.a2.completed-events.r1",
        outcome: "passato prossimo",
        focus: ["passato prossimo"],
        acceptableEvidence:
          "The learner understands or produces passato prossimo in a new, meaningful example.",
      },
      {
        id: "it.a2.completed-events.r2",
        outcome: "choosing avere/essere",
        focus: ["choosing avere/essere"],
        acceptableEvidence:
          "The learner understands or produces choosing avere/essere in a new, meaningful example.",
      },
      {
        id: "it.a2.completed-events.r3",
        outcome: "participle agreement with essere",
        focus: ["participle agreement with essere"],
        acceptableEvidence:
          "The learner understands or produces participle agreement with essere in a new, meaningful example.",
      },
      {
        id: "it.a2.completed-events.r4",
        outcome: "frequent irregular participles",
        focus: ["frequent irregular participles"],
        acceptableEvidence:
          "The learner understands or produces frequent irregular participles in a new, meaningful example.",
      },
    ],
    exclude: ["Full clitic-participle agreement."],
    practices: [
      {
        id: "it.a2.completed-events.practice-1",
        index: 1,
        requirementIds: [
          "it.a2.completed-events.r1",
          "it.a2.completed-events.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.a2.completed-events.practice-2",
        index: 2,
        requirementIds: ["it.a2.completed-events.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.a2.completed-events.practice-3",
        index: 3,
        requirementIds: ["it.a2.completed-events.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.a2.completed-events.practice-4",
        index: 4,
        requirementIds: [
          "it.a2.completed-events.r1",
          "it.a2.completed-events.r2",
          "it.a2.completed-events.r3",
          "it.a2.completed-events.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.a2.background-and-routine-in-the-past",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 2,
    levelLabel: "Beginner 2",
    cefr: "A2",
    title: "Background and routine in the past",
    outcome: "Describe how things were or used to happen.",
    familyId: null,
    requirements: [
      {
        id: "it.a2.background-and-routine-in-the-past.r1",
        outcome: "imperfetto for background, states, and habit",
        focus: ["imperfetto for background, states, and habit"],
        acceptableEvidence:
          "The learner understands or produces imperfetto for background, states, and habit in a new, meaningful example.",
      },
      {
        id: "it.a2.background-and-routine-in-the-past.r2",
        outcome: "first contrast with completed events",
        focus: ["first contrast with completed events"],
        acceptableEvidence:
          "The learner understands or produces first contrast with completed events in a new, meaningful example.",
      },
      {
        id: "it.a2.background-and-routine-in-the-past.r3",
        outcome:
          "Use the chapter language to describe how things were or used to happen.",
        focus: [
          "Use the chapter language to describe how things were or used to happen.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to describe how things were or used to happen. in a new, meaningful example.",
      },
      {
        id: "it.a2.background-and-routine-in-the-past.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Literary tense taxonomy."],
    practices: [
      {
        id: "it.a2.background-and-routine-in-the-past.practice-1",
        index: 1,
        requirementIds: [
          "it.a2.background-and-routine-in-the-past.r1",
          "it.a2.background-and-routine-in-the-past.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.a2.background-and-routine-in-the-past.practice-2",
        index: 2,
        requirementIds: [
          "it.a2.background-and-routine-in-the-past.r2",
          "it.a2.background-and-routine-in-the-past.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.a2.background-and-routine-in-the-past.practice-3",
        index: 3,
        requirementIds: [
          "it.a2.background-and-routine-in-the-past.r1",
          "it.a2.background-and-routine-in-the-past.r2",
          "it.a2.background-and-routine-in-the-past.r3",
          "it.a2.background-and-routine-in-the-past.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.a2.reflexive-daily-life",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 2,
    levelLabel: "Beginner 2",
    cefr: "A2",
    title: "Reflexive daily life",
    outcome: "Talk about routines and reciprocal actions.",
    familyId: null,
    requirements: [
      {
        id: "it.a2.reflexive-daily-life.r1",
        outcome: "Reflexive verbs",
        focus: ["Reflexive verbs"],
        acceptableEvidence:
          "The learner understands or produces reflexive verbs in a new, meaningful example.",
      },
      {
        id: "it.a2.reflexive-daily-life.r2",
        outcome: "clitic position in the present and passato prossimo",
        focus: ["clitic position in the present and passato prossimo"],
        acceptableEvidence:
          "The learner understands or produces clitic position in the present and passato prossimo in a new, meaningful example.",
      },
      {
        id: "it.a2.reflexive-daily-life.r3",
        outcome: "ci vediamo",
        focus: ["ci vediamo"],
        acceptableEvidence:
          "The learner understands or produces ci vediamo in a new, meaningful example.",
      },
    ],
    exclude: ["Combined clitics."],
    practices: [
      {
        id: "it.a2.reflexive-daily-life.practice-1",
        index: 1,
        requirementIds: [
          "it.a2.reflexive-daily-life.r1",
          "it.a2.reflexive-daily-life.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.a2.reflexive-daily-life.practice-2",
        index: 2,
        requirementIds: ["it.a2.reflexive-daily-life.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.a2.reflexive-daily-life.practice-3",
        index: 3,
        requirementIds: [
          "it.a2.reflexive-daily-life.r1",
          "it.a2.reflexive-daily-life.r2",
          "it.a2.reflexive-daily-life.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.a2.objects-without-repetition",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 2,
    levelLabel: "Beginner 2",
    cefr: "A2",
    title: "Objects without repetition",
    outcome: "Refer back to people and things.",
    familyId: null,
    requirements: [
      {
        id: "it.a2.objects-without-repetition.r1",
        outcome: "Direct object pronouns lo/la/li/le",
        focus: ["Direct object pronouns lo/la/li/le"],
        acceptableEvidence:
          "The learner understands or produces direct object pronouns lo/la/li/le in a new, meaningful example.",
      },
      {
        id: "it.a2.objects-without-repetition.r2",
        outcome: "placement before finite verbs and attached to infinitives",
        focus: ["placement before finite verbs and attached to infinitives"],
        acceptableEvidence:
          "The learner understands or produces placement before finite verbs and attached to infinitives in a new, meaningful example.",
      },
      {
        id: "it.a2.objects-without-repetition.r3",
        outcome: "Use the chapter language to refer back to people and things.",
        focus: ["Use the chapter language to refer back to people and things."],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to refer back to people and things. in a new, meaningful example.",
      },
      {
        id: "it.a2.objects-without-repetition.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Formal agreement rules beyond frequent speech."],
    practices: [
      {
        id: "it.a2.objects-without-repetition.practice-1",
        index: 1,
        requirementIds: [
          "it.a2.objects-without-repetition.r1",
          "it.a2.objects-without-repetition.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.a2.objects-without-repetition.practice-2",
        index: 2,
        requirementIds: [
          "it.a2.objects-without-repetition.r2",
          "it.a2.objects-without-repetition.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.a2.objects-without-repetition.practice-3",
        index: 3,
        requirementIds: [
          "it.a2.objects-without-repetition.r1",
          "it.a2.objects-without-repetition.r2",
          "it.a2.objects-without-repetition.r3",
          "it.a2.objects-without-repetition.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.a2.give-and-tell-someone",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 2,
    levelLabel: "Beginner 2",
    cefr: "A2",
    title: "Give and tell someone",
    outcome: "Say to whom something is given or said.",
    familyId: null,
    requirements: [
      {
        id: "it.a2.give-and-tell-someone.r1",
        outcome: "Indirect pronouns mi/ti/gli/le/ci/vi",
        focus: ["Indirect pronouns mi/ti/gli/le/ci/vi"],
        acceptableEvidence:
          "The learner understands or produces indirect pronouns mi/ti/gli/le/ci/vi in a new, meaningful example.",
      },
      {
        id: "it.a2.give-and-tell-someone.r2",
        outcome: "common verbs dire, dare, chiedere",
        focus: ["common verbs dire, dare, chiedere"],
        acceptableEvidence:
          "The learner understands or produces common verbs dire, dare, chiedere in a new, meaningful example.",
      },
      {
        id: "it.a2.give-and-tell-someone.r3",
        outcome:
          "Use the chapter language to say to whom something is given or said.",
        focus: [
          "Use the chapter language to say to whom something is given or said.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to say to whom something is given or said. in a new, meaningful example.",
      },
      {
        id: "it.a2.give-and-tell-someone.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Combined pronoun clusters."],
    practices: [
      {
        id: "it.a2.give-and-tell-someone.practice-1",
        index: 1,
        requirementIds: [
          "it.a2.give-and-tell-someone.r1",
          "it.a2.give-and-tell-someone.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.a2.give-and-tell-someone.practice-2",
        index: 2,
        requirementIds: [
          "it.a2.give-and-tell-someone.r2",
          "it.a2.give-and-tell-someone.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.a2.give-and-tell-someone.practice-3",
        index: 3,
        requirementIds: [
          "it.a2.give-and-tell-someone.r1",
          "it.a2.give-and-tell-someone.r2",
          "it.a2.give-and-tell-someone.r3",
          "it.a2.give-and-tell-someone.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.a2.places-and-movement",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 2,
    levelLabel: "Beginner 2",
    cefr: "A2",
    title: "Places and movement",
    outcome: "Explain where you are and where you are going.",
    familyId: null,
    requirements: [
      {
        id: "it.a2.places-and-movement.r1",
        outcome: "Simple and articulated prepositions",
        focus: ["Simple and articulated prepositions"],
        acceptableEvidence:
          "The learner understands or produces simple and articulated prepositions in a new, meaningful example.",
      },
      {
        id: "it.a2.places-and-movement.r2",
        outcome: "a/in/da",
        focus: ["a/in/da"],
        acceptableEvidence:
          "The learner understands or produces a/in/da in a new, meaningful example.",
      },
      {
        id: "it.a2.places-and-movement.r3",
        outcome: "country/city patterns",
        focus: ["country/city patterns"],
        acceptableEvidence:
          "The learner understands or produces country/city patterns in a new, meaningful example.",
      },
      {
        id: "it.a2.places-and-movement.r4",
        outcome: "esserci",
        focus: ["esserci"],
        acceptableEvidence:
          "The learner understands or produces esserci in a new, meaningful example.",
      },
    ],
    exclude: ["Attempting one universal preposition rule."],
    practices: [
      {
        id: "it.a2.places-and-movement.practice-1",
        index: 1,
        requirementIds: [
          "it.a2.places-and-movement.r1",
          "it.a2.places-and-movement.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.a2.places-and-movement.practice-2",
        index: 2,
        requirementIds: [
          "it.a2.places-and-movement.r2",
          "it.a2.places-and-movement.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.a2.places-and-movement.practice-3",
        index: 3,
        requirementIds: [
          "it.a2.places-and-movement.r1",
          "it.a2.places-and-movement.r2",
          "it.a2.places-and-movement.r3",
          "it.a2.places-and-movement.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.a2.ask-tell-and-suggest",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 2,
    levelLabel: "Beginner 2",
    cefr: "A2",
    title: "Ask, tell, and suggest",
    outcome: "Handle simple practical instructions.",
    familyId: null,
    requirements: [
      {
        id: "it.a2.ask-tell-and-suggest.r1",
        outcome: "Informal imperative",
        focus: ["Informal imperative"],
        acceptableEvidence:
          "The learner understands or produces informal imperative in a new, meaningful example.",
      },
      {
        id: "it.a2.ask-tell-and-suggest.r2",
        outcome: "negative non + infinitive",
        focus: ["negative non + infinitive"],
        acceptableEvidence:
          "The learner understands or produces negative non + infinitive in a new, meaningful example.",
      },
      {
        id: "it.a2.ask-tell-and-suggest.r3",
        outcome: "polite chunks with può/potrebbe",
        focus: ["polite chunks with può/potrebbe"],
        acceptableEvidence:
          "The learner understands or produces polite chunks with può/potrebbe in a new, meaningful example.",
      },
    ],
    exclude: ["Full formal imperative paradigm."],
    practices: [
      {
        id: "it.a2.ask-tell-and-suggest.practice-1",
        index: 1,
        requirementIds: [
          "it.a2.ask-tell-and-suggest.r1",
          "it.a2.ask-tell-and-suggest.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.a2.ask-tell-and-suggest.practice-2",
        index: 2,
        requirementIds: ["it.a2.ask-tell-and-suggest.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.a2.ask-tell-and-suggest.practice-3",
        index: 3,
        requirementIds: [
          "it.a2.ask-tell-and-suggest.r1",
          "it.a2.ask-tell-and-suggest.r2",
          "it.a2.ask-tell-and-suggest.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.a2.future-plans",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 2,
    levelLabel: "Beginner 2",
    cefr: "A2",
    title: "Future plans",
    outcome: "State intentions, predictions, and arrangements.",
    familyId: null,
    requirements: [
      {
        id: "it.a2.future-plans.r1",
        outcome: "Present for fixed plans",
        focus: ["Present for fixed plans"],
        acceptableEvidence:
          "The learner understands or produces present for fixed plans in a new, meaningful example.",
      },
      {
        id: "it.a2.future-plans.r2",
        outcome: "simple future for prediction and intention",
        focus: ["simple future for prediction and intention"],
        acceptableEvidence:
          "The learner understands or produces simple future for prediction and intention in a new, meaningful example.",
      },
      {
        id: "it.a2.future-plans.r3",
        outcome: "common irregular stems",
        focus: ["common irregular stems"],
        acceptableEvidence:
          "The learner understands or produces common irregular stems in a new, meaningful example.",
      },
    ],
    exclude: ["Fine pragmatic taxonomy of future forms."],
    practices: [
      {
        id: "it.a2.future-plans.practice-1",
        index: 1,
        requirementIds: ["it.a2.future-plans.r1", "it.a2.future-plans.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.a2.future-plans.practice-2",
        index: 2,
        requirementIds: ["it.a2.future-plans.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.a2.future-plans.practice-3",
        index: 3,
        requirementIds: [
          "it.a2.future-plans.r1",
          "it.a2.future-plans.r2",
          "it.a2.future-plans.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.a2.compare-and-choose",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 2,
    levelLabel: "Beginner 2",
    cefr: "A2",
    title: "Compare and choose",
    outcome: "Compare people, objects, and experiences.",
    familyId: null,
    requirements: [
      {
        id: "it.a2.compare-and-choose.r1",
        outcome: "più/meno ..",
        focus: ["più/meno .."],
        acceptableEvidence:
          "The learner understands or produces più/meno .. in a new, meaningful example.",
      },
      {
        id: "it.a2.compare-and-choose.r2",
        outcome: "di/che, come, superlative, meglio/peggio",
        focus: ["di/che, come, superlative, meglio/peggio"],
        acceptableEvidence:
          "The learner understands or produces di/che, come, superlative, meglio/peggio in a new, meaningful example.",
      },
      {
        id: "it.a2.compare-and-choose.r3",
        outcome:
          "Use the chapter language to compare people, objects, and experiences.",
        focus: [
          "Use the chapter language to compare people, objects, and experiences.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to compare people, objects, and experiences. in a new, meaningful example.",
      },
      {
        id: "it.a2.compare-and-choose.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Rare irregular comparatives."],
    practices: [
      {
        id: "it.a2.compare-and-choose.practice-1",
        index: 1,
        requirementIds: [
          "it.a2.compare-and-choose.r1",
          "it.a2.compare-and-choose.r2",
          "it.a2.compare-and-choose.r3",
          "it.a2.compare-and-choose.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.a2.compare-and-choose.practice-2",
        index: 2,
        requirementIds: [
          "it.a2.compare-and-choose.r1",
          "it.a2.compare-and-choose.r2",
          "it.a2.compare-and-choose.r3",
          "it.a2.compare-and-choose.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.a2.ci-and-ne-in-daily-speech",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 2,
    levelLabel: "Beginner 2",
    cefr: "A2",
    title: "Ci and ne in daily speech",
    outcome: "Use two high-frequency particles without freezing.",
    familyId: null,
    requirements: [
      {
        id: "it.a2.ci-and-ne-in-daily-speech.r1",
        outcome: "ci for there/about it",
        focus: ["ci for there/about it"],
        acceptableEvidence:
          "The learner understands or produces ci for there/about it in a new, meaningful example.",
      },
      {
        id: "it.a2.ci-and-ne-in-daily-speech.r2",
        outcome: "ne for of it/of them and quantities",
        focus: ["ne for of it/of them and quantities"],
        acceptableEvidence:
          "The learner understands or produces ne for of it/of them and quantities in a new, meaningful example.",
      },
      {
        id: "it.a2.ci-and-ne-in-daily-speech.r3",
        outcome: "teach in reusable chunks",
        focus: ["teach in reusable chunks"],
        acceptableEvidence:
          "The learner understands or produces teach in reusable chunks in a new, meaningful example.",
      },
    ],
    exclude: ["Every idiomatic and lexicalized use."],
    practices: [
      {
        id: "it.a2.ci-and-ne-in-daily-speech.practice-1",
        index: 1,
        requirementIds: [
          "it.a2.ci-and-ne-in-daily-speech.r1",
          "it.a2.ci-and-ne-in-daily-speech.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.a2.ci-and-ne-in-daily-speech.practice-2",
        index: 2,
        requirementIds: ["it.a2.ci-and-ne-in-daily-speech.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.a2.ci-and-ne-in-daily-speech.practice-3",
        index: 3,
        requirementIds: [
          "it.a2.ci-and-ne-in-daily-speech.r1",
          "it.a2.ci-and-ne-in-daily-speech.r2",
          "it.a2.ci-and-ne-in-daily-speech.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.b1.tell-a-coherent-past-story",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 3,
    levelLabel: "Intermediate 1",
    cefr: "B1",
    title: "Tell a coherent past story",
    outcome: "Move between scene, event, and earlier event.",
    familyId: null,
    requirements: [
      {
        id: "it.b1.tell-a-coherent-past-story.r1",
        outcome: "imperfetto vs passato prossimo",
        focus: ["imperfetto vs passato prossimo"],
        acceptableEvidence:
          "The learner understands or produces imperfetto vs passato prossimo in a new, meaningful example.",
      },
      {
        id: "it.b1.tell-a-coherent-past-story.r2",
        outcome: "introduce trapassato prossimo",
        focus: ["introduce trapassato prossimo"],
        acceptableEvidence:
          "The learner understands or produces introduce trapassato prossimo in a new, meaningful example.",
      },
      {
        id: "it.b1.tell-a-coherent-past-story.r3",
        outcome: "temporal connectors",
        focus: ["temporal connectors"],
        acceptableEvidence:
          "The learner understands or produces temporal connectors in a new, meaningful example.",
      },
    ],
    exclude: ["passato remoto production unless personally relevant."],
    practices: [
      {
        id: "it.b1.tell-a-coherent-past-story.practice-1",
        index: 1,
        requirementIds: ["it.b1.tell-a-coherent-past-story.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b1.tell-a-coherent-past-story.practice-2",
        index: 2,
        requirementIds: ["it.b1.tell-a-coherent-past-story.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b1.tell-a-coherent-past-story.practice-3",
        index: 3,
        requirementIds: ["it.b1.tell-a-coherent-past-story.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b1.tell-a-coherent-past-story.practice-4",
        index: 4,
        requirementIds: [
          "it.b1.tell-a-coherent-past-story.r1",
          "it.b1.tell-a-coherent-past-story.r2",
          "it.b1.tell-a-coherent-past-story.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.b1.make-polite-and-imagined-choices",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 3,
    levelLabel: "Intermediate 1",
    cefr: "B1",
    title: "Make polite and imagined choices",
    outcome: "Ask politely and discuss a possible situation.",
    familyId: null,
    requirements: [
      {
        id: "it.b1.make-polite-and-imagined-choices.r1",
        outcome: "Present conditional",
        focus: ["Present conditional"],
        acceptableEvidence:
          "The learner understands or produces present conditional in a new, meaningful example.",
      },
      {
        id: "it.b1.make-polite-and-imagined-choices.r2",
        outcome: "vorrei, potrei, dovrei",
        focus: ["vorrei, potrei, dovrei"],
        acceptableEvidence:
          "The learner understands or produces vorrei, potrei, dovrei in a new, meaningful example.",
      },
      {
        id: "it.b1.make-polite-and-imagined-choices.r3",
        outcome: "advice and softening",
        focus: ["advice and softening"],
        acceptableEvidence:
          "The learner understands or produces advice and softening in a new, meaningful example.",
      },
    ],
    exclude: ["Dense conditional-period classification."],
    practices: [
      {
        id: "it.b1.make-polite-and-imagined-choices.practice-1",
        index: 1,
        requirementIds: [
          "it.b1.make-polite-and-imagined-choices.r1",
          "it.b1.make-polite-and-imagined-choices.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b1.make-polite-and-imagined-choices.practice-2",
        index: 2,
        requirementIds: ["it.b1.make-polite-and-imagined-choices.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b1.make-polite-and-imagined-choices.practice-3",
        index: 3,
        requirementIds: [
          "it.b1.make-polite-and-imagined-choices.r1",
          "it.b1.make-polite-and-imagined-choices.r2",
          "it.b1.make-polite-and-imagined-choices.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.b1.express-opinions-and-uncertainty",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 3,
    levelLabel: "Intermediate 1",
    cefr: "B1",
    title: "Express opinions and uncertainty",
    outcome: "Mark what is believed, hoped, doubted, or necessary.",
    familyId: null,
    requirements: [
      {
        id: "it.b1.express-opinions-and-uncertainty.r1",
        outcome: "Present subjunctive after high-frequency triggers",
        focus: ["Present subjunctive after high-frequency triggers"],
        acceptableEvidence:
          "The learner understands or produces present subjunctive after high-frequency triggers in a new, meaningful example.",
      },
      {
        id: "it.b1.express-opinions-and-uncertainty.r2",
        outcome: "contrast with indicative through meaning",
        focus: ["contrast with indicative through meaning"],
        acceptableEvidence:
          "The learner understands or produces contrast with indicative through meaning in a new, meaningful example.",
      },
      {
        id: "it.b1.express-opinions-and-uncertainty.r3",
        outcome:
          "Use the chapter language to mark what is believed, hoped, doubted, or necessary.",
        focus: [
          "Use the chapter language to mark what is believed, hoped, doubted, or necessary.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to mark what is believed, hoped, doubted, or necessary. in a new, meaningful example.",
      },
      {
        id: "it.b1.express-opinions-and-uncertainty.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Exhaustive trigger lists and rare irregulars at once."],
    practices: [
      {
        id: "it.b1.express-opinions-and-uncertainty.practice-1",
        index: 1,
        requirementIds: [
          "it.b1.express-opinions-and-uncertainty.r1",
          "it.b1.express-opinions-and-uncertainty.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b1.express-opinions-and-uncertainty.practice-2",
        index: 2,
        requirementIds: ["it.b1.express-opinions-and-uncertainty.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b1.express-opinions-and-uncertainty.practice-3",
        index: 3,
        requirementIds: ["it.b1.express-opinions-and-uncertainty.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b1.express-opinions-and-uncertainty.practice-4",
        index: 4,
        requirementIds: [
          "it.b1.express-opinions-and-uncertainty.r1",
          "it.b1.express-opinions-and-uncertainty.r2",
          "it.b1.express-opinions-and-uncertainty.r3",
          "it.b1.express-opinions-and-uncertainty.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.b1.connect-sentences-naturally",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 3,
    levelLabel: "Intermediate 1",
    cefr: "B1",
    title: "Connect sentences naturally",
    outcome: "Explain cause, contrast, result, and sequence.",
    familyId: null,
    requirements: [
      {
        id: "it.b1.connect-sentences-naturally.r1",
        outcome: "perché, quindi, però, mentre, anche se, siccome",
        focus: ["perché, quindi, però, mentre, anche se, siccome"],
        acceptableEvidence:
          "The learner understands or produces perché, quindi, però, mentre, anche se, siccome in a new, meaningful example.",
      },
      {
        id: "it.b1.connect-sentences-naturally.r2",
        outcome: "punctuation and spoken chunking",
        focus: ["punctuation and spoken chunking"],
        acceptableEvidence:
          "The learner understands or produces punctuation and spoken chunking in a new, meaningful example.",
      },
      {
        id: "it.b1.connect-sentences-naturally.r3",
        outcome:
          "Use the chapter language to explain cause, contrast, result, and sequence.",
        focus: [
          "Use the chapter language to explain cause, contrast, result, and sequence.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to explain cause, contrast, result, and sequence. in a new, meaningful example.",
      },
      {
        id: "it.b1.connect-sentences-naturally.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Essay-style connector inventories."],
    practices: [
      {
        id: "it.b1.connect-sentences-naturally.practice-1",
        index: 1,
        requirementIds: [
          "it.b1.connect-sentences-naturally.r1",
          "it.b1.connect-sentences-naturally.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b1.connect-sentences-naturally.practice-2",
        index: 2,
        requirementIds: [
          "it.b1.connect-sentences-naturally.r2",
          "it.b1.connect-sentences-naturally.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b1.connect-sentences-naturally.practice-3",
        index: 3,
        requirementIds: [
          "it.b1.connect-sentences-naturally.r1",
          "it.b1.connect-sentences-naturally.r2",
          "it.b1.connect-sentences-naturally.r3",
          "it.b1.connect-sentences-naturally.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.b1.combine-pronouns",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 3,
    levelLabel: "Intermediate 1",
    cefr: "B1",
    title: "Combine pronouns",
    outcome: "Say “give it to me” and similar everyday meanings.",
    familyId: null,
    requirements: [
      {
        id: "it.b1.combine-pronouns.r1",
        outcome: "Combined clitics such as me lo, glielo",
        focus: ["Combined clitics such as me lo, glielo"],
        acceptableEvidence:
          "The learner understands or produces combined clitics such as me lo, glielo in a new, meaningful example.",
      },
      {
        id: "it.b1.combine-pronouns.r2",
        outcome: "position with infinitive and imperative",
        focus: ["position with infinitive and imperative"],
        acceptableEvidence:
          "The learner understands or produces position with infinitive and imperative in a new, meaningful example.",
      },
      {
        id: "it.b1.combine-pronouns.r3",
        outcome:
          "Use the chapter language to say “give it to me” and similar everyday meanings.",
        focus: [
          "Use the chapter language to say “give it to me” and similar everyday meanings.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to say “give it to me” and similar everyday meanings. in a new, meaningful example.",
      },
      {
        id: "it.b1.combine-pronouns.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Rare clusters without a real use case."],
    practices: [
      {
        id: "it.b1.combine-pronouns.practice-1",
        index: 1,
        requirementIds: [
          "it.b1.combine-pronouns.r1",
          "it.b1.combine-pronouns.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b1.combine-pronouns.practice-2",
        index: 2,
        requirementIds: ["it.b1.combine-pronouns.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b1.combine-pronouns.practice-3",
        index: 3,
        requirementIds: ["it.b1.combine-pronouns.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b1.combine-pronouns.practice-4",
        index: 4,
        requirementIds: [
          "it.b1.combine-pronouns.r1",
          "it.b1.combine-pronouns.r2",
          "it.b1.combine-pronouns.r3",
          "it.b1.combine-pronouns.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.b1.refer-to-people-and-things-precisely",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 3,
    levelLabel: "Intermediate 1",
    cefr: "B1",
    title: "Refer to people and things precisely",
    outcome: "Add information without starting a new sentence.",
    familyId: null,
    requirements: [
      {
        id: "it.b1.refer-to-people-and-things-precisely.r1",
        outcome: "che, cui, preposition + cui, quello che",
        focus: ["che, cui, preposition + cui, quello che"],
        acceptableEvidence:
          "The learner understands or produces che, cui, preposition + cui, quello che in a new, meaningful example.",
      },
      {
        id: "it.b1.refer-to-people-and-things-precisely.r2",
        outcome: "avoid English-style relative transfer",
        focus: ["avoid English-style relative transfer"],
        acceptableEvidence:
          "The learner understands or produces avoid english-style relative transfer in a new, meaningful example.",
      },
      {
        id: "it.b1.refer-to-people-and-things-precisely.r3",
        outcome:
          "Use the chapter language to add information without starting a new sentence.",
        focus: [
          "Use the chapter language to add information without starting a new sentence.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to add information without starting a new sentence. in a new, meaningful example.",
      },
      {
        id: "it.b1.refer-to-people-and-things-precisely.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Formal il quale beyond recognition."],
    practices: [
      {
        id: "it.b1.refer-to-people-and-things-precisely.practice-1",
        index: 1,
        requirementIds: [
          "it.b1.refer-to-people-and-things-precisely.r1",
          "it.b1.refer-to-people-and-things-precisely.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b1.refer-to-people-and-things-precisely.practice-2",
        index: 2,
        requirementIds: [
          "it.b1.refer-to-people-and-things-precisely.r2",
          "it.b1.refer-to-people-and-things-precisely.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b1.refer-to-people-and-things-precisely.practice-3",
        index: 3,
        requirementIds: [
          "it.b1.refer-to-people-and-things-precisely.r1",
          "it.b1.refer-to-people-and-things-precisely.r2",
          "it.b1.refer-to-people-and-things-precisely.r3",
          "it.b1.refer-to-people-and-things-precisely.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.b1.describe-impersonal-situations",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 3,
    levelLabel: "Intermediate 1",
    cefr: "B1",
    title: "Describe impersonal situations",
    outcome: "Say what people do, what is done, and what is needed.",
    familyId: null,
    requirements: [
      {
        id: "it.b1.describe-impersonal-situations.r1",
        outcome: "Impersonal and passive si",
        focus: ["Impersonal and passive si"],
        acceptableEvidence:
          "The learner understands or produces impersonal and passive si in a new, meaningful example.",
      },
      {
        id: "it.b1.describe-impersonal-situations.r2",
        outcome: "si deve, si può",
        focus: ["si deve, si può"],
        acceptableEvidence:
          "The learner understands or produces si deve, si può in a new, meaningful example.",
      },
      {
        id: "it.b1.describe-impersonal-situations.r3",
        outcome: "agreement where audible",
        focus: ["agreement where audible"],
        acceptableEvidence:
          "The learner understands or produces agreement where audible in a new, meaningful example.",
      },
    ],
    exclude: ["Full passive taxonomy."],
    practices: [
      {
        id: "it.b1.describe-impersonal-situations.practice-1",
        index: 1,
        requirementIds: [
          "it.b1.describe-impersonal-situations.r1",
          "it.b1.describe-impersonal-situations.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b1.describe-impersonal-situations.practice-2",
        index: 2,
        requirementIds: ["it.b1.describe-impersonal-situations.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b1.describe-impersonal-situations.practice-3",
        index: 3,
        requirementIds: [
          "it.b1.describe-impersonal-situations.r1",
          "it.b1.describe-impersonal-situations.r2",
          "it.b1.describe-impersonal-situations.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.b1.report-what-someone-said",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 3,
    levelLabel: "Intermediate 1",
    cefr: "B1",
    title: "Report what someone said",
    outcome: "Retell a message accurately enough to act.",
    familyId: null,
    requirements: [
      {
        id: "it.b1.report-what-someone-said.r1",
        outcome:
          "ha detto che, tense adjustments when necessary, reported questions and requests",
        focus: [
          "ha detto che, tense adjustments when necessary, reported questions and requests",
        ],
        acceptableEvidence:
          "The learner understands or produces ha detto che, tense adjustments when necessary, reported questions and requests in a new, meaningful example.",
      },
      {
        id: "it.b1.report-what-someone-said.r2",
        outcome:
          "Use the chapter language to retell a message accurately enough to act.",
        focus: [
          "Use the chapter language to retell a message accurately enough to act.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to retell a message accurately enough to act. in a new, meaningful example.",
      },
      {
        id: "it.b1.report-what-someone-said.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Mechanical backshift where Italian does not require it."],
    practices: [
      {
        id: "it.b1.report-what-someone-said.practice-1",
        index: 1,
        requirementIds: [
          "it.b1.report-what-someone-said.r1",
          "it.b1.report-what-someone-said.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b1.report-what-someone-said.practice-2",
        index: 2,
        requirementIds: ["it.b1.report-what-someone-said.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b1.report-what-someone-said.practice-3",
        index: 3,
        requirementIds: [
          "it.b1.report-what-someone-said.r1",
          "it.b1.report-what-someone-said.r2",
          "it.b1.report-what-someone-said.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.b1.place-actions-in-time",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 3,
    levelLabel: "Intermediate 1",
    cefr: "B1",
    title: "Place actions in time",
    outcome: "Express duration, start, continuation, and completion.",
    familyId: null,
    requirements: [
      {
        id: "it.b1.place-actions-in-time.r1",
        outcome:
          "da, da quanto, stare + gerundio, continuare/smettere/cominciare a",
        focus: [
          "da, da quanto, stare + gerundio, continuare/smettere/cominciare a",
        ],
        acceptableEvidence:
          "The learner understands or produces da, da quanto, stare + gerundio, continuare/smettere/cominciare a in a new, meaningful example.",
      },
      {
        id: "it.b1.place-actions-in-time.r2",
        outcome:
          "Use the chapter language to express duration, start, continuation, and completion.",
        focus: [
          "Use the chapter language to express duration, start, continuation, and completion.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to express duration, start, continuation, and completion. in a new, meaningful example.",
      },
      {
        id: "it.b1.place-actions-in-time.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Treating English progressive as the default."],
    practices: [
      {
        id: "it.b1.place-actions-in-time.practice-1",
        index: 1,
        requirementIds: [
          "it.b1.place-actions-in-time.r1",
          "it.b1.place-actions-in-time.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b1.place-actions-in-time.practice-2",
        index: 2,
        requirementIds: ["it.b1.place-actions-in-time.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b1.place-actions-in-time.practice-3",
        index: 3,
        requirementIds: [
          "it.b1.place-actions-in-time.r1",
          "it.b1.place-actions-in-time.r2",
          "it.b1.place-actions-in-time.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.b1.sound-socially-appropriate",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 3,
    levelLabel: "Intermediate 1",
    cefr: "B1",
    title: "Sound socially appropriate",
    outcome: "Choose ordinary informal or polite forms.",
    familyId: null,
    requirements: [
      {
        id: "it.b1.sound-socially-appropriate.r1",
        outcome:
          "tu/Lei, titles, request softeners, discourse markers such as allora, ecco, insomma in moderation",
        focus: [
          "tu/Lei, titles, request softeners, discourse markers such as allora, ecco, insomma in moderation",
        ],
        acceptableEvidence:
          "The learner understands or produces tu/lei, titles, request softeners, discourse markers such as allora, ecco, insomma in moderation in a new, meaningful example.",
      },
      {
        id: "it.b1.sound-socially-appropriate.r2",
        outcome:
          "Use the chapter language to choose ordinary informal or polite forms.",
        focus: [
          "Use the chapter language to choose ordinary informal or polite forms.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to choose ordinary informal or polite forms. in a new, meaningful example.",
      },
      {
        id: "it.b1.sound-socially-appropriate.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Stereotyped gestures or caricatured “Italian-ness.”"],
    practices: [
      {
        id: "it.b1.sound-socially-appropriate.practice-1",
        index: 1,
        requirementIds: [
          "it.b1.sound-socially-appropriate.r1",
          "it.b1.sound-socially-appropriate.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b1.sound-socially-appropriate.practice-2",
        index: 2,
        requirementIds: ["it.b1.sound-socially-appropriate.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b1.sound-socially-appropriate.practice-3",
        index: 3,
        requirementIds: [
          "it.b1.sound-socially-appropriate.r1",
          "it.b1.sound-socially-appropriate.r2",
          "it.b1.sound-socially-appropriate.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.b2.hypothesize-and-reconsider",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 4,
    levelLabel: "Intermediate 2",
    cefr: "B2",
    title: "Hypothesize and reconsider",
    outcome: "Discuss real, possible, and unreal conditions.",
    familyId: null,
    requirements: [
      {
        id: "it.b2.hypothesize-and-reconsider.r1",
        outcome: "se clauses",
        focus: ["se clauses"],
        acceptableEvidence:
          "The learner understands or produces se clauses in a new, meaningful example.",
      },
      {
        id: "it.b2.hypothesize-and-reconsider.r2",
        outcome: "indicative, imperfect subjunctive + conditional",
        focus: ["indicative, imperfect subjunctive + conditional"],
        acceptableEvidence:
          "The learner understands or produces indicative, imperfect subjunctive + conditional in a new, meaningful example.",
      },
      {
        id: "it.b2.hypothesize-and-reconsider.r3",
        outcome: "counterfactual past",
        focus: ["counterfactual past"],
        acceptableEvidence:
          "The learner understands or produces counterfactual past in a new, meaningful example.",
      },
    ],
    exclude: ["Naming every period type before use."],
    practices: [
      {
        id: "it.b2.hypothesize-and-reconsider.practice-1",
        index: 1,
        requirementIds: ["it.b2.hypothesize-and-reconsider.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b2.hypothesize-and-reconsider.practice-2",
        index: 2,
        requirementIds: ["it.b2.hypothesize-and-reconsider.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b2.hypothesize-and-reconsider.practice-3",
        index: 3,
        requirementIds: ["it.b2.hypothesize-and-reconsider.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b2.hypothesize-and-reconsider.practice-4",
        index: 4,
        requirementIds: [
          "it.b2.hypothesize-and-reconsider.r1",
          "it.b2.hypothesize-and-reconsider.r2",
          "it.b2.hypothesize-and-reconsider.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.b2.keep-tense-and-mood-aligned",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 4,
    levelLabel: "Intermediate 2",
    cefr: "B2",
    title: "Keep tense and mood aligned",
    outcome: "Maintain viewpoint in longer speech.",
    familyId: null,
    requirements: [
      {
        id: "it.b2.keep-tense-and-mood-aligned.r1",
        outcome:
          "Past subjunctive forms, sequence of tenses, conditional in reported information",
        focus: [
          "Past subjunctive forms, sequence of tenses, conditional in reported information",
        ],
        acceptableEvidence:
          "The learner understands or produces past subjunctive forms, sequence of tenses, conditional in reported information in a new, meaningful example.",
      },
      {
        id: "it.b2.keep-tense-and-mood-aligned.r2",
        outcome:
          "Use the chapter language to maintain viewpoint in longer speech.",
        focus: [
          "Use the chapter language to maintain viewpoint in longer speech.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to maintain viewpoint in longer speech. in a new, meaningful example.",
      },
      {
        id: "it.b2.keep-tense-and-mood-aligned.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Prescriptive edge cases that vary in speech."],
    practices: [
      {
        id: "it.b2.keep-tense-and-mood-aligned.practice-1",
        index: 1,
        requirementIds: ["it.b2.keep-tense-and-mood-aligned.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b2.keep-tense-and-mood-aligned.practice-2",
        index: 2,
        requirementIds: ["it.b2.keep-tense-and-mood-aligned.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b2.keep-tense-and-mood-aligned.practice-3",
        index: 3,
        requirementIds: ["it.b2.keep-tense-and-mood-aligned.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b2.keep-tense-and-mood-aligned.practice-4",
        index: 4,
        requirementIds: [
          "it.b2.keep-tense-and-mood-aligned.r1",
          "it.b2.keep-tense-and-mood-aligned.r2",
          "it.b2.keep-tense-and-mood-aligned.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.b2.present-information-from-different-angles",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 4,
    levelLabel: "Intermediate 2",
    cefr: "B2",
    title: "Present information from different angles",
    outcome: "Emphasize the actor, action, or result.",
    familyId: null,
    requirements: [
      {
        id: "it.b2.present-information-from-different-angles.r1",
        outcome: "Passive with essere/venire",
        focus: ["Passive with essere/venire"],
        acceptableEvidence:
          "The learner understands or produces passive with essere/venire in a new, meaningful example.",
      },
      {
        id: "it.b2.present-information-from-different-angles.r2",
        outcome: "passive and impersonal si",
        focus: ["passive and impersonal si"],
        acceptableEvidence:
          "The learner understands or produces passive and impersonal si in a new, meaningful example.",
      },
      {
        id: "it.b2.present-information-from-different-angles.r3",
        outcome: "agent phrases",
        focus: ["agent phrases"],
        acceptableEvidence:
          "The learner understands or produces agent phrases in a new, meaningful example.",
      },
    ],
    exclude: ["Bureaucratic passive overuse."],
    practices: [
      {
        id: "it.b2.present-information-from-different-angles.practice-1",
        index: 1,
        requirementIds: [
          "it.b2.present-information-from-different-angles.r1",
          "it.b2.present-information-from-different-angles.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b2.present-information-from-different-angles.practice-2",
        index: 2,
        requirementIds: ["it.b2.present-information-from-different-angles.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b2.present-information-from-different-angles.practice-3",
        index: 3,
        requirementIds: [
          "it.b2.present-information-from-different-angles.r1",
          "it.b2.present-information-from-different-angles.r2",
          "it.b2.present-information-from-different-angles.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.b2.organize-a-developed-explanation",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 4,
    levelLabel: "Intermediate 2",
    cefr: "B2",
    title: "Organize a developed explanation",
    outcome: "Signal structure and relationship between claims.",
    familyId: null,
    requirements: [
      {
        id: "it.b2.organize-a-developed-explanation.r1",
        outcome: "Spoken and written connectors",
        focus: ["Spoken and written connectors"],
        acceptableEvidence:
          "The learner understands or produces spoken and written connectors in a new, meaningful example.",
      },
      {
        id: "it.b2.organize-a-developed-explanation.r2",
        outcome: "concession, consequence, reformulation, example, conclusion",
        focus: ["concession, consequence, reformulation, example, conclusion"],
        acceptableEvidence:
          "The learner understands or produces concession, consequence, reformulation, example, conclusion in a new, meaningful example.",
      },
      {
        id: "it.b2.organize-a-developed-explanation.r3",
        outcome:
          "Use the chapter language to signal structure and relationship between claims.",
        focus: [
          "Use the chapter language to signal structure and relationship between claims.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to signal structure and relationship between claims. in a new, meaningful example.",
      },
      {
        id: "it.b2.organize-a-developed-explanation.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Decorative connector stacking."],
    practices: [
      {
        id: "it.b2.organize-a-developed-explanation.practice-1",
        index: 1,
        requirementIds: [
          "it.b2.organize-a-developed-explanation.r1",
          "it.b2.organize-a-developed-explanation.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b2.organize-a-developed-explanation.practice-2",
        index: 2,
        requirementIds: [
          "it.b2.organize-a-developed-explanation.r2",
          "it.b2.organize-a-developed-explanation.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b2.organize-a-developed-explanation.practice-3",
        index: 3,
        requirementIds: [
          "it.b2.organize-a-developed-explanation.r1",
          "it.b2.organize-a-developed-explanation.r2",
          "it.b2.organize-a-developed-explanation.r3",
          "it.b2.organize-a-developed-explanation.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.b2.control-focus-and-word-order",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 4,
    levelLabel: "Intermediate 2",
    cefr: "B2",
    title: "Control focus and word order",
    outcome: "Highlight new, contrasted, or resumed information.",
    familyId: null,
    requirements: [
      {
        id: "it.b2.control-focus-and-word-order.r1",
        outcome: "Subject omission, dislocation, clitic resumption, è ..",
        focus: ["Subject omission, dislocation, clitic resumption, è .."],
        acceptableEvidence:
          "The learner understands or produces subject omission, dislocation, clitic resumption, è .. in a new, meaningful example.",
      },
      {
        id: "it.b2.control-focus-and-word-order.r2",
        outcome: "che",
        focus: ["che"],
        acceptableEvidence:
          "The learner understands or produces che in a new, meaningful example.",
      },
      {
        id: "it.b2.control-focus-and-word-order.r3",
        outcome: "natural spoken information flow",
        focus: ["natural spoken information flow"],
        acceptableEvidence:
          "The learner understands or produces natural spoken information flow in a new, meaningful example.",
      },
    ],
    exclude: ["Treating marked order as neutral."],
    practices: [
      {
        id: "it.b2.control-focus-and-word-order.practice-1",
        index: 1,
        requirementIds: ["it.b2.control-focus-and-word-order.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b2.control-focus-and-word-order.practice-2",
        index: 2,
        requirementIds: ["it.b2.control-focus-and-word-order.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b2.control-focus-and-word-order.practice-3",
        index: 3,
        requirementIds: ["it.b2.control-focus-and-word-order.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b2.control-focus-and-word-order.practice-4",
        index: 4,
        requirementIds: [
          "it.b2.control-focus-and-word-order.r1",
          "it.b2.control-focus-and-word-order.r2",
          "it.b2.control-focus-and-word-order.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.b2.express-stance-with-precision",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 4,
    levelLabel: "Intermediate 2",
    cefr: "B2",
    title: "Express stance with precision",
    outcome: "Calibrate certainty, distance, emotion, and evaluation.",
    familyId: null,
    requirements: [
      {
        id: "it.b2.express-stance-with-precision.r1",
        outcome: "Mood choice",
        focus: ["Mood choice"],
        acceptableEvidence:
          "The learner understands or produces mood choice in a new, meaningful example.",
      },
      {
        id: "it.b2.express-stance-with-precision.r2",
        outcome: "modal verbs",
        focus: ["modal verbs"],
        acceptableEvidence:
          "The learner understands or produces modal verbs in a new, meaningful example.",
      },
      {
        id: "it.b2.express-stance-with-precision.r3",
        outcome: "adverbs",
        focus: ["adverbs"],
        acceptableEvidence:
          "The learner understands or produces adverbs in a new, meaningful example.",
      },
      {
        id: "it.b2.express-stance-with-precision.r4",
        outcome: "sembra, pare, mi risulta",
        focus: ["sembra, pare, mi risulta"],
        acceptableEvidence:
          "The learner understands or produces sembra, pare, mi risulta in a new, meaningful example.",
      },
      {
        id: "it.b2.express-stance-with-precision.r5",
        outcome: "hedging",
        focus: ["hedging"],
        acceptableEvidence:
          "The learner understands or produces hedging in a new, meaningful example.",
      },
    ],
    exclude: ["Equating subjunctive with uncertainty alone."],
    practices: [
      {
        id: "it.b2.express-stance-with-precision.practice-1",
        index: 1,
        requirementIds: [
          "it.b2.express-stance-with-precision.r1",
          "it.b2.express-stance-with-precision.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b2.express-stance-with-precision.practice-2",
        index: 2,
        requirementIds: [
          "it.b2.express-stance-with-precision.r2",
          "it.b2.express-stance-with-precision.r5",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b2.express-stance-with-precision.practice-3",
        index: 3,
        requirementIds: ["it.b2.express-stance-with-precision.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b2.express-stance-with-precision.practice-4",
        index: 4,
        requirementIds: [
          "it.b2.express-stance-with-precision.r1",
          "it.b2.express-stance-with-precision.r2",
          "it.b2.express-stance-with-precision.r3",
          "it.b2.express-stance-with-precision.r4",
          "it.b2.express-stance-with-precision.r5",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.b2.handle-dense-pronoun-reference",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 4,
    levelLabel: "Intermediate 2",
    cefr: "B2",
    title: "Handle dense pronoun reference",
    outcome: "Keep reference clear across several clauses.",
    familyId: null,
    requirements: [
      {
        id: "it.b2.handle-dense-pronoun-reference.r1",
        outcome:
          "ci, ne, combined clitics, relative forms, pronoun agreement in useful high-frequency cases",
        focus: [
          "ci, ne, combined clitics, relative forms, pronoun agreement in useful high-frequency cases",
        ],
        acceptableEvidence:
          "The learner understands or produces ci, ne, combined clitics, relative forms, pronoun agreement in useful high-frequency cases in a new, meaningful example.",
      },
      {
        id: "it.b2.handle-dense-pronoun-reference.r2",
        outcome:
          "Use the chapter language to keep reference clear across several clauses.",
        focus: [
          "Use the chapter language to keep reference clear across several clauses.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to keep reference clear across several clauses. in a new, meaningful example.",
      },
      {
        id: "it.b2.handle-dense-pronoun-reference.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Abstract transformation drills."],
    practices: [
      {
        id: "it.b2.handle-dense-pronoun-reference.practice-1",
        index: 1,
        requirementIds: ["it.b2.handle-dense-pronoun-reference.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b2.handle-dense-pronoun-reference.practice-2",
        index: 2,
        requirementIds: ["it.b2.handle-dense-pronoun-reference.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b2.handle-dense-pronoun-reference.practice-3",
        index: 3,
        requirementIds: ["it.b2.handle-dense-pronoun-reference.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b2.handle-dense-pronoun-reference.practice-4",
        index: 4,
        requirementIds: [
          "it.b2.handle-dense-pronoun-reference.r1",
          "it.b2.handle-dense-pronoun-reference.r2",
          "it.b2.handle-dense-pronoun-reference.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.b2.report-and-summarize-sources",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 4,
    levelLabel: "Intermediate 2",
    cefr: "B2",
    title: "Report and summarize sources",
    outcome: "Relay another person's point without distorting it.",
    familyId: null,
    requirements: [
      {
        id: "it.b2.report-and-summarize-sources.r1",
        outcome:
          "Direct/indirect speech, reporting verbs, tense perspective, concise paraphrase",
        focus: [
          "Direct/indirect speech, reporting verbs, tense perspective, concise paraphrase",
        ],
        acceptableEvidence:
          "The learner understands or produces direct/indirect speech, reporting verbs, tense perspective, concise paraphrase in a new, meaningful example.",
      },
      {
        id: "it.b2.report-and-summarize-sources.r2",
        outcome:
          "Use the chapter language to relay another person's point without distorting it.",
        focus: [
          "Use the chapter language to relay another person's point without distorting it.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to relay another person's point without distorting it. in a new, meaningful example.",
      },
      {
        id: "it.b2.report-and-summarize-sources.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Journalistic conventions with no speaking payoff."],
    practices: [
      {
        id: "it.b2.report-and-summarize-sources.practice-1",
        index: 1,
        requirementIds: [
          "it.b2.report-and-summarize-sources.r1",
          "it.b2.report-and-summarize-sources.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b2.report-and-summarize-sources.practice-2",
        index: 2,
        requirementIds: ["it.b2.report-and-summarize-sources.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b2.report-and-summarize-sources.practice-3",
        index: 3,
        requirementIds: [
          "it.b2.report-and-summarize-sources.r1",
          "it.b2.report-and-summarize-sources.r2",
          "it.b2.report-and-summarize-sources.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.b2.shift-register",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 4,
    levelLabel: "Intermediate 2",
    cefr: "B2",
    title: "Shift register",
    outcome:
      "Adapt requests, disagreement, and explanation to friend, service, and work contexts.",
    familyId: null,
    requirements: [
      {
        id: "it.b2.shift-register.r1",
        outcome:
          "Lexical and syntactic formality, Lei, mitigation, email vs conversation conventions",
        focus: [
          "Lexical and syntactic formality, Lei, mitigation, email vs conversation conventions",
        ],
        acceptableEvidence:
          "The learner understands or produces lexical and syntactic formality, lei, mitigation, email vs conversation conventions in a new, meaningful example.",
      },
      {
        id: "it.b2.shift-register.r2",
        outcome:
          "Use the chapter language to adapt requests, disagreement, and explanation to friend, service, and work contexts.",
        focus: [
          "Use the chapter language to adapt requests, disagreement, and explanation to friend, service, and work contexts.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to adapt requests, disagreement, and explanation to friend, service, and work contexts. in a new, meaningful example.",
      },
      {
        id: "it.b2.shift-register.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["One “formal Italian” persona for every context."],
    practices: [
      {
        id: "it.b2.shift-register.practice-1",
        index: 1,
        requirementIds: ["it.b2.shift-register.r1", "it.b2.shift-register.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b2.shift-register.practice-2",
        index: 2,
        requirementIds: ["it.b2.shift-register.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b2.shift-register.practice-3",
        index: 3,
        requirementIds: [
          "it.b2.shift-register.r1",
          "it.b2.shift-register.r2",
          "it.b2.shift-register.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.b2.connected-standard-italian",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 4,
    levelLabel: "Intermediate 2",
    cefr: "B2",
    title: "Connected standard Italian",
    outcome:
      "Follow connected speech without losing word boundaries or intent.",
    familyId: null,
    requirements: [
      {
        id: "it.b2.connected-standard-italian.r1",
        outcome:
          "Unstressed pronouns, word linking, stress, intonation, and conversational particles in standard Italian",
        focus: [
          "Unstressed pronouns, word linking, stress, intonation, and conversational particles in standard Italian",
        ],
        acceptableEvidence:
          "The learner understands or produces unstressed pronouns, word linking, stress, intonation, and conversational particles in standard italian in a new, meaningful example.",
      },
      {
        id: "it.b2.connected-standard-italian.r2",
        outcome:
          "Use the chapter language to follow connected speech without losing word boundaries or intent.",
        focus: [
          "Use the chapter language to follow connected speech without losing word boundaries or intent.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to follow connected speech without losing word boundaries or intent. in a new, meaningful example.",
      },
      {
        id: "it.b2.connected-standard-italian.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Dialect comparison and accent imitation."],
    practices: [
      {
        id: "it.b2.connected-standard-italian.practice-1",
        index: 1,
        requirementIds: [
          "it.b2.connected-standard-italian.r1",
          "it.b2.connected-standard-italian.r2",
          "it.b2.connected-standard-italian.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.b2.connected-standard-italian.practice-2",
        index: 2,
        requirementIds: [
          "it.b2.connected-standard-italian.r1",
          "it.b2.connected-standard-italian.r2",
          "it.b2.connected-standard-italian.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.c1.shape-a-nuanced-position",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 5,
    levelLabel: "Advanced 1",
    cefr: "C1",
    title: "Shape a nuanced position",
    outcome: "Make a claim, limit it, and respond to objections.",
    familyId: null,
    requirements: [
      {
        id: "it.c1.shape-a-nuanced-position.r1",
        outcome:
          "Concession, hedging, stance verbs, mood choice, precise connective control",
        focus: [
          "Concession, hedging, stance verbs, mood choice, precise connective control",
        ],
        acceptableEvidence:
          "The learner understands or produces concession, hedging, stance verbs, mood choice, precise connective control in a new, meaningful example.",
      },
      {
        id: "it.c1.shape-a-nuanced-position.r2",
        outcome:
          "Use the chapter language to make a claim, limit it, and respond to objections.",
        focus: [
          "Use the chapter language to make a claim, limit it, and respond to objections.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to make a claim, limit it, and respond to objections. in a new, meaningful example.",
      },
      {
        id: "it.c1.shape-a-nuanced-position.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Inflated academic phrasing."],
    practices: [
      {
        id: "it.c1.shape-a-nuanced-position.practice-1",
        index: 1,
        requirementIds: ["it.c1.shape-a-nuanced-position.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c1.shape-a-nuanced-position.practice-2",
        index: 2,
        requirementIds: ["it.c1.shape-a-nuanced-position.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c1.shape-a-nuanced-position.practice-3",
        index: 3,
        requirementIds: ["it.c1.shape-a-nuanced-position.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c1.shape-a-nuanced-position.practice-4",
        index: 4,
        requirementIds: [
          "it.c1.shape-a-nuanced-position.r1",
          "it.c1.shape-a-nuanced-position.r2",
          "it.c1.shape-a-nuanced-position.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.c1.manage-complex-time-and-viewpoint",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 5,
    levelLabel: "Advanced 1",
    cefr: "C1",
    title: "Manage complex time and viewpoint",
    outcome:
      "Move cleanly among narration, reflection, and reported perspective.",
    familyId: null,
    requirements: [
      {
        id: "it.c1.manage-complex-time-and-viewpoint.r1",
        outcome: "Full common tense system",
        focus: ["Full common tense system"],
        acceptableEvidence:
          "The learner understands or produces full common tense system in a new, meaningful example.",
      },
      {
        id: "it.c1.manage-complex-time-and-viewpoint.r2",
        outcome: "anteriority",
        focus: ["anteriority"],
        acceptableEvidence:
          "The learner understands or produces anteriority in a new, meaningful example.",
      },
      {
        id: "it.c1.manage-complex-time-and-viewpoint.r3",
        outcome: "sequence of tenses",
        focus: ["sequence of tenses"],
        acceptableEvidence:
          "The learner understands or produces sequence of tenses in a new, meaningful example.",
      },
      {
        id: "it.c1.manage-complex-time-and-viewpoint.r4",
        outcome: "aspectual choices",
        focus: ["aspectual choices"],
        acceptableEvidence:
          "The learner understands or produces aspectual choices in a new, meaningful example.",
      },
    ],
    exclude: ["Rare forms without a likely genre."],
    practices: [
      {
        id: "it.c1.manage-complex-time-and-viewpoint.practice-1",
        index: 1,
        requirementIds: [
          "it.c1.manage-complex-time-and-viewpoint.r1",
          "it.c1.manage-complex-time-and-viewpoint.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c1.manage-complex-time-and-viewpoint.practice-2",
        index: 2,
        requirementIds: ["it.c1.manage-complex-time-and-viewpoint.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c1.manage-complex-time-and-viewpoint.practice-3",
        index: 3,
        requirementIds: ["it.c1.manage-complex-time-and-viewpoint.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c1.manage-complex-time-and-viewpoint.practice-4",
        index: 4,
        requirementIds: [
          "it.c1.manage-complex-time-and-viewpoint.r1",
          "it.c1.manage-complex-time-and-viewpoint.r2",
          "it.c1.manage-complex-time-and-viewpoint.r3",
          "it.c1.manage-complex-time-and-viewpoint.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.c1.use-the-subjunctive-by-meaning",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 5,
    levelLabel: "Advanced 1",
    cefr: "C1",
    title: "Use the subjunctive by meaning",
    outcome: "Choose mood to express stance rather than recite triggers.",
    familyId: null,
    requirements: [
      {
        id: "it.c1.use-the-subjunctive-by-meaning.r1",
        outcome:
          "Factuality, evaluation, concession, relative clauses, tense matching",
        focus: [
          "Factuality, evaluation, concession, relative clauses, tense matching",
        ],
        acceptableEvidence:
          "The learner understands or produces factuality, evaluation, concession, relative clauses, tense matching in a new, meaningful example.",
      },
      {
        id: "it.c1.use-the-subjunctive-by-meaning.r2",
        outcome:
          "Use the chapter language to choose mood to express stance rather than recite triggers.",
        focus: [
          "Use the chapter language to choose mood to express stance rather than recite triggers.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to choose mood to express stance rather than recite triggers. in a new, meaningful example.",
      },
      {
        id: "it.c1.use-the-subjunctive-by-meaning.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Treating colloquial indicative variation as simple error."],
    practices: [
      {
        id: "it.c1.use-the-subjunctive-by-meaning.practice-1",
        index: 1,
        requirementIds: ["it.c1.use-the-subjunctive-by-meaning.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c1.use-the-subjunctive-by-meaning.practice-2",
        index: 2,
        requirementIds: ["it.c1.use-the-subjunctive-by-meaning.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c1.use-the-subjunctive-by-meaning.practice-3",
        index: 3,
        requirementIds: ["it.c1.use-the-subjunctive-by-meaning.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c1.use-the-subjunctive-by-meaning.practice-4",
        index: 4,
        requirementIds: [
          "it.c1.use-the-subjunctive-by-meaning.r1",
          "it.c1.use-the-subjunctive-by-meaning.r2",
          "it.c1.use-the-subjunctive-by-meaning.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.c1.compress-and-unpack-ideas",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 5,
    levelLabel: "Advanced 1",
    cefr: "C1",
    title: "Compress and unpack ideas",
    outcome: "Reformulate dense content for different listeners.",
    familyId: null,
    requirements: [
      {
        id: "it.c1.compress-and-unpack-ideas.r1",
        outcome:
          "Nominalization, subordinate clauses, apposition, paraphrase, explicit reference",
        focus: [
          "Nominalization, subordinate clauses, apposition, paraphrase, explicit reference",
        ],
        acceptableEvidence:
          "The learner understands or produces nominalization, subordinate clauses, apposition, paraphrase, explicit reference in a new, meaningful example.",
      },
      {
        id: "it.c1.compress-and-unpack-ideas.r2",
        outcome:
          "Use the chapter language to reformulate dense content for different listeners.",
        focus: [
          "Use the chapter language to reformulate dense content for different listeners.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to reformulate dense content for different listeners. in a new, meaningful example.",
      },
      {
        id: "it.c1.compress-and-unpack-ideas.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Noun-heavy bureaucratic Italian as a model."],
    practices: [
      {
        id: "it.c1.compress-and-unpack-ideas.practice-1",
        index: 1,
        requirementIds: [
          "it.c1.compress-and-unpack-ideas.r1",
          "it.c1.compress-and-unpack-ideas.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c1.compress-and-unpack-ideas.practice-2",
        index: 2,
        requirementIds: ["it.c1.compress-and-unpack-ideas.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c1.compress-and-unpack-ideas.practice-3",
        index: 3,
        requirementIds: [
          "it.c1.compress-and-unpack-ideas.r1",
          "it.c1.compress-and-unpack-ideas.r2",
          "it.c1.compress-and-unpack-ideas.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.c1.control-emphasis-in-conversation",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 5,
    levelLabel: "Advanced 1",
    cefr: "C1",
    title: "Control emphasis in conversation",
    outcome: "Place focus, resume topics, and manage turns naturally.",
    familyId: null,
    requirements: [
      {
        id: "it.c1.control-emphasis-in-conversation.r1",
        outcome:
          "Dislocation, clefts, particles, ellipsis, prosody, interruption and repair",
        focus: [
          "Dislocation, clefts, particles, ellipsis, prosody, interruption and repair",
        ],
        acceptableEvidence:
          "The learner understands or produces dislocation, clefts, particles, ellipsis, prosody, interruption and repair in a new, meaningful example.",
      },
      {
        id: "it.c1.control-emphasis-in-conversation.r2",
        outcome:
          "Use the chapter language to place focus, resume topics, and manage turns naturally.",
        focus: [
          "Use the chapter language to place focus, resume topics, and manage turns naturally.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to place focus, resume topics, and manage turns naturally. in a new, meaningful example.",
      },
      {
        id: "it.c1.control-emphasis-in-conversation.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Performing marked structures in every sentence."],
    practices: [
      {
        id: "it.c1.control-emphasis-in-conversation.practice-1",
        index: 1,
        requirementIds: ["it.c1.control-emphasis-in-conversation.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c1.control-emphasis-in-conversation.practice-2",
        index: 2,
        requirementIds: ["it.c1.control-emphasis-in-conversation.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c1.control-emphasis-in-conversation.practice-3",
        index: 3,
        requirementIds: ["it.c1.control-emphasis-in-conversation.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c1.control-emphasis-in-conversation.practice-4",
        index: 4,
        requirementIds: [
          "it.c1.control-emphasis-in-conversation.r1",
          "it.c1.control-emphasis-in-conversation.r2",
          "it.c1.control-emphasis-in-conversation.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.c1.navigate-professional-register",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 5,
    levelLabel: "Advanced 1",
    cefr: "C1",
    title: "Navigate professional register",
    outcome: "Speak with authority, tact, and clear boundaries.",
    familyId: null,
    requirements: [
      {
        id: "it.c1.navigate-professional-register.r1",
        outcome:
          "Formal requests, disagreement, proposals, conditional distance, institutional collocations",
        focus: [
          "Formal requests, disagreement, proposals, conditional distance, institutional collocations",
        ],
        acceptableEvidence:
          "The learner understands or produces formal requests, disagreement, proposals, conditional distance, institutional collocations in a new, meaningful example.",
      },
      {
        id: "it.c1.navigate-professional-register.r2",
        outcome:
          "Use the chapter language to speak with authority, tact, and clear boundaries.",
        focus: [
          "Use the chapter language to speak with authority, tact, and clear boundaries.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to speak with authority, tact, and clear boundaries. in a new, meaningful example.",
      },
      {
        id: "it.c1.navigate-professional-register.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Archaic correspondence formulas."],
    practices: [
      {
        id: "it.c1.navigate-professional-register.practice-1",
        index: 1,
        requirementIds: [
          "it.c1.navigate-professional-register.r1",
          "it.c1.navigate-professional-register.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c1.navigate-professional-register.practice-2",
        index: 2,
        requirementIds: ["it.c1.navigate-professional-register.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c1.navigate-professional-register.practice-3",
        index: 3,
        requirementIds: [
          "it.c1.navigate-professional-register.r1",
          "it.c1.navigate-professional-register.r2",
          "it.c1.navigate-professional-register.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.c1.interpret-implied-meaning",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 5,
    levelLabel: "Advanced 1",
    cefr: "C1",
    title: "Interpret implied meaning",
    outcome:
      "Follow irony, understatement, indirect refusal, and shared assumptions.",
    familyId: null,
    requirements: [
      {
        id: "it.c1.interpret-implied-meaning.r1",
        outcome:
          "Pragmatic cues, intonation, idioms, context-dependent particles",
        focus: [
          "Pragmatic cues, intonation, idioms, context-dependent particles",
        ],
        acceptableEvidence:
          "The learner understands or produces pragmatic cues, intonation, idioms, context-dependent particles in a new, meaningful example.",
      },
      {
        id: "it.c1.interpret-implied-meaning.r2",
        outcome:
          "Use the chapter language to follow irony, understatement, indirect refusal, and shared assumptions.",
        focus: [
          "Use the chapter language to follow irony, understatement, indirect refusal, and shared assumptions.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to follow irony, understatement, indirect refusal, and shared assumptions. in a new, meaningful example.",
      },
      {
        id: "it.c1.interpret-implied-meaning.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Treating cultural tendencies as universal rules."],
    practices: [
      {
        id: "it.c1.interpret-implied-meaning.practice-1",
        index: 1,
        requirementIds: ["it.c1.interpret-implied-meaning.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c1.interpret-implied-meaning.practice-2",
        index: 2,
        requirementIds: ["it.c1.interpret-implied-meaning.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c1.interpret-implied-meaning.practice-3",
        index: 3,
        requirementIds: ["it.c1.interpret-implied-meaning.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c1.interpret-implied-meaning.practice-4",
        index: 4,
        requirementIds: [
          "it.c1.interpret-implied-meaning.r1",
          "it.c1.interpret-implied-meaning.r2",
          "it.c1.interpret-implied-meaning.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.c1.build-lexical-precision",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 5,
    levelLabel: "Advanced 1",
    cefr: "C1",
    title: "Build lexical precision",
    outcome: "Select collocations and near-synonyms that fit the situation.",
    familyId: null,
    requirements: [
      {
        id: "it.c1.build-lexical-precision.r1",
        outcome:
          "Verb-noun and adjective-noun collocations, derivation, connotation, false friends",
        focus: [
          "Verb-noun and adjective-noun collocations, derivation, connotation, false friends",
        ],
        acceptableEvidence:
          "The learner understands or produces verb-noun and adjective-noun collocations, derivation, connotation, false friends in a new, meaningful example.",
      },
      {
        id: "it.c1.build-lexical-precision.r2",
        outcome:
          "Use the chapter language to select collocations and near-synonyms that fit the situation.",
        focus: [
          "Use the chapter language to select collocations and near-synonyms that fit the situation.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to select collocations and near-synonyms that fit the situation. in a new, meaningful example.",
      },
      {
        id: "it.c1.build-lexical-precision.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Low-frequency synonym collecting."],
    practices: [
      {
        id: "it.c1.build-lexical-precision.practice-1",
        index: 1,
        requirementIds: ["it.c1.build-lexical-precision.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c1.build-lexical-precision.practice-2",
        index: 2,
        requirementIds: ["it.c1.build-lexical-precision.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c1.build-lexical-precision.practice-3",
        index: 3,
        requirementIds: ["it.c1.build-lexical-precision.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c1.build-lexical-precision.practice-4",
        index: 4,
        requirementIds: [
          "it.c1.build-lexical-precision.r1",
          "it.c1.build-lexical-precision.r2",
          "it.c1.build-lexical-precision.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.c1.recognize-literary-and-historical-pasts",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 5,
    levelLabel: "Advanced 1",
    cefr: "C1",
    title: "Recognize literary and historical pasts",
    outcome: "Understand them when media or narrative makes them relevant.",
    familyId: null,
    requirements: [
      {
        id: "it.c1.recognize-literary-and-historical-pasts.r1",
        outcome: "passato remoto and literary alternation mainly receptively",
        focus: ["passato remoto and literary alternation mainly receptively"],
        acceptableEvidence:
          "The learner understands or produces passato remoto and literary alternation mainly receptively in a new, meaningful example.",
      },
      {
        id: "it.c1.recognize-literary-and-historical-pasts.r2",
        outcome:
          "productive use only when the selected standard-language task requires it",
        focus: [
          "productive use only when the selected standard-language task requires it",
        ],
        acceptableEvidence:
          "The learner understands or produces productive use only when the selected standard-language task requires it in a new, meaningful example.",
      },
      {
        id: "it.c1.recognize-literary-and-historical-pasts.r3",
        outcome:
          "Use the chapter language to understand them when media or narrative makes them relevant.",
        focus: [
          "Use the chapter language to understand them when media or narrative makes them relevant.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to understand them when media or narrative makes them relevant. in a new, meaningful example.",
      },
      {
        id: "it.c1.recognize-literary-and-historical-pasts.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Requiring productive literary conjugation for everyone."],
    practices: [
      {
        id: "it.c1.recognize-literary-and-historical-pasts.practice-1",
        index: 1,
        requirementIds: [
          "it.c1.recognize-literary-and-historical-pasts.r1",
          "it.c1.recognize-literary-and-historical-pasts.r2",
          "it.c1.recognize-literary-and-historical-pasts.r3",
          "it.c1.recognize-literary-and-historical-pasts.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c1.recognize-literary-and-historical-pasts.practice-2",
        index: 2,
        requirementIds: [
          "it.c1.recognize-literary-and-historical-pasts.r1",
          "it.c1.recognize-literary-and-historical-pasts.r2",
          "it.c1.recognize-literary-and-historical-pasts.r3",
          "it.c1.recognize-literary-and-historical-pasts.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.c1.standard-spelling-and-punctuation",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 5,
    levelLabel: "Advanced 1",
    cefr: "C1",
    title: "Standard spelling and punctuation",
    outcome: "Write clear, accurate everyday and professional Italian.",
    familyId: null,
    requirements: [
      {
        id: "it.c1.standard-spelling-and-punctuation.r1",
        outcome:
          "Accents, apostrophes, elision, common spelling confusions, and clause punctuation",
        focus: [
          "Accents, apostrophes, elision, common spelling confusions, and clause punctuation",
        ],
        acceptableEvidence:
          "The learner understands or produces accents, apostrophes, elision, common spelling confusions, and clause punctuation in a new, meaningful example.",
      },
      {
        id: "it.c1.standard-spelling-and-punctuation.r2",
        outcome:
          "Use the chapter language to write clear, accurate everyday and professional Italian.",
        focus: [
          "Use the chapter language to write clear, accurate everyday and professional Italian.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to write clear, accurate everyday and professional italian. in a new, meaningful example.",
      },
      {
        id: "it.c1.standard-spelling-and-punctuation.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Rare editorial conventions without a practical use."],
    practices: [
      {
        id: "it.c1.standard-spelling-and-punctuation.practice-1",
        index: 1,
        requirementIds: [
          "it.c1.standard-spelling-and-punctuation.r1",
          "it.c1.standard-spelling-and-punctuation.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c1.standard-spelling-and-punctuation.practice-2",
        index: 2,
        requirementIds: ["it.c1.standard-spelling-and-punctuation.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c1.standard-spelling-and-punctuation.practice-3",
        index: 3,
        requirementIds: [
          "it.c1.standard-spelling-and-punctuation.r1",
          "it.c1.standard-spelling-and-punctuation.r2",
          "it.c1.standard-spelling-and-punctuation.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.c2.speak-with-exact-social-intent",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 6,
    levelLabel: "Advanced 2",
    cefr: "C2",
    title: "Speak with exact social intent",
    outcome:
      "Make warmth, distance, irony, firmness, and tact land as intended.",
    familyId: null,
    requirements: [
      {
        id: "it.c2.speak-with-exact-social-intent.r1",
        outcome:
          "Pragmatic calibration, prosody, particles, address, indirectness",
        focus: [
          "Pragmatic calibration, prosody, particles, address, indirectness",
        ],
        acceptableEvidence:
          "The learner understands or produces pragmatic calibration, prosody, particles, address, indirectness in a new, meaningful example.",
      },
      {
        id: "it.c2.speak-with-exact-social-intent.r2",
        outcome:
          "Use the chapter language to make warmth, distance, irony, firmness, and tact land as intended.",
        focus: [
          "Use the chapter language to make warmth, distance, irony, firmness, and tact land as intended.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to make warmth, distance, irony, firmness, and tact land as intended. in a new, meaningful example.",
      },
      {
        id: "it.c2.speak-with-exact-social-intent.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Native-speaker imitation as the goal."],
    practices: [
      {
        id: "it.c2.speak-with-exact-social-intent.practice-1",
        index: 1,
        requirementIds: ["it.c2.speak-with-exact-social-intent.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c2.speak-with-exact-social-intent.practice-2",
        index: 2,
        requirementIds: ["it.c2.speak-with-exact-social-intent.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c2.speak-with-exact-social-intent.practice-3",
        index: 3,
        requirementIds: ["it.c2.speak-with-exact-social-intent.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c2.speak-with-exact-social-intent.practice-4",
        index: 4,
        requirementIds: [
          "it.c2.speak-with-exact-social-intent.r1",
          "it.c2.speak-with-exact-social-intent.r2",
          "it.c2.speak-with-exact-social-intent.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.c2.reframe-instantly",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 6,
    levelLabel: "Advanced 2",
    cefr: "C2",
    title: "Reframe instantly",
    outcome:
      "Restate an idea for a child, peer, specialist, or skeptical listener.",
    familyId: null,
    requirements: [
      {
        id: "it.c2.reframe-instantly.r1",
        outcome:
          "Lexical range, syntactic recasting, examples, metaphor, compression",
        focus: [
          "Lexical range, syntactic recasting, examples, metaphor, compression",
        ],
        acceptableEvidence:
          "The learner understands or produces lexical range, syntactic recasting, examples, metaphor, compression in a new, meaningful example.",
      },
      {
        id: "it.c2.reframe-instantly.r2",
        outcome:
          "Use the chapter language to restate an idea for a child, peer, specialist, or skeptical listener.",
        focus: [
          "Use the chapter language to restate an idea for a child, peer, specialist, or skeptical listener.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to restate an idea for a child, peer, specialist, or skeptical listener. in a new, meaningful example.",
      },
      {
        id: "it.c2.reframe-instantly.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Showing range for its own sake."],
    practices: [
      {
        id: "it.c2.reframe-instantly.practice-1",
        index: 1,
        requirementIds: ["it.c2.reframe-instantly.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c2.reframe-instantly.practice-2",
        index: 2,
        requirementIds: ["it.c2.reframe-instantly.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c2.reframe-instantly.practice-3",
        index: 3,
        requirementIds: ["it.c2.reframe-instantly.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c2.reframe-instantly.practice-4",
        index: 4,
        requirementIds: [
          "it.c2.reframe-instantly.r1",
          "it.c2.reframe-instantly.r2",
          "it.c2.reframe-instantly.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.c2.sustain-complex-argument",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 6,
    levelLabel: "Advanced 2",
    cefr: "C2",
    title: "Sustain complex argument",
    outcome: "Develop and revise a position under interruption.",
    familyId: null,
    requirements: [
      {
        id: "it.c2.sustain-complex-argument.r1",
        outcome:
          "Cohesion, concession, counterargument, source stance, turn management",
        focus: [
          "Cohesion, concession, counterargument, source stance, turn management",
        ],
        acceptableEvidence:
          "The learner understands or produces cohesion, concession, counterargument, source stance, turn management in a new, meaningful example.",
      },
      {
        id: "it.c2.sustain-complex-argument.r2",
        outcome:
          "Use the chapter language to develop and revise a position under interruption.",
        focus: [
          "Use the chapter language to develop and revise a position under interruption.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to develop and revise a position under interruption. in a new, meaningful example.",
      },
      {
        id: "it.c2.sustain-complex-argument.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Memorized debate templates."],
    practices: [
      {
        id: "it.c2.sustain-complex-argument.practice-1",
        index: 1,
        requirementIds: ["it.c2.sustain-complex-argument.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c2.sustain-complex-argument.practice-2",
        index: 2,
        requirementIds: ["it.c2.sustain-complex-argument.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c2.sustain-complex-argument.practice-3",
        index: 3,
        requirementIds: ["it.c2.sustain-complex-argument.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c2.sustain-complex-argument.practice-4",
        index: 4,
        requirementIds: [
          "it.c2.sustain-complex-argument.r1",
          "it.c2.sustain-complex-argument.r2",
          "it.c2.sustain-complex-argument.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.c2.control-ambiguity",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 6,
    levelLabel: "Advanced 2",
    cefr: "C2",
    title: "Control ambiguity",
    outcome: "Use or remove ambiguity deliberately.",
    familyId: null,
    requirements: [
      {
        id: "it.c2.control-ambiguity.r1",
        outcome:
          "Reference, ellipsis, scope, word order, polysemy, implicature",
        focus: [
          "Reference, ellipsis, scope, word order, polysemy, implicature",
        ],
        acceptableEvidence:
          "The learner understands or produces reference, ellipsis, scope, word order, polysemy, implicature in a new, meaningful example.",
      },
      {
        id: "it.c2.control-ambiguity.r2",
        outcome:
          "Use the chapter language to use or remove ambiguity deliberately.",
        focus: [
          "Use the chapter language to use or remove ambiguity deliberately.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to use or remove ambiguity deliberately. in a new, meaningful example.",
      },
      {
        id: "it.c2.control-ambiguity.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Formal logic terminology unless relevant."],
    practices: [
      {
        id: "it.c2.control-ambiguity.practice-1",
        index: 1,
        requirementIds: [
          "it.c2.control-ambiguity.r1",
          "it.c2.control-ambiguity.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c2.control-ambiguity.practice-2",
        index: 2,
        requirementIds: ["it.c2.control-ambiguity.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c2.control-ambiguity.practice-3",
        index: 3,
        requirementIds: [
          "it.c2.control-ambiguity.r1",
          "it.c2.control-ambiguity.r2",
          "it.c2.control-ambiguity.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.c2.mediate-difficult-exchanges",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 6,
    levelLabel: "Advanced 2",
    cefr: "C2",
    title: "Mediate difficult exchanges",
    outcome: "Preserve meaning and relationships between speakers.",
    familyId: null,
    requirements: [
      {
        id: "it.c2.mediate-difficult-exchanges.r1",
        outcome:
          "Neutral paraphrase, register matching, tactful repair, summarizing disagreement",
        focus: [
          "Neutral paraphrase, register matching, tactful repair, summarizing disagreement",
        ],
        acceptableEvidence:
          "The learner understands or produces neutral paraphrase, register matching, tactful repair, summarizing disagreement in a new, meaningful example.",
      },
      {
        id: "it.c2.mediate-difficult-exchanges.r2",
        outcome:
          "Use the chapter language to preserve meaning and relationships between speakers.",
        focus: [
          "Use the chapter language to preserve meaning and relationships between speakers.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to preserve meaning and relationships between speakers. in a new, meaningful example.",
      },
      {
        id: "it.c2.mediate-difficult-exchanges.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Literal translation as mediation."],
    practices: [
      {
        id: "it.c2.mediate-difficult-exchanges.practice-1",
        index: 1,
        requirementIds: ["it.c2.mediate-difficult-exchanges.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c2.mediate-difficult-exchanges.practice-2",
        index: 2,
        requirementIds: ["it.c2.mediate-difficult-exchanges.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c2.mediate-difficult-exchanges.practice-3",
        index: 3,
        requirementIds: ["it.c2.mediate-difficult-exchanges.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c2.mediate-difficult-exchanges.practice-4",
        index: 4,
        requirementIds: [
          "it.c2.mediate-difficult-exchanges.r1",
          "it.c2.mediate-difficult-exchanges.r2",
          "it.c2.mediate-difficult-exchanges.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.c2.command-idiom-and-collocation",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 6,
    levelLabel: "Advanced 2",
    cefr: "C2",
    title: "Command idiom and collocation",
    outcome: "Use conventional phrasing without sounding assembled.",
    familyId: null,
    requirements: [
      {
        id: "it.c2.command-idiom-and-collocation.r1",
        outcome:
          "Idioms by context, collocational restrictions, register and generation differences",
        focus: [
          "Idioms by context, collocational restrictions, register and generation differences",
        ],
        acceptableEvidence:
          "The learner understands or produces idioms by context, collocational restrictions, register and generation differences in a new, meaningful example.",
      },
      {
        id: "it.c2.command-idiom-and-collocation.r2",
        outcome:
          "Use the chapter language to use conventional phrasing without sounding assembled.",
        focus: [
          "Use the chapter language to use conventional phrasing without sounding assembled.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to use conventional phrasing without sounding assembled. in a new, meaningful example.",
      },
      {
        id: "it.c2.command-idiom-and-collocation.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Rare idiom quotas."],
    practices: [
      {
        id: "it.c2.command-idiom-and-collocation.practice-1",
        index: 1,
        requirementIds: ["it.c2.command-idiom-and-collocation.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c2.command-idiom-and-collocation.practice-2",
        index: 2,
        requirementIds: ["it.c2.command-idiom-and-collocation.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c2.command-idiom-and-collocation.practice-3",
        index: 3,
        requirementIds: ["it.c2.command-idiom-and-collocation.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c2.command-idiom-and-collocation.practice-4",
        index: 4,
        requirementIds: [
          "it.c2.command-idiom-and-collocation.r1",
          "it.c2.command-idiom-and-collocation.r2",
          "it.c2.command-idiom-and-collocation.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.c2.follow-layered-discussion",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 6,
    levelLabel: "Advanced 2",
    cefr: "C2",
    title: "Follow layered discussion",
    outcome: "Follow fast, overlapping, culturally dense standard Italian.",
    familyId: null,
    requirements: [
      {
        id: "it.c2.follow-layered-discussion.r1",
        outcome:
          "Turn cues, reference, implication, humor, and shared assumptions",
        focus: [
          "Turn cues, reference, implication, humor, and shared assumptions",
        ],
        acceptableEvidence:
          "The learner understands or produces turn cues, reference, implication, humor, and shared assumptions in a new, meaningful example.",
      },
      {
        id: "it.c2.follow-layered-discussion.r2",
        outcome:
          "Use the chapter language to follow fast, overlapping, culturally dense standard Italian.",
        focus: [
          "Use the chapter language to follow fast, overlapping, culturally dense standard Italian.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to follow fast, overlapping, culturally dense standard italian. in a new, meaningful example.",
      },
      {
        id: "it.c2.follow-layered-discussion.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Dialect production."],
    practices: [
      {
        id: "it.c2.follow-layered-discussion.practice-1",
        index: 1,
        requirementIds: ["it.c2.follow-layered-discussion.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c2.follow-layered-discussion.practice-2",
        index: 2,
        requirementIds: ["it.c2.follow-layered-discussion.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c2.follow-layered-discussion.practice-3",
        index: 3,
        requirementIds: ["it.c2.follow-layered-discussion.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c2.follow-layered-discussion.practice-4",
        index: 4,
        requirementIds: [
          "it.c2.follow-layered-discussion.r1",
          "it.c2.follow-layered-discussion.r2",
          "it.c2.follow-layered-discussion.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.c2.edit-yourself-in-real-time",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 6,
    levelLabel: "Advanced 2",
    cefr: "C2",
    title: "Edit yourself in real time",
    outcome: "Detect and repair subtle mismatches without losing flow.",
    familyId: null,
    requirements: [
      {
        id: "it.c2.edit-yourself-in-real-time.r1",
        outcome:
          "Self-monitoring of mood, reference, register, collocation, and prosody",
        focus: [
          "Self-monitoring of mood, reference, register, collocation, and prosody",
        ],
        acceptableEvidence:
          "The learner understands or produces self-monitoring of mood, reference, register, collocation, and prosody in a new, meaningful example.",
      },
      {
        id: "it.c2.edit-yourself-in-real-time.r2",
        outcome:
          "Use the chapter language to detect and repair subtle mismatches without losing flow.",
        focus: [
          "Use the chapter language to detect and repair subtle mismatches without losing flow.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to detect and repair subtle mismatches without losing flow. in a new, meaningful example.",
      },
      {
        id: "it.c2.edit-yourself-in-real-time.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Interrupting every harmless variation."],
    practices: [
      {
        id: "it.c2.edit-yourself-in-real-time.practice-1",
        index: 1,
        requirementIds: [
          "it.c2.edit-yourself-in-real-time.r1",
          "it.c2.edit-yourself-in-real-time.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c2.edit-yourself-in-real-time.practice-2",
        index: 2,
        requirementIds: ["it.c2.edit-yourself-in-real-time.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c2.edit-yourself-in-real-time.practice-3",
        index: 3,
        requirementIds: [
          "it.c2.edit-yourself-in-real-time.r1",
          "it.c2.edit-yourself-in-real-time.r2",
          "it.c2.edit-yourself-in-real-time.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.c2.use-specialized-language-responsibly",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 6,
    levelLabel: "Advanced 2",
    cefr: "C2",
    title: "Use specialized language responsibly",
    outcome:
      "Enter a professional or intellectual domain without losing clarity.",
    familyId: null,
    requirements: [
      {
        id: "it.c2.use-specialized-language-responsibly.r1",
        outcome:
          "Terminology in context, definition, qualification, genre conventions",
        focus: [
          "Terminology in context, definition, qualification, genre conventions",
        ],
        acceptableEvidence:
          "The learner understands or produces terminology in context, definition, qualification, genre conventions in a new, meaningful example.",
      },
      {
        id: "it.c2.use-specialized-language-responsibly.r2",
        outcome:
          "Use the chapter language to enter a professional or intellectual domain without losing clarity.",
        focus: [
          "Use the chapter language to enter a professional or intellectual domain without losing clarity.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to enter a professional or intellectual domain without losing clarity. in a new, meaningful example.",
      },
      {
        id: "it.c2.use-specialized-language-responsibly.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["A universal specialist vocabulary list."],
    practices: [
      {
        id: "it.c2.use-specialized-language-responsibly.practice-1",
        index: 1,
        requirementIds: [
          "it.c2.use-specialized-language-responsibly.r1",
          "it.c2.use-specialized-language-responsibly.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c2.use-specialized-language-responsibly.practice-2",
        index: 2,
        requirementIds: ["it.c2.use-specialized-language-responsibly.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c2.use-specialized-language-responsibly.practice-3",
        index: 3,
        requirementIds: [
          "it.c2.use-specialized-language-responsibly.r1",
          "it.c2.use-specialized-language-responsibly.r2",
          "it.c2.use-specialized-language-responsibly.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "it.c2.develop-a-personal-italian-voice",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "it",
    languageName: "Italian",
    levelId: 6,
    levelLabel: "Advanced 2",
    cefr: "C2",
    title: "Develop a personal Italian voice",
    outcome:
      "Make choices that are natural, comprehensible, and recognizably one's own.",
    familyId: null,
    requirements: [
      {
        id: "it.c2.develop-a-personal-italian-voice.r1",
        outcome:
          "Stable register range, rhythm, humor, rhetorical preference, deliberate variation",
        focus: [
          "Stable register range, rhythm, humor, rhetorical preference, deliberate variation",
        ],
        acceptableEvidence:
          "The learner understands or produces stable register range, rhythm, humor, rhetorical preference, deliberate variation in a new, meaningful example.",
      },
      {
        id: "it.c2.develop-a-personal-italian-voice.r2",
        outcome:
          "Use the chapter language to make choices that are natural, comprehensible, and recognizably one's own.",
        focus: [
          "Use the chapter language to make choices that are natural, comprehensible, and recognizably one's own.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to make choices that are natural, comprehensible, and recognizably one's own. in a new, meaningful example.",
      },
      {
        id: "it.c2.develop-a-personal-italian-voice.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Passing as native as a mastery condition."],
    practices: [
      {
        id: "it.c2.develop-a-personal-italian-voice.practice-1",
        index: 1,
        requirementIds: ["it.c2.develop-a-personal-italian-voice.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c2.develop-a-personal-italian-voice.practice-2",
        index: 2,
        requirementIds: ["it.c2.develop-a-personal-italian-voice.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c2.develop-a-personal-italian-voice.practice-3",
        index: 3,
        requirementIds: ["it.c2.develop-a-personal-italian-voice.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "it.c2.develop-a-personal-italian-voice.practice-4",
        index: 4,
        requirementIds: [
          "it.c2.develop-a-personal-italian-voice.r1",
          "it.c2.develop-a-personal-italian-voice.r2",
          "it.c2.develop-a-personal-italian-voice.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.a1.sounds-stress-and-spelling",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 1,
    levelLabel: "Beginner 1",
    cefr: "A1",
    title: "Sounds, stress, and spelling",
    outcome: "Read familiar Spanish and make key contrasts audible.",
    familyId: null,
    requirements: [
      {
        id: "es.a1.sounds-stress-and-spelling.r1",
        outcome:
          "Five vowels, syllable stress, accent marks as stress signals, r/rr, j, ll/y",
        focus: [
          "Five vowels, syllable stress, accent marks as stress signals, r/rr, j, ll/y",
        ],
        acceptableEvidence:
          "The learner understands or produces five vowels, syllable stress, accent marks as stress signals, r/rr, j, ll/y in a new, meaningful example.",
      },
      {
        id: "es.a1.sounds-stress-and-spelling.r2",
        outcome: "question/exclamation marks",
        focus: ["question/exclamation marks"],
        acceptableEvidence:
          "The learner understands or produces question/exclamation marks in a new, meaningful example.",
      },
      {
        id: "es.a1.sounds-stress-and-spelling.r3",
        outcome:
          "Use the chapter language to read familiar Spanish and make key contrasts audible.",
        focus: [
          "Use the chapter language to read familiar Spanish and make key contrasts audible.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to read familiar spanish and make key contrasts audible. in a new, meaningful example.",
      },
      {
        id: "es.a1.sounds-stress-and-spelling.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Enforcing one regional pronunciation."],
    practices: [
      {
        id: "es.a1.sounds-stress-and-spelling.practice-1",
        index: 1,
        requirementIds: [
          "es.a1.sounds-stress-and-spelling.r1",
          "es.a1.sounds-stress-and-spelling.r2",
          "es.a1.sounds-stress-and-spelling.r3",
          "es.a1.sounds-stress-and-spelling.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.a1.sounds-stress-and-spelling.practice-2",
        index: 2,
        requirementIds: [
          "es.a1.sounds-stress-and-spelling.r1",
          "es.a1.sounds-stress-and-spelling.r2",
          "es.a1.sounds-stress-and-spelling.r3",
          "es.a1.sounds-stress-and-spelling.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.a1.nouns-and-articles",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 1,
    levelLabel: "Beginner 1",
    cefr: "A1",
    title: "Nouns and articles",
    outcome: "Name familiar things with basic agreement.",
    familyId: null,
    requirements: [
      {
        id: "es.a1.nouns-and-articles.r1",
        outcome: "Gender and number",
        focus: ["Gender and number"],
        acceptableEvidence:
          "The learner understands or produces gender and number in a new, meaningful example.",
      },
      {
        id: "es.a1.nouns-and-articles.r2",
        outcome: "el/la/los/las, un/una",
        focus: ["el/la/los/las, un/una"],
        acceptableEvidence:
          "The learner understands or produces el/la/los/las, un/una in a new, meaningful example.",
      },
      {
        id: "es.a1.nouns-and-articles.r3",
        outcome: "frequent exceptions such as el día, la mano",
        focus: ["frequent exceptions such as el día, la mano"],
        acceptableEvidence:
          "The learner understands or produces frequent exceptions such as el día, la mano in a new, meaningful example.",
      },
    ],
    exclude: ["Long exception lists."],
    practices: [
      {
        id: "es.a1.nouns-and-articles.practice-1",
        index: 1,
        requirementIds: [
          "es.a1.nouns-and-articles.r1",
          "es.a1.nouns-and-articles.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.a1.nouns-and-articles.practice-2",
        index: 2,
        requirementIds: ["es.a1.nouns-and-articles.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.a1.nouns-and-articles.practice-3",
        index: 3,
        requirementIds: [
          "es.a1.nouns-and-articles.r1",
          "es.a1.nouns-and-articles.r2",
          "es.a1.nouns-and-articles.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.a1.ser-estar-and-hay",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 1,
    levelLabel: "Beginner 1",
    cefr: "A1",
    title: "Ser, estar, and hay",
    outcome: "Identify, locate, and describe basic states.",
    familyId: null,
    requirements: [
      {
        id: "es.a1.ser-estar-and-hay.r1",
        outcome:
          "ser for identity/classification, estar for location/state, hay for existence",
        focus: [
          "ser for identity/classification, estar for location/state, hay for existence",
        ],
        acceptableEvidence:
          "The learner understands or produces ser for identity/classification, estar for location/state, hay for existence in a new, meaningful example.",
      },
      {
        id: "es.a1.ser-estar-and-hay.r2",
        outcome: "teach through meanings",
        focus: ["teach through meanings"],
        acceptableEvidence:
          "The learner understands or produces teach through meanings in a new, meaningful example.",
      },
      {
        id: "es.a1.ser-estar-and-hay.r3",
        outcome:
          "Use the chapter language to identify, locate, and describe basic states.",
        focus: [
          "Use the chapter language to identify, locate, and describe basic states.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to identify, locate, and describe basic states. in a new, meaningful example.",
      },
      {
        id: "es.a1.ser-estar-and-hay.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Permanent/temporary as the sole rule."],
    practices: [
      {
        id: "es.a1.ser-estar-and-hay.practice-1",
        index: 1,
        requirementIds: [
          "es.a1.ser-estar-and-hay.r1",
          "es.a1.ser-estar-and-hay.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.a1.ser-estar-and-hay.practice-2",
        index: 2,
        requirementIds: ["es.a1.ser-estar-and-hay.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.a1.ser-estar-and-hay.practice-3",
        index: 3,
        requirementIds: ["es.a1.ser-estar-and-hay.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.a1.ser-estar-and-hay.practice-4",
        index: 4,
        requirementIds: [
          "es.a1.ser-estar-and-hay.r1",
          "es.a1.ser-estar-and-hay.r2",
          "es.a1.ser-estar-and-hay.r3",
          "es.a1.ser-estar-and-hay.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.a1.everyday-actions",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 1,
    levelLabel: "Beginner 1",
    cefr: "A1",
    title: "Everyday actions",
    outcome: "Talk about routines and immediate actions.",
    familyId: null,
    requirements: [
      {
        id: "es.a1.everyday-actions.r1",
        outcome: "Present regular verbs",
        focus: ["Present regular verbs"],
        acceptableEvidence:
          "The learner understands or produces present regular verbs in a new, meaningful example.",
      },
      {
        id: "es.a1.everyday-actions.r2",
        outcome: "high-frequency irregulars",
        focus: ["high-frequency irregulars"],
        acceptableEvidence:
          "The learner understands or produces high-frequency irregulars in a new, meaningful example.",
      },
      {
        id: "es.a1.everyday-actions.r3",
        outcome: "subject pronoun omission",
        focus: ["subject pronoun omission"],
        acceptableEvidence:
          "The learner understands or produces subject pronoun omission in a new, meaningful example.",
      },
      {
        id: "es.a1.everyday-actions.r4",
        outcome: "personal a in frequent cases",
        focus: ["personal a in frequent cases"],
        acceptableEvidence:
          "The learner understands or produces personal a in frequent cases in a new, meaningful example.",
      },
    ],
    exclude: ["Full irregular inventory."],
    practices: [
      {
        id: "es.a1.everyday-actions.practice-1",
        index: 1,
        requirementIds: [
          "es.a1.everyday-actions.r1",
          "es.a1.everyday-actions.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.a1.everyday-actions.practice-2",
        index: 2,
        requirementIds: [
          "es.a1.everyday-actions.r2",
          "es.a1.everyday-actions.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.a1.everyday-actions.practice-3",
        index: 3,
        requirementIds: [
          "es.a1.everyday-actions.r1",
          "es.a1.everyday-actions.r2",
          "es.a1.everyday-actions.r3",
          "es.a1.everyday-actions.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.a1.wants-needs-and-ability",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 1,
    levelLabel: "Beginner 1",
    cefr: "A1",
    title: "Wants, needs, and ability",
    outcome: "Say what you want, need, can, or must do.",
    familyId: null,
    requirements: [
      {
        id: "es.a1.wants-needs-and-ability.r1",
        outcome: "querer, necesitar, poder, tener que + infinitive",
        focus: ["querer, necesitar, poder, tener que + infinitive"],
        acceptableEvidence:
          "The learner understands or produces querer, necesitar, poder, tener que + infinitive in a new, meaningful example.",
      },
      {
        id: "es.a1.wants-needs-and-ability.r2",
        outcome:
          "Use the chapter language to say what you want, need, can, or must do.",
        focus: [
          "Use the chapter language to say what you want, need, can, or must do.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to say what you want, need, can, or must do. in a new, meaningful example.",
      },
      {
        id: "es.a1.wants-needs-and-ability.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Subjunctive after desire."],
    practices: [
      {
        id: "es.a1.wants-needs-and-ability.practice-1",
        index: 1,
        requirementIds: [
          "es.a1.wants-needs-and-ability.r1",
          "es.a1.wants-needs-and-ability.r2",
          "es.a1.wants-needs-and-ability.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.a1.wants-needs-and-ability.practice-2",
        index: 2,
        requirementIds: [
          "es.a1.wants-needs-and-ability.r1",
          "es.a1.wants-needs-and-ability.r2",
          "es.a1.wants-needs-and-ability.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.a1.ask-and-say-no",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 1,
    levelLabel: "Beginner 1",
    cefr: "A1",
    title: "Ask and say no",
    outcome: "Ask basic questions and negate clearly.",
    familyId: null,
    requirements: [
      {
        id: "es.a1.ask-and-say-no.r1",
        outcome:
          "Interrogatives with accents, intonation, no before the verb, double negative chunks when needed",
        focus: [
          "Interrogatives with accents, intonation, no before the verb, double negative chunks when needed",
        ],
        acceptableEvidence:
          "The learner understands or produces interrogatives with accents, intonation, no before the verb, double negative chunks when needed in a new, meaningful example.",
      },
      {
        id: "es.a1.ask-and-say-no.r2",
        outcome:
          "Use the chapter language to ask basic questions and negate clearly.",
        focus: [
          "Use the chapter language to ask basic questions and negate clearly.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to ask basic questions and negate clearly. in a new, meaningful example.",
      },
      {
        id: "es.a1.ask-and-say-no.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Advanced negative concord analysis."],
    practices: [
      {
        id: "es.a1.ask-and-say-no.practice-1",
        index: 1,
        requirementIds: [
          "es.a1.ask-and-say-no.r1",
          "es.a1.ask-and-say-no.r2",
          "es.a1.ask-and-say-no.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.a1.ask-and-say-no.practice-2",
        index: 2,
        requirementIds: [
          "es.a1.ask-and-say-no.r1",
          "es.a1.ask-and-say-no.r2",
          "es.a1.ask-and-say-no.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.a1.likes-and-reactions",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 1,
    levelLabel: "Beginner 1",
    cefr: "A1",
    title: "Likes and reactions",
    outcome: "Express preferences and simple reactions.",
    familyId: null,
    requirements: [
      {
        id: "es.a1.likes-and-reactions.r1",
        outcome: "gustar and similar patterns",
        focus: ["gustar and similar patterns"],
        acceptableEvidence:
          "The learner understands or produces gustar and similar patterns in a new, meaningful example.",
      },
      {
        id: "es.a1.likes-and-reactions.r2",
        outcome: "me gusta vs me gustan",
        focus: ["me gusta vs me gustan"],
        acceptableEvidence:
          "The learner understands or produces me gusta vs me gustan in a new, meaningful example.",
      },
      {
        id: "es.a1.likes-and-reactions.r3",
        outcome: "indirect pronouns in chunks",
        focus: ["indirect pronouns in chunks"],
        acceptableEvidence:
          "The learner understands or produces indirect pronouns in chunks in a new, meaningful example.",
      },
    ],
    exclude: ["Full reverse-construction terminology."],
    practices: [
      {
        id: "es.a1.likes-and-reactions.practice-1",
        index: 1,
        requirementIds: [
          "es.a1.likes-and-reactions.r1",
          "es.a1.likes-and-reactions.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.a1.likes-and-reactions.practice-2",
        index: 2,
        requirementIds: ["es.a1.likes-and-reactions.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.a1.likes-and-reactions.practice-3",
        index: 3,
        requirementIds: [
          "es.a1.likes-and-reactions.r1",
          "es.a1.likes-and-reactions.r2",
          "es.a1.likes-and-reactions.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.a1.describe-people-and-things",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 1,
    levelLabel: "Beginner 1",
    cefr: "A1",
    title: "Describe people and things",
    outcome: "Give a short useful description.",
    familyId: null,
    requirements: [
      {
        id: "es.a1.describe-people-and-things.r1",
        outcome: "Adjective agreement and typical placement",
        focus: ["Adjective agreement and typical placement"],
        acceptableEvidence:
          "The learner understands or produces adjective agreement and typical placement in a new, meaningful example.",
      },
      {
        id: "es.a1.describe-people-and-things.r2",
        outcome: "muy",
        focus: ["muy"],
        acceptableEvidence:
          "The learner understands or produces muy in a new, meaningful example.",
      },
      {
        id: "es.a1.describe-people-and-things.r3",
        outcome: "possessives and demonstratives",
        focus: ["possessives and demonstratives"],
        acceptableEvidence:
          "The learner understands or produces possessives and demonstratives in a new, meaningful example.",
      },
    ],
    exclude: ["Stylistic preposed adjectives."],
    practices: [
      {
        id: "es.a1.describe-people-and-things.practice-1",
        index: 1,
        requirementIds: [
          "es.a1.describe-people-and-things.r1",
          "es.a1.describe-people-and-things.r2",
          "es.a1.describe-people-and-things.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.a1.describe-people-and-things.practice-2",
        index: 2,
        requirementIds: [
          "es.a1.describe-people-and-things.r1",
          "es.a1.describe-people-and-things.r2",
          "es.a1.describe-people-and-things.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.a1.numbers-prices-and-amounts",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 1,
    levelLabel: "Beginner 1",
    cefr: "A1",
    title: "Numbers, prices, and amounts",
    outcome: "Understand and say common prices and quantities.",
    familyId: null,
    requirements: [
      {
        id: "es.a1.numbers-prices-and-amounts.r1",
        outcome: "0-100, gender in uno/una, currency, measurements, cuánto",
        focus: ["0-100, gender in uno/una, currency, measurements, cuánto"],
        acceptableEvidence:
          "The learner understands or produces 0-100, gender in uno/una, currency, measurements, cuánto in a new, meaningful example.",
      },
      {
        id: "es.a1.numbers-prices-and-amounts.r2",
        outcome:
          "Use the chapter language to understand and say common prices and quantities.",
        focus: [
          "Use the chapter language to understand and say common prices and quantities.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to understand and say common prices and quantities. in a new, meaningful example.",
      },
      {
        id: "es.a1.numbers-prices-and-amounts.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Large-number regional naming at once."],
    practices: [
      {
        id: "es.a1.numbers-prices-and-amounts.practice-1",
        index: 1,
        requirementIds: [
          "es.a1.numbers-prices-and-amounts.r1",
          "es.a1.numbers-prices-and-amounts.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.a1.numbers-prices-and-amounts.practice-2",
        index: 2,
        requirementIds: ["es.a1.numbers-prices-and-amounts.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.a1.numbers-prices-and-amounts.practice-3",
        index: 3,
        requirementIds: [
          "es.a1.numbers-prices-and-amounts.r1",
          "es.a1.numbers-prices-and-amounts.r2",
          "es.a1.numbers-prices-and-amounts.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.a1.time-and-dates",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 1,
    levelLabel: "Beginner 1",
    cefr: "A1",
    title: "Time and dates",
    outcome: "Arrange a simple time and date.",
    familyId: null,
    requirements: [
      {
        id: "es.a1.time-and-dates.r1",
        outcome: "es la/son las, days, months, dates, a las, hoy/mañana/ayer",
        focus: ["es la/son las, days, months, dates, a las, hoy/mañana/ayer"],
        acceptableEvidence:
          "The learner understands or produces es la/son las, days, months, dates, a las, hoy/mañana/ayer in a new, meaningful example.",
      },
      {
        id: "es.a1.time-and-dates.r2",
        outcome: "Use the chapter language to arrange a simple time and date.",
        focus: ["Use the chapter language to arrange a simple time and date."],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to arrange a simple time and date. in a new, meaningful example.",
      },
      {
        id: "es.a1.time-and-dates.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["All regional calendar conventions."],
    practices: [
      {
        id: "es.a1.time-and-dates.practice-1",
        index: 1,
        requirementIds: [
          "es.a1.time-and-dates.r1",
          "es.a1.time-and-dates.r2",
          "es.a1.time-and-dates.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.a1.time-and-dates.practice-2",
        index: 2,
        requirementIds: [
          "es.a1.time-and-dates.r1",
          "es.a1.time-and-dates.r2",
          "es.a1.time-and-dates.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.a2.completed-past-events",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 2,
    levelLabel: "Beginner 2",
    cefr: "A2",
    title: "Completed past events",
    outcome: "Report a finished event in a bounded time.",
    familyId: null,
    requirements: [
      {
        id: "es.a2.completed-past-events.r1",
        outcome: "Preterite/pretérito indefinido",
        focus: ["Preterite/pretérito indefinido"],
        acceptableEvidence:
          "The learner understands or produces preterite/pretérito indefinido in a new, meaningful example.",
      },
      {
        id: "es.a2.completed-past-events.r2",
        outcome: "high-frequency irregulars",
        focus: ["high-frequency irregulars"],
        acceptableEvidence:
          "The learner understands or produces high-frequency irregulars in a new, meaningful example.",
      },
      {
        id: "es.a2.completed-past-events.r3",
        outcome: "time markers",
        focus: ["time markers"],
        acceptableEvidence:
          "The learner understands or produces time markers in a new, meaningful example.",
      },
    ],
    exclude: ["Every irregular stem in one lesson."],
    practices: [
      {
        id: "es.a2.completed-past-events.practice-1",
        index: 1,
        requirementIds: ["es.a2.completed-past-events.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.a2.completed-past-events.practice-2",
        index: 2,
        requirementIds: ["es.a2.completed-past-events.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.a2.completed-past-events.practice-3",
        index: 3,
        requirementIds: ["es.a2.completed-past-events.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.a2.completed-past-events.practice-4",
        index: 4,
        requirementIds: [
          "es.a2.completed-past-events.r1",
          "es.a2.completed-past-events.r2",
          "es.a2.completed-past-events.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.a2.experience-connected-to-now",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 2,
    levelLabel: "Beginner 2",
    cefr: "A2",
    title: "Experience connected to now",
    outcome: "Talk about what has happened or been done.",
    familyId: null,
    requirements: [
      {
        id: "es.a2.experience-connected-to-now.r1",
        outcome: "Present perfect and participles",
        focus: ["Present perfect and participles"],
        acceptableEvidence:
          "The learner understands or produces present perfect and participles in a new, meaningful example.",
      },
      {
        id: "es.a2.experience-connected-to-now.r2",
        outcome:
          "contrast links to the present with bounded completed past events",
        focus: [
          "contrast links to the present with bounded completed past events",
        ],
        acceptableEvidence:
          "The learner understands or produces contrast links to the present with bounded completed past events in a new, meaningful example.",
      },
      {
        id: "es.a2.experience-connected-to-now.r3",
        outcome:
          "Use the chapter language to talk about what has happened or been done.",
        focus: [
          "Use the chapter language to talk about what has happened or been done.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to talk about what has happened or been done. in a new, meaningful example.",
      },
      {
        id: "es.a2.experience-connected-to-now.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Declaring one variety universally correct."],
    practices: [
      {
        id: "es.a2.experience-connected-to-now.practice-1",
        index: 1,
        requirementIds: [
          "es.a2.experience-connected-to-now.r1",
          "es.a2.experience-connected-to-now.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.a2.experience-connected-to-now.practice-2",
        index: 2,
        requirementIds: [
          "es.a2.experience-connected-to-now.r2",
          "es.a2.experience-connected-to-now.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.a2.experience-connected-to-now.practice-3",
        index: 3,
        requirementIds: [
          "es.a2.experience-connected-to-now.r1",
          "es.a2.experience-connected-to-now.r2",
          "es.a2.experience-connected-to-now.r3",
          "es.a2.experience-connected-to-now.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.a2.background-and-habit-in-the-past",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 2,
    levelLabel: "Beginner 2",
    cefr: "A2",
    title: "Background and habit in the past",
    outcome: "Describe ongoing states and repeated past actions.",
    familyId: null,
    requirements: [
      {
        id: "es.a2.background-and-habit-in-the-past.r1",
        outcome: "Imperfect",
        focus: ["Imperfect"],
        acceptableEvidence:
          "The learner understands or produces imperfect in a new, meaningful example.",
      },
      {
        id: "es.a2.background-and-habit-in-the-past.r2",
        outcome: "first contrast with completed events",
        focus: ["first contrast with completed events"],
        acceptableEvidence:
          "The learner understands or produces first contrast with completed events in a new, meaningful example.",
      },
      {
        id: "es.a2.background-and-habit-in-the-past.r3",
        outcome:
          "Use the chapter language to describe ongoing states and repeated past actions.",
        focus: [
          "Use the chapter language to describe ongoing states and repeated past actions.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to describe ongoing states and repeated past actions. in a new, meaningful example.",
      },
      {
        id: "es.a2.background-and-habit-in-the-past.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Dense aspect terminology."],
    practices: [
      {
        id: "es.a2.background-and-habit-in-the-past.practice-1",
        index: 1,
        requirementIds: [
          "es.a2.background-and-habit-in-the-past.r1",
          "es.a2.background-and-habit-in-the-past.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.a2.background-and-habit-in-the-past.practice-2",
        index: 2,
        requirementIds: [
          "es.a2.background-and-habit-in-the-past.r2",
          "es.a2.background-and-habit-in-the-past.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.a2.background-and-habit-in-the-past.practice-3",
        index: 3,
        requirementIds: [
          "es.a2.background-and-habit-in-the-past.r1",
          "es.a2.background-and-habit-in-the-past.r2",
          "es.a2.background-and-habit-in-the-past.r3",
          "es.a2.background-and-habit-in-the-past.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.a2.everyday-reflexive-actions",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 2,
    levelLabel: "Beginner 2",
    cefr: "A2",
    title: "Everyday reflexive actions",
    outcome: "Talk about routines and reciprocal actions.",
    familyId: null,
    requirements: [
      {
        id: "es.a2.everyday-reflexive-actions.r1",
        outcome:
          "Reflexive pronouns, placement, common pronominal verbs, se meaning changes as encountered",
        focus: [
          "Reflexive pronouns, placement, common pronominal verbs, se meaning changes as encountered",
        ],
        acceptableEvidence:
          "The learner understands or produces reflexive pronouns, placement, common pronominal verbs, se meaning changes as encountered in a new, meaningful example.",
      },
      {
        id: "es.a2.everyday-reflexive-actions.r2",
        outcome:
          "Use the chapter language to talk about routines and reciprocal actions.",
        focus: [
          "Use the chapter language to talk about routines and reciprocal actions.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to talk about routines and reciprocal actions. in a new, meaningful example.",
      },
      {
        id: "es.a2.everyday-reflexive-actions.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["All uses of se."],
    practices: [
      {
        id: "es.a2.everyday-reflexive-actions.practice-1",
        index: 1,
        requirementIds: [
          "es.a2.everyday-reflexive-actions.r1",
          "es.a2.everyday-reflexive-actions.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.a2.everyday-reflexive-actions.practice-2",
        index: 2,
        requirementIds: ["es.a2.everyday-reflexive-actions.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.a2.everyday-reflexive-actions.practice-3",
        index: 3,
        requirementIds: [
          "es.a2.everyday-reflexive-actions.r1",
          "es.a2.everyday-reflexive-actions.r2",
          "es.a2.everyday-reflexive-actions.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.a2.refer-to-people-and-things",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 2,
    levelLabel: "Beginner 2",
    cefr: "A2",
    title: "Refer to people and things",
    outcome: "Avoid repeating a noun in simple speech.",
    familyId: null,
    requirements: [
      {
        id: "es.a2.refer-to-people-and-things.r1",
        outcome: "Direct and indirect object pronouns",
        focus: ["Direct and indirect object pronouns"],
        acceptableEvidence:
          "The learner understands or produces direct and indirect object pronouns in a new, meaningful example.",
      },
      {
        id: "es.a2.refer-to-people-and-things.r2",
        outcome: "le vs lo/la",
        focus: ["le vs lo/la"],
        acceptableEvidence:
          "The learner understands or produces le vs lo/la in a new, meaningful example.",
      },
      {
        id: "es.a2.refer-to-people-and-things.r3",
        outcome: "personal a",
        focus: ["personal a"],
        acceptableEvidence:
          "The learner understands or produces personal a in a new, meaningful example.",
      },
      {
        id: "es.a2.refer-to-people-and-things.r4",
        outcome: "standard object reference with explicit antecedents",
        focus: ["standard object reference with explicit antecedents"],
        acceptableEvidence:
          "The learner understands or produces standard object reference with explicit antecedents in a new, meaningful example.",
      },
    ],
    exclude: ["Policing regional leísmo before comprehension."],
    practices: [
      {
        id: "es.a2.refer-to-people-and-things.practice-1",
        index: 1,
        requirementIds: [
          "es.a2.refer-to-people-and-things.r1",
          "es.a2.refer-to-people-and-things.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.a2.refer-to-people-and-things.practice-2",
        index: 2,
        requirementIds: ["es.a2.refer-to-people-and-things.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.a2.refer-to-people-and-things.practice-3",
        index: 3,
        requirementIds: ["es.a2.refer-to-people-and-things.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.a2.refer-to-people-and-things.practice-4",
        index: 4,
        requirementIds: [
          "es.a2.refer-to-people-and-things.r1",
          "es.a2.refer-to-people-and-things.r2",
          "es.a2.refer-to-people-and-things.r3",
          "es.a2.refer-to-people-and-things.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.a2.places-and-movement",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 2,
    levelLabel: "Beginner 2",
    cefr: "A2",
    title: "Places and movement",
    outcome: "Explain where something is and where someone goes.",
    familyId: null,
    requirements: [
      {
        id: "es.a2.places-and-movement.r1",
        outcome: "a, de, en, por",
        focus: ["a, de, en, por"],
        acceptableEvidence:
          "The learner understands or produces a, de, en, por in a new, meaningful example.",
      },
      {
        id: "es.a2.places-and-movement.r2",
        outcome: "ir a",
        focus: ["ir a"],
        acceptableEvidence:
          "The learner understands or produces ir a in a new, meaningful example.",
      },
      {
        id: "es.a2.places-and-movement.r3",
        outcome: "contractions al/del",
        focus: ["contractions al/del"],
        acceptableEvidence:
          "The learner understands or produces contractions al/del in a new, meaningful example.",
      },
    ],
    exclude: ["Teaching prepositions as English equivalents."],
    practices: [
      {
        id: "es.a2.places-and-movement.practice-1",
        index: 1,
        requirementIds: [
          "es.a2.places-and-movement.r1",
          "es.a2.places-and-movement.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.a2.places-and-movement.practice-2",
        index: 2,
        requirementIds: ["es.a2.places-and-movement.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.a2.places-and-movement.practice-3",
        index: 3,
        requirementIds: [
          "es.a2.places-and-movement.r1",
          "es.a2.places-and-movement.r2",
          "es.a2.places-and-movement.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.a2.requests-and-commands",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 2,
    levelLabel: "Beginner 2",
    cefr: "A2",
    title: "Requests and commands",
    outcome: "Ask someone to do or not do something.",
    familyId: null,
    requirements: [
      {
        id: "es.a2.requests-and-commands.r1",
        outcome:
          "Informal affirmative and negative commands in high-frequency forms",
        focus: [
          "Informal affirmative and negative commands in high-frequency forms",
        ],
        acceptableEvidence:
          "The learner understands or produces informal affirmative and negative commands in high-frequency forms in a new, meaningful example.",
      },
      {
        id: "es.a2.requests-and-commands.r2",
        outcome: "attached vs preceding pronouns",
        focus: ["attached vs preceding pronouns"],
        acceptableEvidence:
          "The learner understands or produces attached vs preceding pronouns in a new, meaningful example.",
      },
      {
        id: "es.a2.requests-and-commands.r3",
        outcome:
          "Use the chapter language to ask someone to do or not do something.",
        focus: [
          "Use the chapter language to ask someone to do or not do something.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to ask someone to do or not do something. in a new, meaningful example.",
      },
      {
        id: "es.a2.requests-and-commands.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Complete command paradigms."],
    practices: [
      {
        id: "es.a2.requests-and-commands.practice-1",
        index: 1,
        requirementIds: [
          "es.a2.requests-and-commands.r1",
          "es.a2.requests-and-commands.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.a2.requests-and-commands.practice-2",
        index: 2,
        requirementIds: [
          "es.a2.requests-and-commands.r2",
          "es.a2.requests-and-commands.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.a2.requests-and-commands.practice-3",
        index: 3,
        requirementIds: [
          "es.a2.requests-and-commands.r1",
          "es.a2.requests-and-commands.r2",
          "es.a2.requests-and-commands.r3",
          "es.a2.requests-and-commands.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.a2.plans-and-near-future",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 2,
    levelLabel: "Beginner 2",
    cefr: "A2",
    title: "Plans and near future",
    outcome: "Explain intentions and likely next actions.",
    familyId: null,
    requirements: [
      {
        id: "es.a2.plans-and-near-future.r1",
        outcome: "ir a + infinitive",
        focus: ["ir a + infinitive"],
        acceptableEvidence:
          "The learner understands or produces ir a + infinitive in a new, meaningful example.",
      },
      {
        id: "es.a2.plans-and-near-future.r2",
        outcome: "present for schedules",
        focus: ["present for schedules"],
        acceptableEvidence:
          "The learner understands or produces present for schedules in a new, meaningful example.",
      },
      {
        id: "es.a2.plans-and-near-future.r3",
        outcome: "introduce simple future for prediction",
        focus: ["introduce simple future for prediction"],
        acceptableEvidence:
          "The learner understands or produces introduce simple future for prediction in a new, meaningful example.",
      },
    ],
    exclude: ["Forced future use where present is natural."],
    practices: [
      {
        id: "es.a2.plans-and-near-future.practice-1",
        index: 1,
        requirementIds: [
          "es.a2.plans-and-near-future.r1",
          "es.a2.plans-and-near-future.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.a2.plans-and-near-future.practice-2",
        index: 2,
        requirementIds: ["es.a2.plans-and-near-future.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.a2.plans-and-near-future.practice-3",
        index: 3,
        requirementIds: [
          "es.a2.plans-and-near-future.r1",
          "es.a2.plans-and-near-future.r2",
          "es.a2.plans-and-near-future.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.a2.compare-and-choose",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 2,
    levelLabel: "Beginner 2",
    cefr: "A2",
    title: "Compare and choose",
    outcome: "Compare alternatives and state a preference.",
    familyId: null,
    requirements: [
      {
        id: "es.a2.compare-and-choose.r1",
        outcome: "más/menos ..",
        focus: ["más/menos .."],
        acceptableEvidence:
          "The learner understands or produces más/menos .. in a new, meaningful example.",
      },
      {
        id: "es.a2.compare-and-choose.r2",
        outcome: "que, tan ..",
        focus: ["que, tan .."],
        acceptableEvidence:
          "The learner understands or produces que, tan .. in a new, meaningful example.",
      },
      {
        id: "es.a2.compare-and-choose.r3",
        outcome: "como, superlative, mejor/peor",
        focus: ["como, superlative, mejor/peor"],
        acceptableEvidence:
          "The learner understands or produces como, superlative, mejor/peor in a new, meaningful example.",
      },
    ],
    exclude: ["Rare comparative forms."],
    practices: [
      {
        id: "es.a2.compare-and-choose.practice-1",
        index: 1,
        requirementIds: [
          "es.a2.compare-and-choose.r1",
          "es.a2.compare-and-choose.r2",
          "es.a2.compare-and-choose.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.a2.compare-and-choose.practice-2",
        index: 2,
        requirementIds: [
          "es.a2.compare-and-choose.r1",
          "es.a2.compare-and-choose.r2",
          "es.a2.compare-and-choose.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.a2.por-and-para",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 2,
    levelLabel: "Beginner 2",
    cefr: "A2",
    title: "Por and para",
    outcome: "Express a useful reason, route, recipient, or purpose.",
    familyId: null,
    requirements: [
      {
        id: "es.a2.por-and-para.r1",
        outcome:
          "High-frequency contrasts taught by intended meaning and chunks",
        focus: [
          "High-frequency contrasts taught by intended meaning and chunks",
        ],
        acceptableEvidence:
          "The learner understands or produces high-frequency contrasts taught by intended meaning and chunks in a new, meaningful example.",
      },
      {
        id: "es.a2.por-and-para.r2",
        outcome:
          "Use the chapter language to express a useful reason, route, recipient, or purpose.",
        focus: [
          "Use the chapter language to express a useful reason, route, recipient, or purpose.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to express a useful reason, route, recipient, or purpose. in a new, meaningful example.",
      },
      {
        id: "es.a2.por-and-para.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["One English gloss per preposition or exhaustive rule charts."],
    practices: [
      {
        id: "es.a2.por-and-para.practice-1",
        index: 1,
        requirementIds: ["es.a2.por-and-para.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.a2.por-and-para.practice-2",
        index: 2,
        requirementIds: ["es.a2.por-and-para.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.a2.por-and-para.practice-3",
        index: 3,
        requirementIds: ["es.a2.por-and-para.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.a2.por-and-para.practice-4",
        index: 4,
        requirementIds: [
          "es.a2.por-and-para.r1",
          "es.a2.por-and-para.r2",
          "es.a2.por-and-para.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.b1.tell-a-coherent-past-story",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 3,
    levelLabel: "Intermediate 1",
    cefr: "B1",
    title: "Tell a coherent past story",
    outcome: "Move between background, event, and earlier event.",
    familyId: null,
    requirements: [
      {
        id: "es.b1.tell-a-coherent-past-story.r1",
        outcome: "Preterite vs imperfect",
        focus: ["Preterite vs imperfect"],
        acceptableEvidence:
          "The learner understands or produces preterite vs imperfect in a new, meaningful example.",
      },
      {
        id: "es.b1.tell-a-coherent-past-story.r2",
        outcome: "pluperfect",
        focus: ["pluperfect"],
        acceptableEvidence:
          "The learner understands or produces pluperfect in a new, meaningful example.",
      },
      {
        id: "es.b1.tell-a-coherent-past-story.r3",
        outcome: "temporal framing",
        focus: ["temporal framing"],
        acceptableEvidence:
          "The learner understands or produces temporal framing in a new, meaningful example.",
      },
      {
        id: "es.b1.tell-a-coherent-past-story.r4",
        outcome: "the relation of the event to the present",
        focus: ["the relation of the event to the present"],
        acceptableEvidence:
          "The learner understands or produces the relation of the event to the present in a new, meaningful example.",
      },
    ],
    exclude: ["A single pan-Hispanic narrative norm."],
    practices: [
      {
        id: "es.b1.tell-a-coherent-past-story.practice-1",
        index: 1,
        requirementIds: [
          "es.b1.tell-a-coherent-past-story.r1",
          "es.b1.tell-a-coherent-past-story.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b1.tell-a-coherent-past-story.practice-2",
        index: 2,
        requirementIds: ["es.b1.tell-a-coherent-past-story.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b1.tell-a-coherent-past-story.practice-3",
        index: 3,
        requirementIds: ["es.b1.tell-a-coherent-past-story.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b1.tell-a-coherent-past-story.practice-4",
        index: 4,
        requirementIds: [
          "es.b1.tell-a-coherent-past-story.r1",
          "es.b1.tell-a-coherent-past-story.r2",
          "es.b1.tell-a-coherent-past-story.r3",
          "es.b1.tell-a-coherent-past-story.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.b1.express-influence-and-desire",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 3,
    levelLabel: "Intermediate 1",
    cefr: "B1",
    title: "Express influence and desire",
    outcome: "Say what you want another person to do.",
    familyId: null,
    requirements: [
      {
        id: "es.b1.express-influence-and-desire.r1",
        outcome:
          "Present subjunctive after desire, request, recommendation, and emotion",
        focus: [
          "Present subjunctive after desire, request, recommendation, and emotion",
        ],
        acceptableEvidence:
          "The learner understands or produces present subjunctive after desire, request, recommendation, and emotion in a new, meaningful example.",
      },
      {
        id: "es.b1.express-influence-and-desire.r2",
        outcome: "subject change",
        focus: ["subject change"],
        acceptableEvidence:
          "The learner understands or produces subject change in a new, meaningful example.",
      },
      {
        id: "es.b1.express-influence-and-desire.r3",
        outcome:
          "Use the chapter language to say what you want another person to do.",
        focus: [
          "Use the chapter language to say what you want another person to do.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to say what you want another person to do. in a new, meaningful example.",
      },
      {
        id: "es.b1.express-influence-and-desire.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Alphabetical trigger lists."],
    practices: [
      {
        id: "es.b1.express-influence-and-desire.practice-1",
        index: 1,
        requirementIds: [
          "es.b1.express-influence-and-desire.r1",
          "es.b1.express-influence-and-desire.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b1.express-influence-and-desire.practice-2",
        index: 2,
        requirementIds: ["es.b1.express-influence-and-desire.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b1.express-influence-and-desire.practice-3",
        index: 3,
        requirementIds: ["es.b1.express-influence-and-desire.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b1.express-influence-and-desire.practice-4",
        index: 4,
        requirementIds: [
          "es.b1.express-influence-and-desire.r1",
          "es.b1.express-influence-and-desire.r2",
          "es.b1.express-influence-and-desire.r3",
          "es.b1.express-influence-and-desire.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.b1.express-doubt-and-evaluation",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 3,
    levelLabel: "Intermediate 1",
    cefr: "B1",
    title: "Express doubt and evaluation",
    outcome: "Mark certainty, doubt, possibility, and judgment.",
    familyId: null,
    requirements: [
      {
        id: "es.b1.express-doubt-and-evaluation.r1",
        outcome: "Indicative/subjunctive contrast by speaker stance",
        focus: ["Indicative/subjunctive contrast by speaker stance"],
        acceptableEvidence:
          "The learner understands or produces indicative/subjunctive contrast by speaker stance in a new, meaningful example.",
      },
      {
        id: "es.b1.express-doubt-and-evaluation.r2",
        outcome: "impersonal evaluations",
        focus: ["impersonal evaluations"],
        acceptableEvidence:
          "The learner understands or produces impersonal evaluations in a new, meaningful example.",
      },
      {
        id: "es.b1.express-doubt-and-evaluation.r3",
        outcome:
          "Use the chapter language to mark certainty, doubt, possibility, and judgment.",
        focus: [
          "Use the chapter language to mark certainty, doubt, possibility, and judgment.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to mark certainty, doubt, possibility, and judgment. in a new, meaningful example.",
      },
      {
        id: "es.b1.express-doubt-and-evaluation.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["“Subjunctive equals uncertainty” as a rule."],
    practices: [
      {
        id: "es.b1.express-doubt-and-evaluation.practice-1",
        index: 1,
        requirementIds: [
          "es.b1.express-doubt-and-evaluation.r1",
          "es.b1.express-doubt-and-evaluation.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b1.express-doubt-and-evaluation.practice-2",
        index: 2,
        requirementIds: ["es.b1.express-doubt-and-evaluation.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b1.express-doubt-and-evaluation.practice-3",
        index: 3,
        requirementIds: ["es.b1.express-doubt-and-evaluation.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b1.express-doubt-and-evaluation.practice-4",
        index: 4,
        requirementIds: [
          "es.b1.express-doubt-and-evaluation.r1",
          "es.b1.express-doubt-and-evaluation.r2",
          "es.b1.express-doubt-and-evaluation.r3",
          "es.b1.express-doubt-and-evaluation.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.b1.give-advice-and-imagine",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 3,
    levelLabel: "Intermediate 1",
    cefr: "B1",
    title: "Give advice and imagine",
    outcome: "Make polite requests and discuss possible outcomes.",
    familyId: null,
    requirements: [
      {
        id: "es.b1.give-advice-and-imagine.r1",
        outcome: "Conditional",
        focus: ["Conditional"],
        acceptableEvidence:
          "The learner understands or produces conditional in a new, meaningful example.",
      },
      {
        id: "es.b1.give-advice-and-imagine.r2",
        outcome: "deberías, podrías",
        focus: ["deberías, podrías"],
        acceptableEvidence:
          "The learner understands or produces deberías, podrías in a new, meaningful example.",
      },
      {
        id: "es.b1.give-advice-and-imagine.r3",
        outcome: "future of probability in useful chunks",
        focus: ["future of probability in useful chunks"],
        acceptableEvidence:
          "The learner understands or produces future of probability in useful chunks in a new, meaningful example.",
      },
    ],
    exclude: ["Counterfactual past before the base pattern is stable."],
    practices: [
      {
        id: "es.b1.give-advice-and-imagine.practice-1",
        index: 1,
        requirementIds: [
          "es.b1.give-advice-and-imagine.r1",
          "es.b1.give-advice-and-imagine.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b1.give-advice-and-imagine.practice-2",
        index: 2,
        requirementIds: ["es.b1.give-advice-and-imagine.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b1.give-advice-and-imagine.practice-3",
        index: 3,
        requirementIds: [
          "es.b1.give-advice-and-imagine.r1",
          "es.b1.give-advice-and-imagine.r2",
          "es.b1.give-advice-and-imagine.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.b1.connect-reasons-and-results",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 3,
    levelLabel: "Intermediate 1",
    cefr: "B1",
    title: "Connect reasons and results",
    outcome: "Build a clear multi-sentence explanation.",
    familyId: null,
    requirements: [
      {
        id: "es.b1.connect-reasons-and-results.r1",
        outcome: "Cause, contrast, result, concession, purpose",
        focus: ["Cause, contrast, result, concession, purpose"],
        acceptableEvidence:
          "The learner understands or produces cause, contrast, result, concession, purpose in a new, meaningful example.",
      },
      {
        id: "es.b1.connect-reasons-and-results.r2",
        outcome: "para que + subjunctive",
        focus: ["para que + subjunctive"],
        acceptableEvidence:
          "The learner understands or produces para que + subjunctive in a new, meaningful example.",
      },
      {
        id: "es.b1.connect-reasons-and-results.r3",
        outcome:
          "Use the chapter language to build a clear multi-sentence explanation.",
        focus: [
          "Use the chapter language to build a clear multi-sentence explanation.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to build a clear multi-sentence explanation. in a new, meaningful example.",
      },
      {
        id: "es.b1.connect-reasons-and-results.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Essay connector dumping."],
    practices: [
      {
        id: "es.b1.connect-reasons-and-results.practice-1",
        index: 1,
        requirementIds: [
          "es.b1.connect-reasons-and-results.r1",
          "es.b1.connect-reasons-and-results.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b1.connect-reasons-and-results.practice-2",
        index: 2,
        requirementIds: [
          "es.b1.connect-reasons-and-results.r2",
          "es.b1.connect-reasons-and-results.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b1.connect-reasons-and-results.practice-3",
        index: 3,
        requirementIds: [
          "es.b1.connect-reasons-and-results.r1",
          "es.b1.connect-reasons-and-results.r2",
          "es.b1.connect-reasons-and-results.r3",
          "es.b1.connect-reasons-and-results.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.b1.use-pronouns-together",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 3,
    levelLabel: "Intermediate 1",
    cefr: "B1",
    title: "Use pronouns together",
    outcome: "Produce common two-pronoun combinations.",
    familyId: null,
    requirements: [
      {
        id: "es.b1.use-pronouns-together.r1",
        outcome:
          "se lo, order and placement with finite verbs, infinitives, gerunds, commands",
        focus: [
          "se lo, order and placement with finite verbs, infinitives, gerunds, commands",
        ],
        acceptableEvidence:
          "The learner understands or produces se lo, order and placement with finite verbs, infinitives, gerunds, commands in a new, meaningful example.",
      },
      {
        id: "es.b1.use-pronouns-together.r2",
        outcome:
          "Use the chapter language to produce common two-pronoun combinations.",
        focus: [
          "Use the chapter language to produce common two-pronoun combinations.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to produce common two-pronoun combinations. in a new, meaningful example.",
      },
      {
        id: "es.b1.use-pronouns-together.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Rare combinations with no communicative use."],
    practices: [
      {
        id: "es.b1.use-pronouns-together.practice-1",
        index: 1,
        requirementIds: ["es.b1.use-pronouns-together.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b1.use-pronouns-together.practice-2",
        index: 2,
        requirementIds: ["es.b1.use-pronouns-together.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b1.use-pronouns-together.practice-3",
        index: 3,
        requirementIds: ["es.b1.use-pronouns-together.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b1.use-pronouns-together.practice-4",
        index: 4,
        requirementIds: [
          "es.b1.use-pronouns-together.r1",
          "es.b1.use-pronouns-together.r2",
          "es.b1.use-pronouns-together.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.b1.describe-unknown-or-qualified-things",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 3,
    levelLabel: "Intermediate 1",
    cefr: "B1",
    title: "Describe unknown or qualified things",
    outcome: "Refer to people and things with useful precision.",
    familyId: null,
    requirements: [
      {
        id: "es.b1.describe-unknown-or-qualified-things.r1",
        outcome: "Relative clauses",
        focus: ["Relative clauses"],
        acceptableEvidence:
          "The learner understands or produces relative clauses in a new, meaningful example.",
      },
      {
        id: "es.b1.describe-unknown-or-qualified-things.r2",
        outcome: "indicative/subjunctive with known vs sought referents",
        focus: ["indicative/subjunctive with known vs sought referents"],
        acceptableEvidence:
          "The learner understands or produces indicative/subjunctive with known vs sought referents in a new, meaningful example.",
      },
      {
        id: "es.b1.describe-unknown-or-qualified-things.r3",
        outcome: "que, quien, lo que",
        focus: ["que, quien, lo que"],
        acceptableEvidence:
          "The learner understands or produces que, quien, lo que in a new, meaningful example.",
      },
    ],
    exclude: ["Formal relatives in production."],
    practices: [
      {
        id: "es.b1.describe-unknown-or-qualified-things.practice-1",
        index: 1,
        requirementIds: [
          "es.b1.describe-unknown-or-qualified-things.r1",
          "es.b1.describe-unknown-or-qualified-things.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b1.describe-unknown-or-qualified-things.practice-2",
        index: 2,
        requirementIds: ["es.b1.describe-unknown-or-qualified-things.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b1.describe-unknown-or-qualified-things.practice-3",
        index: 3,
        requirementIds: [
          "es.b1.describe-unknown-or-qualified-things.r1",
          "es.b1.describe-unknown-or-qualified-things.r2",
          "es.b1.describe-unknown-or-qualified-things.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.b1.talk-about-duration-and-change",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 3,
    levelLabel: "Intermediate 1",
    cefr: "B1",
    title: "Talk about duration and change",
    outcome: "Explain how long, since when, and how a state changed.",
    familyId: null,
    requirements: [
      {
        id: "es.b1.talk-about-duration-and-change.r1",
        outcome: "desde/hace/desde hace",
        focus: ["desde/hace/desde hace"],
        acceptableEvidence:
          "The learner understands or produces desde/hace/desde hace in a new, meaningful example.",
      },
      {
        id: "es.b1.talk-about-duration-and-change.r2",
        outcome: "llevar + gerundio",
        focus: ["llevar + gerundio"],
        acceptableEvidence:
          "The learner understands or produces llevar + gerundio in a new, meaningful example.",
      },
      {
        id: "es.b1.talk-about-duration-and-change.r3",
        outcome: "common change-of-state verbs",
        focus: ["common change-of-state verbs"],
        acceptableEvidence:
          "The learner understands or produces common change-of-state verbs in a new, meaningful example.",
      },
    ],
    exclude: ["Treating all “become” verbs as synonyms."],
    practices: [
      {
        id: "es.b1.talk-about-duration-and-change.practice-1",
        index: 1,
        requirementIds: [
          "es.b1.talk-about-duration-and-change.r1",
          "es.b1.talk-about-duration-and-change.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b1.talk-about-duration-and-change.practice-2",
        index: 2,
        requirementIds: ["es.b1.talk-about-duration-and-change.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b1.talk-about-duration-and-change.practice-3",
        index: 3,
        requirementIds: [
          "es.b1.talk-about-duration-and-change.r1",
          "es.b1.talk-about-duration-and-change.r2",
          "es.b1.talk-about-duration-and-change.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.b1.report-speech-and-messages",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 3,
    levelLabel: "Intermediate 1",
    cefr: "B1",
    title: "Report speech and messages",
    outcome: "Relay what someone said or asked.",
    familyId: null,
    requirements: [
      {
        id: "es.b1.report-speech-and-messages.r1",
        outcome:
          "Reporting verbs, pronoun/deictic adjustment, tense perspective, indirect questions",
        focus: [
          "Reporting verbs, pronoun/deictic adjustment, tense perspective, indirect questions",
        ],
        acceptableEvidence:
          "The learner understands or produces reporting verbs, pronoun/deictic adjustment, tense perspective, indirect questions in a new, meaningful example.",
      },
      {
        id: "es.b1.report-speech-and-messages.r2",
        outcome:
          "Use the chapter language to relay what someone said or asked.",
        focus: [
          "Use the chapter language to relay what someone said or asked.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to relay what someone said or asked. in a new, meaningful example.",
      },
      {
        id: "es.b1.report-speech-and-messages.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Automatic English-style backshift."],
    practices: [
      {
        id: "es.b1.report-speech-and-messages.practice-1",
        index: 1,
        requirementIds: [
          "es.b1.report-speech-and-messages.r1",
          "es.b1.report-speech-and-messages.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b1.report-speech-and-messages.practice-2",
        index: 2,
        requirementIds: ["es.b1.report-speech-and-messages.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b1.report-speech-and-messages.practice-3",
        index: 3,
        requirementIds: [
          "es.b1.report-speech-and-messages.r1",
          "es.b1.report-speech-and-messages.r2",
          "es.b1.report-speech-and-messages.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.b1.choose-social-register",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 3,
    levelLabel: "Intermediate 1",
    cefr: "B1",
    title: "Choose social register",
    outcome: "Move between ordinary tú, usted, and group address.",
    familyId: null,
    requirements: [
      {
        id: "es.b1.choose-social-register.r1",
        outcome: "Requests, softeners, address forms",
        focus: ["Requests, softeners, address forms"],
        acceptableEvidence:
          "The learner understands or produces requests, softeners, address forms in a new, meaningful example.",
      },
      {
        id: "es.b1.choose-social-register.r2",
        outcome: "standard singular and plural informal/formal address",
        focus: ["standard singular and plural informal/formal address"],
        acceptableEvidence:
          "The learner understands or produces standard singular and plural informal/formal address in a new, meaningful example.",
      },
      {
        id: "es.b1.choose-social-register.r3",
        outcome:
          "Use the chapter language to move between ordinary tú, usted, and group address.",
        focus: [
          "Use the chapter language to move between ordinary tú, usted, and group address.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to move between ordinary tú, usted, and group address. in a new, meaningful example.",
      },
      {
        id: "es.b1.choose-social-register.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Mixing varieties as decoration."],
    practices: [
      {
        id: "es.b1.choose-social-register.practice-1",
        index: 1,
        requirementIds: [
          "es.b1.choose-social-register.r1",
          "es.b1.choose-social-register.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b1.choose-social-register.practice-2",
        index: 2,
        requirementIds: [
          "es.b1.choose-social-register.r2",
          "es.b1.choose-social-register.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b1.choose-social-register.practice-3",
        index: 3,
        requirementIds: [
          "es.b1.choose-social-register.r1",
          "es.b1.choose-social-register.r2",
          "es.b1.choose-social-register.r3",
          "es.b1.choose-social-register.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.b2.hypothesize-and-regret",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 4,
    levelLabel: "Intermediate 2",
    cefr: "B2",
    title: "Hypothesize and regret",
    outcome: "Discuss possible, unreal, and past counterfactual situations.",
    familyId: null,
    requirements: [
      {
        id: "es.b2.hypothesize-and-regret.r1",
        outcome: "Imperfect/pluperfect subjunctive",
        focus: ["Imperfect/pluperfect subjunctive"],
        acceptableEvidence:
          "The learner understands or produces imperfect/pluperfect subjunctive in a new, meaningful example.",
      },
      {
        id: "es.b2.hypothesize-and-regret.r2",
        outcome: "conditional combinations",
        focus: ["conditional combinations"],
        acceptableEvidence:
          "The learner understands or produces conditional combinations in a new, meaningful example.",
      },
      {
        id: "es.b2.hypothesize-and-regret.r3",
        outcome: "si clauses",
        focus: ["si clauses"],
        acceptableEvidence:
          "The learner understands or produces si clauses in a new, meaningful example.",
      },
    ],
    exclude: ["Terminology before meaning."],
    practices: [
      {
        id: "es.b2.hypothesize-and-regret.practice-1",
        index: 1,
        requirementIds: ["es.b2.hypothesize-and-regret.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b2.hypothesize-and-regret.practice-2",
        index: 2,
        requirementIds: ["es.b2.hypothesize-and-regret.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b2.hypothesize-and-regret.practice-3",
        index: 3,
        requirementIds: ["es.b2.hypothesize-and-regret.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b2.hypothesize-and-regret.practice-4",
        index: 4,
        requirementIds: [
          "es.b2.hypothesize-and-regret.r1",
          "es.b2.hypothesize-and-regret.r2",
          "es.b2.hypothesize-and-regret.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.b2.keep-mood-and-time-aligned",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 4,
    levelLabel: "Intermediate 2",
    cefr: "B2",
    title: "Keep mood and time aligned",
    outcome: "Sustain stance across complex sentences.",
    familyId: null,
    requirements: [
      {
        id: "es.b2.keep-mood-and-time-aligned.r1",
        outcome:
          "Subjunctive tense sequence, time clauses, concession, purpose, reported perspective",
        focus: [
          "Subjunctive tense sequence, time clauses, concession, purpose, reported perspective",
        ],
        acceptableEvidence:
          "The learner understands or produces subjunctive tense sequence, time clauses, concession, purpose, reported perspective in a new, meaningful example.",
      },
      {
        id: "es.b2.keep-mood-and-time-aligned.r2",
        outcome:
          "Use the chapter language to sustain stance across complex sentences.",
        focus: [
          "Use the chapter language to sustain stance across complex sentences.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to sustain stance across complex sentences. in a new, meaningful example.",
      },
      {
        id: "es.b2.keep-mood-and-time-aligned.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Treating variable mood choices as simple mistakes."],
    practices: [
      {
        id: "es.b2.keep-mood-and-time-aligned.practice-1",
        index: 1,
        requirementIds: ["es.b2.keep-mood-and-time-aligned.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b2.keep-mood-and-time-aligned.practice-2",
        index: 2,
        requirementIds: ["es.b2.keep-mood-and-time-aligned.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b2.keep-mood-and-time-aligned.practice-3",
        index: 3,
        requirementIds: ["es.b2.keep-mood-and-time-aligned.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b2.keep-mood-and-time-aligned.practice-4",
        index: 4,
        requirementIds: [
          "es.b2.keep-mood-and-time-aligned.r1",
          "es.b2.keep-mood-and-time-aligned.r2",
          "es.b2.keep-mood-and-time-aligned.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.b2.use-se-without-confusion",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 4,
    levelLabel: "Intermediate 2",
    cefr: "B2",
    title: "Use se without confusion",
    outcome:
      "Express impersonal, passive, reflexive, reciprocal, and accidental meanings.",
    familyId: null,
    requirements: [
      {
        id: "es.b2.use-se-without-confusion.r1",
        outcome: "se constructions",
        focus: ["se constructions"],
        acceptableEvidence:
          "The learner understands or produces se constructions in a new, meaningful example.",
      },
      {
        id: "es.b2.use-se-without-confusion.r2",
        outcome: "agreement",
        focus: ["agreement"],
        acceptableEvidence:
          "The learner understands or produces agreement in a new, meaningful example.",
      },
      {
        id: "es.b2.use-se-without-confusion.r3",
        outcome: "se me cayó and responsibility framing",
        focus: ["se me cayó and responsibility framing"],
        acceptableEvidence:
          "The learner understands or produces se me cayó and responsibility framing in a new, meaningful example.",
      },
    ],
    exclude: ["Every lexical pronominal verb in one chapter."],
    practices: [
      {
        id: "es.b2.use-se-without-confusion.practice-1",
        index: 1,
        requirementIds: ["es.b2.use-se-without-confusion.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b2.use-se-without-confusion.practice-2",
        index: 2,
        requirementIds: ["es.b2.use-se-without-confusion.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b2.use-se-without-confusion.practice-3",
        index: 3,
        requirementIds: ["es.b2.use-se-without-confusion.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b2.use-se-without-confusion.practice-4",
        index: 4,
        requirementIds: [
          "es.b2.use-se-without-confusion.r1",
          "es.b2.use-se-without-confusion.r2",
          "es.b2.use-se-without-confusion.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.b2.focus-the-right-information",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 4,
    levelLabel: "Intermediate 2",
    cefr: "B2",
    title: "Focus the right information",
    outcome: "Present old, new, and contrasted information naturally.",
    familyId: null,
    requirements: [
      {
        id: "es.b2.focus-the-right-information.r1",
        outcome:
          "Clitic doubling where normal, topicalization, clefts, subject placement, prosody",
        focus: [
          "Clitic doubling where normal, topicalization, clefts, subject placement, prosody",
        ],
        acceptableEvidence:
          "The learner understands or produces clitic doubling where normal, topicalization, clefts, subject placement, prosody in a new, meaningful example.",
      },
      {
        id: "es.b2.focus-the-right-information.r2",
        outcome:
          "Use the chapter language to present old, new, and contrasted information naturally.",
        focus: [
          "Use the chapter language to present old, new, and contrasted information naturally.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to present old, new, and contrasted information naturally. in a new, meaningful example.",
      },
      {
        id: "es.b2.focus-the-right-information.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Applying one regional doubling pattern everywhere."],
    practices: [
      {
        id: "es.b2.focus-the-right-information.practice-1",
        index: 1,
        requirementIds: [
          "es.b2.focus-the-right-information.r1",
          "es.b2.focus-the-right-information.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b2.focus-the-right-information.practice-2",
        index: 2,
        requirementIds: ["es.b2.focus-the-right-information.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b2.focus-the-right-information.practice-3",
        index: 3,
        requirementIds: [
          "es.b2.focus-the-right-information.r1",
          "es.b2.focus-the-right-information.r2",
          "es.b2.focus-the-right-information.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.b2.develop-an-argument",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 4,
    levelLabel: "Intermediate 2",
    cefr: "B2",
    title: "Develop an argument",
    outcome: "Support, qualify, concede, and conclude.",
    familyId: null,
    requirements: [
      {
        id: "es.b2.develop-an-argument.r1",
        outcome:
          "Discourse organizers, stance expressions, reference chains, reformulation",
        focus: [
          "Discourse organizers, stance expressions, reference chains, reformulation",
        ],
        acceptableEvidence:
          "The learner understands or produces discourse organizers, stance expressions, reference chains, reformulation in a new, meaningful example.",
      },
      {
        id: "es.b2.develop-an-argument.r2",
        outcome:
          "Use the chapter language to support, qualify, concede, and conclude.",
        focus: [
          "Use the chapter language to support, qualify, concede, and conclude.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to support, qualify, concede, and conclude. in a new, meaningful example.",
      },
      {
        id: "es.b2.develop-an-argument.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Over-formal essay speech."],
    practices: [
      {
        id: "es.b2.develop-an-argument.practice-1",
        index: 1,
        requirementIds: [
          "es.b2.develop-an-argument.r1",
          "es.b2.develop-an-argument.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b2.develop-an-argument.practice-2",
        index: 2,
        requirementIds: ["es.b2.develop-an-argument.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b2.develop-an-argument.practice-3",
        index: 3,
        requirementIds: [
          "es.b2.develop-an-argument.r1",
          "es.b2.develop-an-argument.r2",
          "es.b2.develop-an-argument.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.b2.calibrate-certainty",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 4,
    levelLabel: "Intermediate 2",
    cefr: "B2",
    title: "Calibrate certainty",
    outcome: "Distinguish fact, inference, report, and speculation.",
    familyId: null,
    requirements: [
      {
        id: "es.b2.calibrate-certainty.r1",
        outcome:
          "Future/conditional probability, modal expressions, evidential reporting, mood",
        focus: [
          "Future/conditional probability, modal expressions, evidential reporting, mood",
        ],
        acceptableEvidence:
          "The learner understands or produces future/conditional probability, modal expressions, evidential reporting, mood in a new, meaningful example.",
      },
      {
        id: "es.b2.calibrate-certainty.r2",
        outcome:
          "Use the chapter language to distinguish fact, inference, report, and speculation.",
        focus: [
          "Use the chapter language to distinguish fact, inference, report, and speculation.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to distinguish fact, inference, report, and speculation. in a new, meaningful example.",
      },
      {
        id: "es.b2.calibrate-certainty.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Claiming the conditional always means “would.”"],
    practices: [
      {
        id: "es.b2.calibrate-certainty.practice-1",
        index: 1,
        requirementIds: ["es.b2.calibrate-certainty.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b2.calibrate-certainty.practice-2",
        index: 2,
        requirementIds: ["es.b2.calibrate-certainty.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b2.calibrate-certainty.practice-3",
        index: 3,
        requirementIds: ["es.b2.calibrate-certainty.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b2.calibrate-certainty.practice-4",
        index: 4,
        requirementIds: [
          "es.b2.calibrate-certainty.r1",
          "es.b2.calibrate-certainty.r2",
          "es.b2.calibrate-certainty.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.b2.report-and-summarize-sources",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 4,
    levelLabel: "Intermediate 2",
    cefr: "B2",
    title: "Report and summarize sources",
    outcome: "Relay someone else's point accurately and economically.",
    familyId: null,
    requirements: [
      {
        id: "es.b2.report-and-summarize-sources.r1",
        outcome:
          "Reporting verbs, tense/deixis, source distance, direct vs indirect speech",
        focus: [
          "Reporting verbs, tense/deixis, source distance, direct vs indirect speech",
        ],
        acceptableEvidence:
          "The learner understands or produces reporting verbs, tense/deixis, source distance, direct vs indirect speech in a new, meaningful example.",
      },
      {
        id: "es.b2.report-and-summarize-sources.r2",
        outcome:
          "Use the chapter language to relay someone else's point accurately and economically.",
        focus: [
          "Use the chapter language to relay someone else's point accurately and economically.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to relay someone else's point accurately and economically. in a new, meaningful example.",
      },
      {
        id: "es.b2.report-and-summarize-sources.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Journalistic jargon without use."],
    practices: [
      {
        id: "es.b2.report-and-summarize-sources.practice-1",
        index: 1,
        requirementIds: [
          "es.b2.report-and-summarize-sources.r1",
          "es.b2.report-and-summarize-sources.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b2.report-and-summarize-sources.practice-2",
        index: 2,
        requirementIds: ["es.b2.report-and-summarize-sources.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b2.report-and-summarize-sources.practice-3",
        index: 3,
        requirementIds: [
          "es.b2.report-and-summarize-sources.r1",
          "es.b2.report-and-summarize-sources.r2",
          "es.b2.report-and-summarize-sources.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.b2.shift-politeness-and-directness",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 4,
    levelLabel: "Intermediate 2",
    cefr: "B2",
    title: "Shift politeness and directness",
    outcome:
      "Adapt requests, refusals, and disagreement to relationship and region.",
    familyId: null,
    requirements: [
      {
        id: "es.b2.shift-politeness-and-directness.r1",
        outcome:
          "Conditional/imperfect softening, diminutives where natural, address choice, mitigation",
        focus: [
          "Conditional/imperfect softening, diminutives where natural, address choice, mitigation",
        ],
        acceptableEvidence:
          "The learner understands or produces conditional/imperfect softening, diminutives where natural, address choice, mitigation in a new, meaningful example.",
      },
      {
        id: "es.b2.shift-politeness-and-directness.r2",
        outcome:
          "Use the chapter language to adapt requests, refusals, and disagreement to relationship and region.",
        focus: [
          "Use the chapter language to adapt requests, refusals, and disagreement to relationship and region.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to adapt requests, refusals, and disagreement to relationship and region. in a new, meaningful example.",
      },
      {
        id: "es.b2.shift-politeness-and-directness.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Universal claims about “Spanish directness.”"],
    practices: [
      {
        id: "es.b2.shift-politeness-and-directness.practice-1",
        index: 1,
        requirementIds: [
          "es.b2.shift-politeness-and-directness.r1",
          "es.b2.shift-politeness-and-directness.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b2.shift-politeness-and-directness.practice-2",
        index: 2,
        requirementIds: ["es.b2.shift-politeness-and-directness.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b2.shift-politeness-and-directness.practice-3",
        index: 3,
        requirementIds: [
          "es.b2.shift-politeness-and-directness.r1",
          "es.b2.shift-politeness-and-directness.r2",
          "es.b2.shift-politeness-and-directness.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.b2.control-past-narration",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 4,
    levelLabel: "Intermediate 2",
    cefr: "B2",
    title: "Control past narration",
    outcome: "Select forms by genre, time frame, and relation to now.",
    familyId: null,
    requirements: [
      {
        id: "es.b2.control-past-narration.r1",
        outcome: "Preterite, imperfect, perfect, pluperfect",
        focus: ["Preterite, imperfect, perfect, pluperfect"],
        acceptableEvidence:
          "The learner understands or produces preterite, imperfect, perfect, pluperfect in a new, meaningful example.",
      },
      {
        id: "es.b2.control-past-narration.r2",
        outcome: "narrative sequencing and foregrounding",
        focus: ["narrative sequencing and foregrounding"],
        acceptableEvidence:
          "The learner understands or produces narrative sequencing and foregrounding in a new, meaningful example.",
      },
      {
        id: "es.b2.control-past-narration.r3",
        outcome:
          "Use the chapter language to select forms by genre, time frame, and relation to now.",
        focus: [
          "Use the chapter language to select forms by genre, time frame, and relation to now.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to select forms by genre, time frame, and relation to now. in a new, meaningful example.",
      },
      {
        id: "es.b2.control-past-narration.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Enforcing Peninsular perfect usage globally."],
    practices: [
      {
        id: "es.b2.control-past-narration.practice-1",
        index: 1,
        requirementIds: [
          "es.b2.control-past-narration.r1",
          "es.b2.control-past-narration.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b2.control-past-narration.practice-2",
        index: 2,
        requirementIds: ["es.b2.control-past-narration.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b2.control-past-narration.practice-3",
        index: 3,
        requirementIds: ["es.b2.control-past-narration.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b2.control-past-narration.practice-4",
        index: 4,
        requirementIds: [
          "es.b2.control-past-narration.r1",
          "es.b2.control-past-narration.r2",
          "es.b2.control-past-narration.r3",
          "es.b2.control-past-narration.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.b2.stress-and-accents-in-connected-language",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 4,
    levelLabel: "Intermediate 2",
    cefr: "B2",
    title: "Stress and accents in connected language",
    outcome: "Understand and mark meaning-bearing stress contrasts.",
    familyId: null,
    requirements: [
      {
        id: "es.b2.stress-and-accents-in-connected-language.r1",
        outcome:
          "Written accent distinctions, interrogatives, enclitic stress, and emphatic prosody in standard Spanish",
        focus: [
          "Written accent distinctions, interrogatives, enclitic stress, and emphatic prosody in standard Spanish",
        ],
        acceptableEvidence:
          "The learner understands or produces written accent distinctions, interrogatives, enclitic stress, and emphatic prosody in standard spanish in a new, meaningful example.",
      },
      {
        id: "es.b2.stress-and-accents-in-connected-language.r2",
        outcome:
          "Use the chapter language to understand and mark meaning-bearing stress contrasts.",
        focus: [
          "Use the chapter language to understand and mark meaning-bearing stress contrasts.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to understand and mark meaning-bearing stress contrasts. in a new, meaningful example.",
      },
      {
        id: "es.b2.stress-and-accents-in-connected-language.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Dialect or accent imitation."],
    practices: [
      {
        id: "es.b2.stress-and-accents-in-connected-language.practice-1",
        index: 1,
        requirementIds: [
          "es.b2.stress-and-accents-in-connected-language.r1",
          "es.b2.stress-and-accents-in-connected-language.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b2.stress-and-accents-in-connected-language.practice-2",
        index: 2,
        requirementIds: ["es.b2.stress-and-accents-in-connected-language.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.b2.stress-and-accents-in-connected-language.practice-3",
        index: 3,
        requirementIds: [
          "es.b2.stress-and-accents-in-connected-language.r1",
          "es.b2.stress-and-accents-in-connected-language.r2",
          "es.b2.stress-and-accents-in-connected-language.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.c1.shape-a-nuanced-position",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 5,
    levelLabel: "Advanced 1",
    cefr: "C1",
    title: "Shape a nuanced position",
    outcome: "Assert, limit, concede, and revise a claim.",
    familyId: null,
    requirements: [
      {
        id: "es.c1.shape-a-nuanced-position.r1",
        outcome:
          "Fine mood choice, stance markers, concession, hedging, rhetorical structure",
        focus: [
          "Fine mood choice, stance markers, concession, hedging, rhetorical structure",
        ],
        acceptableEvidence:
          "The learner understands or produces fine mood choice, stance markers, concession, hedging, rhetorical structure in a new, meaningful example.",
      },
      {
        id: "es.c1.shape-a-nuanced-position.r2",
        outcome:
          "Use the chapter language to assert, limit, concede, and revise a claim.",
        focus: [
          "Use the chapter language to assert, limit, concede, and revise a claim.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to assert, limit, concede, and revise a claim. in a new, meaningful example.",
      },
      {
        id: "es.c1.shape-a-nuanced-position.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Ornate academic language."],
    practices: [
      {
        id: "es.c1.shape-a-nuanced-position.practice-1",
        index: 1,
        requirementIds: ["es.c1.shape-a-nuanced-position.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c1.shape-a-nuanced-position.practice-2",
        index: 2,
        requirementIds: ["es.c1.shape-a-nuanced-position.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c1.shape-a-nuanced-position.practice-3",
        index: 3,
        requirementIds: ["es.c1.shape-a-nuanced-position.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c1.shape-a-nuanced-position.practice-4",
        index: 4,
        requirementIds: [
          "es.c1.shape-a-nuanced-position.r1",
          "es.c1.shape-a-nuanced-position.r2",
          "es.c1.shape-a-nuanced-position.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.c1.control-viewpoint-across-time",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 5,
    levelLabel: "Advanced 1",
    cefr: "C1",
    title: "Control viewpoint across time",
    outcome: "Shift narrator, evidence, and temporal perspective cleanly.",
    familyId: null,
    requirements: [
      {
        id: "es.c1.control-viewpoint-across-time.r1",
        outcome:
          "Full common tense system, reported thought, narrative aspect, historical present",
        focus: [
          "Full common tense system, reported thought, narrative aspect, historical present",
        ],
        acceptableEvidence:
          "The learner understands or produces full common tense system, reported thought, narrative aspect, historical present in a new, meaningful example.",
      },
      {
        id: "es.c1.control-viewpoint-across-time.r2",
        outcome:
          "Use the chapter language to shift narrator, evidence, and temporal perspective cleanly.",
        focus: [
          "Use the chapter language to shift narrator, evidence, and temporal perspective cleanly.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to shift narrator, evidence, and temporal perspective cleanly. in a new, meaningful example.",
      },
      {
        id: "es.c1.control-viewpoint-across-time.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Rare literary forms as productive requirements."],
    practices: [
      {
        id: "es.c1.control-viewpoint-across-time.practice-1",
        index: 1,
        requirementIds: ["es.c1.control-viewpoint-across-time.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c1.control-viewpoint-across-time.practice-2",
        index: 2,
        requirementIds: ["es.c1.control-viewpoint-across-time.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c1.control-viewpoint-across-time.practice-3",
        index: 3,
        requirementIds: ["es.c1.control-viewpoint-across-time.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c1.control-viewpoint-across-time.practice-4",
        index: 4,
        requirementIds: [
          "es.c1.control-viewpoint-across-time.r1",
          "es.c1.control-viewpoint-across-time.r2",
          "es.c1.control-viewpoint-across-time.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.c1.use-the-subjunctive-pragmatically",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 5,
    levelLabel: "Advanced 1",
    cefr: "C1",
    title: "Use the subjunctive pragmatically",
    outcome: "Change meaning through mood rather than follow a trigger list.",
    familyId: null,
    requirements: [
      {
        id: "es.c1.use-the-subjunctive-pragmatically.r1",
        outcome:
          "Asserted vs non-asserted content, relative clauses, concession, comment, distancing",
        focus: [
          "Asserted vs non-asserted content, relative clauses, concession, comment, distancing",
        ],
        acceptableEvidence:
          "The learner understands or produces asserted vs non-asserted content, relative clauses, concession, comment, distancing in a new, meaningful example.",
      },
      {
        id: "es.c1.use-the-subjunctive-pragmatically.r2",
        outcome:
          "Use the chapter language to change meaning through mood rather than follow a trigger list.",
        focus: [
          "Use the chapter language to change meaning through mood rather than follow a trigger list.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to change meaning through mood rather than follow a trigger list. in a new, meaningful example.",
      },
      {
        id: "es.c1.use-the-subjunctive-pragmatically.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Treating all regional variation as error."],
    practices: [
      {
        id: "es.c1.use-the-subjunctive-pragmatically.practice-1",
        index: 1,
        requirementIds: ["es.c1.use-the-subjunctive-pragmatically.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c1.use-the-subjunctive-pragmatically.practice-2",
        index: 2,
        requirementIds: ["es.c1.use-the-subjunctive-pragmatically.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c1.use-the-subjunctive-pragmatically.practice-3",
        index: 3,
        requirementIds: ["es.c1.use-the-subjunctive-pragmatically.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c1.use-the-subjunctive-pragmatically.practice-4",
        index: 4,
        requirementIds: [
          "es.c1.use-the-subjunctive-pragmatically.r1",
          "es.c1.use-the-subjunctive-pragmatically.r2",
          "es.c1.use-the-subjunctive-pragmatically.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.c1.compress-and-reformulate",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 5,
    levelLabel: "Advanced 1",
    cefr: "C1",
    title: "Compress and reformulate",
    outcome: "Turn dense content into clear speech for another listener.",
    familyId: null,
    requirements: [
      {
        id: "es.c1.compress-and-reformulate.r1",
        outcome:
          "Nominalization, subordination, apposition, paraphrase, lexical recasting",
        focus: [
          "Nominalization, subordination, apposition, paraphrase, lexical recasting",
        ],
        acceptableEvidence:
          "The learner understands or produces nominalization, subordination, apposition, paraphrase, lexical recasting in a new, meaningful example.",
      },
      {
        id: "es.c1.compress-and-reformulate.r2",
        outcome:
          "Use the chapter language to turn dense content into clear speech for another listener.",
        focus: [
          "Use the chapter language to turn dense content into clear speech for another listener.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to turn dense content into clear speech for another listener. in a new, meaningful example.",
      },
      {
        id: "es.c1.compress-and-reformulate.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Noun-heavy institutional prose as ideal speech."],
    practices: [
      {
        id: "es.c1.compress-and-reformulate.practice-1",
        index: 1,
        requirementIds: [
          "es.c1.compress-and-reformulate.r1",
          "es.c1.compress-and-reformulate.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c1.compress-and-reformulate.practice-2",
        index: 2,
        requirementIds: ["es.c1.compress-and-reformulate.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c1.compress-and-reformulate.practice-3",
        index: 3,
        requirementIds: [
          "es.c1.compress-and-reformulate.r1",
          "es.c1.compress-and-reformulate.r2",
          "es.c1.compress-and-reformulate.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.c1.control-conversational-focus",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 5,
    levelLabel: "Advanced 1",
    cefr: "C1",
    title: "Control conversational focus",
    outcome: "Manage topic, emphasis, ellipsis, and turn-taking.",
    familyId: null,
    requirements: [
      {
        id: "es.c1.control-conversational-focus.r1",
        outcome:
          "Clitic doubling, dislocation, subject placement, discourse markers, prosody",
        focus: [
          "Clitic doubling, dislocation, subject placement, discourse markers, prosody",
        ],
        acceptableEvidence:
          "The learner understands or produces clitic doubling, dislocation, subject placement, discourse markers, prosody in a new, meaningful example.",
      },
      {
        id: "es.c1.control-conversational-focus.r2",
        outcome:
          "Use the chapter language to manage topic, emphasis, ellipsis, and turn-taking.",
        focus: [
          "Use the chapter language to manage topic, emphasis, ellipsis, and turn-taking.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to manage topic, emphasis, ellipsis, and turn-taking. in a new, meaningful example.",
      },
      {
        id: "es.c1.control-conversational-focus.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Copying filler words excessively."],
    practices: [
      {
        id: "es.c1.control-conversational-focus.practice-1",
        index: 1,
        requirementIds: ["es.c1.control-conversational-focus.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c1.control-conversational-focus.practice-2",
        index: 2,
        requirementIds: ["es.c1.control-conversational-focus.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c1.control-conversational-focus.practice-3",
        index: 3,
        requirementIds: ["es.c1.control-conversational-focus.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c1.control-conversational-focus.practice-4",
        index: 4,
        requirementIds: [
          "es.c1.control-conversational-focus.r1",
          "es.c1.control-conversational-focus.r2",
          "es.c1.control-conversational-focus.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.c1.navigate-professional-register",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 5,
    levelLabel: "Advanced 1",
    cefr: "C1",
    title: "Navigate professional register",
    outcome:
      "Make proposals, disagree, and set limits with appropriate formality.",
    familyId: null,
    requirements: [
      {
        id: "es.c1.navigate-professional-register.r1",
        outcome:
          "Address systems by region, mitigation, institutional collocations, precise modality",
        focus: [
          "Address systems by region, mitigation, institutional collocations, precise modality",
        ],
        acceptableEvidence:
          "The learner understands or produces address systems by region, mitigation, institutional collocations, precise modality in a new, meaningful example.",
      },
      {
        id: "es.c1.navigate-professional-register.r2",
        outcome:
          "Use the chapter language to make proposals, disagree, and set limits with appropriate formality.",
        focus: [
          "Use the chapter language to make proposals, disagree, and set limits with appropriate formality.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to make proposals, disagree, and set limits with appropriate formality. in a new, meaningful example.",
      },
      {
        id: "es.c1.navigate-professional-register.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Assuming usted alone creates tact."],
    practices: [
      {
        id: "es.c1.navigate-professional-register.practice-1",
        index: 1,
        requirementIds: [
          "es.c1.navigate-professional-register.r1",
          "es.c1.navigate-professional-register.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c1.navigate-professional-register.practice-2",
        index: 2,
        requirementIds: ["es.c1.navigate-professional-register.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c1.navigate-professional-register.practice-3",
        index: 3,
        requirementIds: [
          "es.c1.navigate-professional-register.r1",
          "es.c1.navigate-professional-register.r2",
          "es.c1.navigate-professional-register.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.c1.interpret-implied-meaning",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 5,
    levelLabel: "Advanced 1",
    cefr: "C1",
    title: "Interpret implied meaning",
    outcome: "Follow irony, indirect refusal, humor, and stance.",
    familyId: null,
    requirements: [
      {
        id: "es.c1.interpret-implied-meaning.r1",
        outcome:
          "Pragmatic particles, intonation, idioms, shared cultural reference",
        focus: [
          "Pragmatic particles, intonation, idioms, shared cultural reference",
        ],
        acceptableEvidence:
          "The learner understands or produces pragmatic particles, intonation, idioms, shared cultural reference in a new, meaningful example.",
      },
      {
        id: "es.c1.interpret-implied-meaning.r2",
        outcome:
          "Use the chapter language to follow irony, indirect refusal, humor, and stance.",
        focus: [
          "Use the chapter language to follow irony, indirect refusal, humor, and stance.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to follow irony, indirect refusal, humor, and stance. in a new, meaningful example.",
      },
      {
        id: "es.c1.interpret-implied-meaning.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Turning national tendencies into rules."],
    practices: [
      {
        id: "es.c1.interpret-implied-meaning.practice-1",
        index: 1,
        requirementIds: ["es.c1.interpret-implied-meaning.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c1.interpret-implied-meaning.practice-2",
        index: 2,
        requirementIds: ["es.c1.interpret-implied-meaning.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c1.interpret-implied-meaning.practice-3",
        index: 3,
        requirementIds: ["es.c1.interpret-implied-meaning.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c1.interpret-implied-meaning.practice-4",
        index: 4,
        requirementIds: [
          "es.c1.interpret-implied-meaning.r1",
          "es.c1.interpret-implied-meaning.r2",
          "es.c1.interpret-implied-meaning.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.c1.build-collocational-precision",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 5,
    levelLabel: "Advanced 1",
    cefr: "C1",
    title: "Build collocational precision",
    outcome: "Choose words that naturally belong together.",
    familyId: null,
    requirements: [
      {
        id: "es.c1.build-collocational-precision.r1",
        outcome:
          "Verb-noun collocations, prepositional government, derivation, false friends, connotation",
        focus: [
          "Verb-noun collocations, prepositional government, derivation, false friends, connotation",
        ],
        acceptableEvidence:
          "The learner understands or produces verb-noun collocations, prepositional government, derivation, false friends, connotation in a new, meaningful example.",
      },
      {
        id: "es.c1.build-collocational-precision.r2",
        outcome:
          "Use the chapter language to choose words that naturally belong together.",
        focus: [
          "Use the chapter language to choose words that naturally belong together.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to choose words that naturally belong together. in a new, meaningful example.",
      },
      {
        id: "es.c1.build-collocational-precision.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Low-frequency synonym collecting."],
    practices: [
      {
        id: "es.c1.build-collocational-precision.practice-1",
        index: 1,
        requirementIds: ["es.c1.build-collocational-precision.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c1.build-collocational-precision.practice-2",
        index: 2,
        requirementIds: ["es.c1.build-collocational-precision.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c1.build-collocational-precision.practice-3",
        index: 3,
        requirementIds: ["es.c1.build-collocational-precision.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c1.build-collocational-precision.practice-4",
        index: 4,
        requirementIds: [
          "es.c1.build-collocational-precision.r1",
          "es.c1.build-collocational-precision.r2",
          "es.c1.build-collocational-precision.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.c1.read-formal-and-literary-narration",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 5,
    levelLabel: "Advanced 1",
    cefr: "C1",
    title: "Read formal and literary narration",
    outcome:
      "Understand marked tenses and syntax when a chosen genre needs them.",
    familyId: null,
    requirements: [
      {
        id: "es.c1.read-formal-and-literary-narration.r1",
        outcome:
          "Future subjunctive in fixed/legal uses, literary patterns, rhetorical inversion mainly receptively",
        focus: [
          "Future subjunctive in fixed/legal uses, literary patterns, rhetorical inversion mainly receptively",
        ],
        acceptableEvidence:
          "The learner understands or produces future subjunctive in fixed/legal uses, literary patterns, rhetorical inversion mainly receptively in a new, meaningful example.",
      },
      {
        id: "es.c1.read-formal-and-literary-narration.r2",
        outcome:
          "Use the chapter language to understand marked tenses and syntax when a chosen genre needs them.",
        focus: [
          "Use the chapter language to understand marked tenses and syntax when a chosen genre needs them.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to understand marked tenses and syntax when a chosen genre needs them. in a new, meaningful example.",
      },
      {
        id: "es.c1.read-formal-and-literary-narration.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Requiring obsolete productive forms."],
    practices: [
      {
        id: "es.c1.read-formal-and-literary-narration.practice-1",
        index: 1,
        requirementIds: [
          "es.c1.read-formal-and-literary-narration.r1",
          "es.c1.read-formal-and-literary-narration.r2",
          "es.c1.read-formal-and-literary-narration.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c1.read-formal-and-literary-narration.practice-2",
        index: 2,
        requirementIds: [
          "es.c1.read-formal-and-literary-narration.r1",
          "es.c1.read-formal-and-literary-narration.r2",
          "es.c1.read-formal-and-literary-narration.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.c1.standard-precision-in-common-trouble-spots",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 5,
    levelLabel: "Advanced 1",
    cefr: "C1",
    title: "Standard precision in common trouble spots",
    outcome: "Keep complex standard Spanish clear and accurate.",
    familyId: null,
    requirements: [
      {
        id: "es.c1.standard-precision-in-common-trouble-spots.r1",
        outcome:
          "Complement prepositions, que/de que, agreement, and unambiguous pronoun reference",
        focus: [
          "Complement prepositions, que/de que, agreement, and unambiguous pronoun reference",
        ],
        acceptableEvidence:
          "The learner understands or produces complement prepositions, que/de que, agreement, and unambiguous pronoun reference in a new, meaningful example.",
      },
      {
        id: "es.c1.standard-precision-in-common-trouble-spots.r2",
        outcome:
          "Use the chapter language to keep complex standard Spanish clear and accurate.",
        focus: [
          "Use the chapter language to keep complex standard Spanish clear and accurate.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to keep complex standard spanish clear and accurate. in a new, meaningful example.",
      },
      {
        id: "es.c1.standard-precision-in-common-trouble-spots.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Rare prescriptive disputes without a practical consequence."],
    practices: [
      {
        id: "es.c1.standard-precision-in-common-trouble-spots.practice-1",
        index: 1,
        requirementIds: [
          "es.c1.standard-precision-in-common-trouble-spots.r1",
          "es.c1.standard-precision-in-common-trouble-spots.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c1.standard-precision-in-common-trouble-spots.practice-2",
        index: 2,
        requirementIds: ["es.c1.standard-precision-in-common-trouble-spots.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c1.standard-precision-in-common-trouble-spots.practice-3",
        index: 3,
        requirementIds: [
          "es.c1.standard-precision-in-common-trouble-spots.r1",
          "es.c1.standard-precision-in-common-trouble-spots.r2",
          "es.c1.standard-precision-in-common-trouble-spots.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.c2.speak-with-exact-social-intent",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 6,
    levelLabel: "Advanced 2",
    cefr: "C2",
    title: "Speak with exact social intent",
    outcome:
      "Make warmth, distance, humor, firmness, and tact land as intended.",
    familyId: null,
    requirements: [
      {
        id: "es.c2.speak-with-exact-social-intent.r1",
        outcome:
          "Address, diminutives/augmentatives, mood, prosody, mitigation, contextual pragmatics",
        focus: [
          "Address, diminutives/augmentatives, mood, prosody, mitigation, contextual pragmatics",
        ],
        acceptableEvidence:
          "The learner understands or produces address, diminutives/augmentatives, mood, prosody, mitigation, contextual pragmatics in a new, meaningful example.",
      },
      {
        id: "es.c2.speak-with-exact-social-intent.r2",
        outcome:
          "Use the chapter language to make warmth, distance, humor, firmness, and tact land as intended.",
        focus: [
          "Use the chapter language to make warmth, distance, humor, firmness, and tact land as intended.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to make warmth, distance, humor, firmness, and tact land as intended. in a new, meaningful example.",
      },
      {
        id: "es.c2.speak-with-exact-social-intent.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["One “native” social style."],
    practices: [
      {
        id: "es.c2.speak-with-exact-social-intent.practice-1",
        index: 1,
        requirementIds: ["es.c2.speak-with-exact-social-intent.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c2.speak-with-exact-social-intent.practice-2",
        index: 2,
        requirementIds: ["es.c2.speak-with-exact-social-intent.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c2.speak-with-exact-social-intent.practice-3",
        index: 3,
        requirementIds: ["es.c2.speak-with-exact-social-intent.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c2.speak-with-exact-social-intent.practice-4",
        index: 4,
        requirementIds: [
          "es.c2.speak-with-exact-social-intent.r1",
          "es.c2.speak-with-exact-social-intent.r2",
          "es.c2.speak-with-exact-social-intent.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.c2.reframe-instantly",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 6,
    levelLabel: "Advanced 2",
    cefr: "C2",
    title: "Reframe instantly",
    outcome: "Restate an idea for different knowledge and ages.",
    familyId: null,
    requirements: [
      {
        id: "es.c2.reframe-instantly.r1",
        outcome:
          "Lexical and syntactic recasting, definition, examples, metaphor, compression",
        focus: [
          "Lexical and syntactic recasting, definition, examples, metaphor, compression",
        ],
        acceptableEvidence:
          "The learner understands or produces lexical and syntactic recasting, definition, examples, metaphor, compression in a new, meaningful example.",
      },
      {
        id: "es.c2.reframe-instantly.r2",
        outcome:
          "Use the chapter language to restate an idea for different knowledge and ages.",
        focus: [
          "Use the chapter language to restate an idea for different knowledge and ages.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to restate an idea for different knowledge and ages. in a new, meaningful example.",
      },
      {
        id: "es.c2.reframe-instantly.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Displaying vocabulary range for itself."],
    practices: [
      {
        id: "es.c2.reframe-instantly.practice-1",
        index: 1,
        requirementIds: ["es.c2.reframe-instantly.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c2.reframe-instantly.practice-2",
        index: 2,
        requirementIds: ["es.c2.reframe-instantly.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c2.reframe-instantly.practice-3",
        index: 3,
        requirementIds: ["es.c2.reframe-instantly.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c2.reframe-instantly.practice-4",
        index: 4,
        requirementIds: [
          "es.c2.reframe-instantly.r1",
          "es.c2.reframe-instantly.r2",
          "es.c2.reframe-instantly.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.c2.sustain-complex-argument",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 6,
    levelLabel: "Advanced 2",
    cefr: "C2",
    title: "Sustain complex argument",
    outcome: "Develop, defend, and revise a position in live interaction.",
    familyId: null,
    requirements: [
      {
        id: "es.c2.sustain-complex-argument.r1",
        outcome:
          "Cohesion, counterargument, source stance, interruption, summary and return",
        focus: [
          "Cohesion, counterargument, source stance, interruption, summary and return",
        ],
        acceptableEvidence:
          "The learner understands or produces cohesion, counterargument, source stance, interruption, summary and return in a new, meaningful example.",
      },
      {
        id: "es.c2.sustain-complex-argument.r2",
        outcome:
          "Use the chapter language to develop, defend, and revise a position in live interaction.",
        focus: [
          "Use the chapter language to develop, defend, and revise a position in live interaction.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to develop, defend, and revise a position in live interaction. in a new, meaningful example.",
      },
      {
        id: "es.c2.sustain-complex-argument.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Memorized debate frames."],
    practices: [
      {
        id: "es.c2.sustain-complex-argument.practice-1",
        index: 1,
        requirementIds: ["es.c2.sustain-complex-argument.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c2.sustain-complex-argument.practice-2",
        index: 2,
        requirementIds: ["es.c2.sustain-complex-argument.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c2.sustain-complex-argument.practice-3",
        index: 3,
        requirementIds: ["es.c2.sustain-complex-argument.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c2.sustain-complex-argument.practice-4",
        index: 4,
        requirementIds: [
          "es.c2.sustain-complex-argument.r1",
          "es.c2.sustain-complex-argument.r2",
          "es.c2.sustain-complex-argument.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.c2.control-ambiguity-and-emphasis",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 6,
    levelLabel: "Advanced 2",
    cefr: "C2",
    title: "Control ambiguity and emphasis",
    outcome: "Use or remove ambiguity deliberately.",
    familyId: null,
    requirements: [
      {
        id: "es.c2.control-ambiguity-and-emphasis.r1",
        outcome:
          "Pronoun reference, scope, ellipsis, word order, polysemy, implicature",
        focus: [
          "Pronoun reference, scope, ellipsis, word order, polysemy, implicature",
        ],
        acceptableEvidence:
          "The learner understands or produces pronoun reference, scope, ellipsis, word order, polysemy, implicature in a new, meaningful example.",
      },
      {
        id: "es.c2.control-ambiguity-and-emphasis.r2",
        outcome:
          "Use the chapter language to use or remove ambiguity deliberately.",
        focus: [
          "Use the chapter language to use or remove ambiguity deliberately.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to use or remove ambiguity deliberately. in a new, meaningful example.",
      },
      {
        id: "es.c2.control-ambiguity-and-emphasis.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Abstract analysis without communicative payoff."],
    practices: [
      {
        id: "es.c2.control-ambiguity-and-emphasis.practice-1",
        index: 1,
        requirementIds: [
          "es.c2.control-ambiguity-and-emphasis.r1",
          "es.c2.control-ambiguity-and-emphasis.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c2.control-ambiguity-and-emphasis.practice-2",
        index: 2,
        requirementIds: ["es.c2.control-ambiguity-and-emphasis.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c2.control-ambiguity-and-emphasis.practice-3",
        index: 3,
        requirementIds: [
          "es.c2.control-ambiguity-and-emphasis.r1",
          "es.c2.control-ambiguity-and-emphasis.r2",
          "es.c2.control-ambiguity-and-emphasis.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.c2.mediate-difficult-exchanges",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 6,
    levelLabel: "Advanced 2",
    cefr: "C2",
    title: "Mediate difficult exchanges",
    outcome: "Preserve intent and stance while clarifying disagreement.",
    familyId: null,
    requirements: [
      {
        id: "es.c2.mediate-difficult-exchanges.r1",
        outcome:
          "Neutral paraphrase, register matching, tactful clarification, and accurate summary in standard Spanish",
        focus: [
          "Neutral paraphrase, register matching, tactful clarification, and accurate summary in standard Spanish",
        ],
        acceptableEvidence:
          "The learner understands or produces neutral paraphrase, register matching, tactful clarification, and accurate summary in standard spanish in a new, meaningful example.",
      },
      {
        id: "es.c2.mediate-difficult-exchanges.r2",
        outcome:
          "Use the chapter language to preserve intent and stance while clarifying disagreement.",
        focus: [
          "Use the chapter language to preserve intent and stance while clarifying disagreement.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to preserve intent and stance while clarifying disagreement. in a new, meaningful example.",
      },
      {
        id: "es.c2.mediate-difficult-exchanges.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Erasing a speaker's position."],
    practices: [
      {
        id: "es.c2.mediate-difficult-exchanges.practice-1",
        index: 1,
        requirementIds: ["es.c2.mediate-difficult-exchanges.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c2.mediate-difficult-exchanges.practice-2",
        index: 2,
        requirementIds: ["es.c2.mediate-difficult-exchanges.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c2.mediate-difficult-exchanges.practice-3",
        index: 3,
        requirementIds: ["es.c2.mediate-difficult-exchanges.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c2.mediate-difficult-exchanges.practice-4",
        index: 4,
        requirementIds: [
          "es.c2.mediate-difficult-exchanges.r1",
          "es.c2.mediate-difficult-exchanges.r2",
          "es.c2.mediate-difficult-exchanges.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.c2.command-idiom-and-collocation",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 6,
    levelLabel: "Advanced 2",
    cefr: "C2",
    title: "Command idiom and collocation",
    outcome: "Use conventional phrasing appropriately across contexts.",
    familyId: null,
    requirements: [
      {
        id: "es.c2.command-idiom-and-collocation.r1",
        outcome: "Idioms, collocations, social marking and register, allusion",
        focus: ["Idioms, collocations, social marking and register, allusion"],
        acceptableEvidence:
          "The learner understands or produces idioms, collocations, social marking and register, allusion in a new, meaningful example.",
      },
      {
        id: "es.c2.command-idiom-and-collocation.r2",
        outcome:
          "Use the chapter language to use conventional phrasing appropriately across contexts.",
        focus: [
          "Use the chapter language to use conventional phrasing appropriately across contexts.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to use conventional phrasing appropriately across contexts. in a new, meaningful example.",
      },
      {
        id: "es.c2.command-idiom-and-collocation.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Rare idiom quotas."],
    practices: [
      {
        id: "es.c2.command-idiom-and-collocation.practice-1",
        index: 1,
        requirementIds: ["es.c2.command-idiom-and-collocation.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c2.command-idiom-and-collocation.practice-2",
        index: 2,
        requirementIds: ["es.c2.command-idiom-and-collocation.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c2.command-idiom-and-collocation.practice-3",
        index: 3,
        requirementIds: ["es.c2.command-idiom-and-collocation.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c2.command-idiom-and-collocation.practice-4",
        index: 4,
        requirementIds: [
          "es.c2.command-idiom-and-collocation.r1",
          "es.c2.command-idiom-and-collocation.r2",
          "es.c2.command-idiom-and-collocation.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.c2.follow-fast-layered-conversation",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 6,
    levelLabel: "Advanced 2",
    cefr: "C2",
    title: "Follow fast, layered conversation",
    outcome: "Track overlap, reduced forms, humor, and implicit reference.",
    familyId: null,
    requirements: [
      {
        id: "es.c2.follow-fast-layered-conversation.r1",
        outcome:
          "Connected speech, discourse markers, turn cues, contextual inference",
        focus: [
          "Connected speech, discourse markers, turn cues, contextual inference",
        ],
        acceptableEvidence:
          "The learner understands or produces connected speech, discourse markers, turn cues, contextual inference in a new, meaningful example.",
      },
      {
        id: "es.c2.follow-fast-layered-conversation.r2",
        outcome:
          "Use the chapter language to track overlap, reduced forms, humor, and implicit reference.",
        focus: [
          "Use the chapter language to track overlap, reduced forms, humor, and implicit reference.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to track overlap, reduced forms, humor, and implicit reference. in a new, meaningful example.",
      },
      {
        id: "es.c2.follow-fast-layered-conversation.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Expecting complete comprehension of every localism."],
    practices: [
      {
        id: "es.c2.follow-fast-layered-conversation.practice-1",
        index: 1,
        requirementIds: ["es.c2.follow-fast-layered-conversation.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c2.follow-fast-layered-conversation.practice-2",
        index: 2,
        requirementIds: ["es.c2.follow-fast-layered-conversation.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c2.follow-fast-layered-conversation.practice-3",
        index: 3,
        requirementIds: ["es.c2.follow-fast-layered-conversation.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c2.follow-fast-layered-conversation.practice-4",
        index: 4,
        requirementIds: [
          "es.c2.follow-fast-layered-conversation.r1",
          "es.c2.follow-fast-layered-conversation.r2",
          "es.c2.follow-fast-layered-conversation.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.c2.edit-yourself-in-real-time",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 6,
    levelLabel: "Advanced 2",
    cefr: "C2",
    title: "Edit yourself in real time",
    outcome:
      "Repair subtle mood, reference, collocation, or register mismatches smoothly.",
    familyId: null,
    requirements: [
      {
        id: "es.c2.edit-yourself-in-real-time.r1",
        outcome: "Self-monitoring and unobtrusive reformulation",
        focus: ["Self-monitoring and unobtrusive reformulation"],
        acceptableEvidence:
          "The learner understands or produces self-monitoring and unobtrusive reformulation in a new, meaningful example.",
      },
      {
        id: "es.c2.edit-yourself-in-real-time.r2",
        outcome:
          "Use the chapter language to repair subtle mood, reference, collocation, or register mismatches smoothly.",
        focus: [
          "Use the chapter language to repair subtle mood, reference, collocation, or register mismatches smoothly.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to repair subtle mood, reference, collocation, or register mismatches smoothly. in a new, meaningful example.",
      },
      {
        id: "es.c2.edit-yourself-in-real-time.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Interrupting harmless personal variation."],
    practices: [
      {
        id: "es.c2.edit-yourself-in-real-time.practice-1",
        index: 1,
        requirementIds: [
          "es.c2.edit-yourself-in-real-time.r1",
          "es.c2.edit-yourself-in-real-time.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c2.edit-yourself-in-real-time.practice-2",
        index: 2,
        requirementIds: ["es.c2.edit-yourself-in-real-time.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c2.edit-yourself-in-real-time.practice-3",
        index: 3,
        requirementIds: [
          "es.c2.edit-yourself-in-real-time.r1",
          "es.c2.edit-yourself-in-real-time.r2",
          "es.c2.edit-yourself-in-real-time.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.c2.enter-specialist-domains",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 6,
    levelLabel: "Advanced 2",
    cefr: "C2",
    title: "Enter specialist domains",
    outcome: "Use and explain field language responsibly.",
    familyId: null,
    requirements: [
      {
        id: "es.c2.enter-specialist-domains.r1",
        outcome:
          "Terminology, definition, qualification, genre and community conventions",
        focus: [
          "Terminology, definition, qualification, genre and community conventions",
        ],
        acceptableEvidence:
          "The learner understands or produces terminology, definition, qualification, genre and community conventions in a new, meaningful example.",
      },
      {
        id: "es.c2.enter-specialist-domains.r2",
        outcome:
          "Use the chapter language to use and explain field language responsibly.",
        focus: [
          "Use the chapter language to use and explain field language responsibly.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to use and explain field language responsibly. in a new, meaningful example.",
      },
      {
        id: "es.c2.enter-specialist-domains.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Universal specialist word lists."],
    practices: [
      {
        id: "es.c2.enter-specialist-domains.practice-1",
        index: 1,
        requirementIds: [
          "es.c2.enter-specialist-domains.r1",
          "es.c2.enter-specialist-domains.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c2.enter-specialist-domains.practice-2",
        index: 2,
        requirementIds: ["es.c2.enter-specialist-domains.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c2.enter-specialist-domains.practice-3",
        index: 3,
        requirementIds: [
          "es.c2.enter-specialist-domains.r1",
          "es.c2.enter-specialist-domains.r2",
          "es.c2.enter-specialist-domains.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "es.c2.develop-a-personal-spanish-voice",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "es",
    languageName: "Spanish",
    levelId: 6,
    levelLabel: "Advanced 2",
    cefr: "C2",
    title: "Develop a personal Spanish voice",
    outcome: "Make context-aware choices that remain natural and one's own.",
    familyId: null,
    requirements: [
      {
        id: "es.c2.develop-a-personal-spanish-voice.r1",
        outcome:
          "Standard language, adaptable register, rhythm, humor, rhetorical preference",
        focus: [
          "Standard language, adaptable register, rhythm, humor, rhetorical preference",
        ],
        acceptableEvidence:
          "The learner understands or produces standard language, adaptable register, rhythm, humor, rhetorical preference in a new, meaningful example.",
      },
      {
        id: "es.c2.develop-a-personal-spanish-voice.r2",
        outcome:
          "Use the chapter language to make context-aware choices that remain natural and one's own.",
        focus: [
          "Use the chapter language to make context-aware choices that remain natural and one's own.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to make context-aware choices that remain natural and one's own. in a new, meaningful example.",
      },
      {
        id: "es.c2.develop-a-personal-spanish-voice.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Passing as native as mastery."],
    practices: [
      {
        id: "es.c2.develop-a-personal-spanish-voice.practice-1",
        index: 1,
        requirementIds: ["es.c2.develop-a-personal-spanish-voice.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c2.develop-a-personal-spanish-voice.practice-2",
        index: 2,
        requirementIds: ["es.c2.develop-a-personal-spanish-voice.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c2.develop-a-personal-spanish-voice.practice-3",
        index: 3,
        requirementIds: ["es.c2.develop-a-personal-spanish-voice.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "es.c2.develop-a-personal-spanish-voice.practice-4",
        index: 4,
        requirementIds: [
          "es.c2.develop-a-personal-spanish-voice.r1",
          "es.c2.develop-a-personal-spanish-voice.r2",
          "es.c2.develop-a-personal-spanish-voice.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.a1.sounds-and-written-french",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 1,
    levelLabel: "Beginner 1",
    cefr: "A1",
    title: "Sounds and written French",
    outcome: "Connect frequent spellings to understandable speech.",
    familyId: null,
    requirements: [
      {
        id: "fr.a1.sounds-and-written-french.r1",
        outcome:
          "Nasal vowels, silent final letters, u/ou, common letter groups, word-group rhythm",
        focus: [
          "Nasal vowels, silent final letters, u/ou, common letter groups, word-group rhythm",
        ],
        acceptableEvidence:
          "The learner understands or produces nasal vowels, silent final letters, u/ou, common letter groups, word-group rhythm in a new, meaningful example.",
      },
      {
        id: "fr.a1.sounds-and-written-french.r2",
        outcome: "selective liaison",
        focus: ["selective liaison"],
        acceptableEvidence:
          "The learner understands or produces selective liaison in a new, meaningful example.",
      },
      {
        id: "fr.a1.sounds-and-written-french.r3",
        outcome:
          "Use the chapter language to connect frequent spellings to understandable speech.",
        focus: [
          "Use the chapter language to connect frequent spellings to understandable speech.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to connect frequent spellings to understandable speech. in a new, meaningful example.",
      },
      {
        id: "fr.a1.sounds-and-written-french.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: [
      "Reading every written letter or performing every possible liaison.",
    ],
    practices: [
      {
        id: "fr.a1.sounds-and-written-french.practice-1",
        index: 1,
        requirementIds: [
          "fr.a1.sounds-and-written-french.r1",
          "fr.a1.sounds-and-written-french.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.a1.sounds-and-written-french.practice-2",
        index: 2,
        requirementIds: [
          "fr.a1.sounds-and-written-french.r2",
          "fr.a1.sounds-and-written-french.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.a1.sounds-and-written-french.practice-3",
        index: 3,
        requirementIds: [
          "fr.a1.sounds-and-written-french.r1",
          "fr.a1.sounds-and-written-french.r2",
          "fr.a1.sounds-and-written-french.r3",
          "fr.a1.sounds-and-written-french.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.a1.nouns-and-articles",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 1,
    levelLabel: "Beginner 1",
    cefr: "A1",
    title: "Nouns and articles",
    outcome: "Name familiar things with basic gender and number.",
    familyId: null,
    requirements: [
      {
        id: "fr.a1.nouns-and-articles.r1",
        outcome: "le/la/les, un/une/des, elision, plural usually silent",
        focus: ["le/la/les, un/une/des, elision, plural usually silent"],
        acceptableEvidence:
          "The learner understands or produces le/la/les, un/une/des, elision, plural usually silent in a new, meaningful example.",
      },
      {
        id: "fr.a1.nouns-and-articles.r2",
        outcome: "learn noun with article",
        focus: ["learn noun with article"],
        acceptableEvidence:
          "The learner understands or produces learn noun with article in a new, meaningful example.",
      },
      {
        id: "fr.a1.nouns-and-articles.r3",
        outcome:
          "Use the chapter language to name familiar things with basic gender and number.",
        focus: [
          "Use the chapter language to name familiar things with basic gender and number.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to name familiar things with basic gender and number. in a new, meaningful example.",
      },
      {
        id: "fr.a1.nouns-and-articles.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Gender prediction as a reliable rule."],
    practices: [
      {
        id: "fr.a1.nouns-and-articles.practice-1",
        index: 1,
        requirementIds: [
          "fr.a1.nouns-and-articles.r1",
          "fr.a1.nouns-and-articles.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.a1.nouns-and-articles.practice-2",
        index: 2,
        requirementIds: [
          "fr.a1.nouns-and-articles.r2",
          "fr.a1.nouns-and-articles.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.a1.nouns-and-articles.practice-3",
        index: 3,
        requirementIds: [
          "fr.a1.nouns-and-articles.r1",
          "fr.a1.nouns-and-articles.r2",
          "fr.a1.nouns-and-articles.r3",
          "fr.a1.nouns-and-articles.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.a1.tre-avoir-and-il-y-a",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 1,
    levelLabel: "Beginner 1",
    cefr: "A1",
    title: "Être, avoir, and il y a",
    outcome: "Identify, describe, possess, and say what exists.",
    familyId: null,
    requirements: [
      {
        id: "fr.a1.tre-avoir-and-il-y-a.r1",
        outcome: "Present forms",
        focus: ["Present forms"],
        acceptableEvidence:
          "The learner understands or produces present forms in a new, meaningful example.",
      },
      {
        id: "fr.a1.tre-avoir-and-il-y-a.r2",
        outcome: "c'est/ce sont",
        focus: ["c'est/ce sont"],
        acceptableEvidence:
          "The learner understands or produces c'est/ce sont in a new, meaningful example.",
      },
      {
        id: "fr.a1.tre-avoir-and-il-y-a.r3",
        outcome: "il y a",
        focus: ["il y a"],
        acceptableEvidence:
          "The learner understands or produces il y a in a new, meaningful example.",
      },
      {
        id: "fr.a1.tre-avoir-and-il-y-a.r4",
        outcome: "basic c'est vs il/elle est",
        focus: ["basic c'est vs il/elle est"],
        acceptableEvidence:
          "The learner understands or produces basic c'est vs il/elle est in a new, meaningful example.",
      },
    ],
    exclude: ["Full presentative syntax."],
    practices: [
      {
        id: "fr.a1.tre-avoir-and-il-y-a.practice-1",
        index: 1,
        requirementIds: [
          "fr.a1.tre-avoir-and-il-y-a.r1",
          "fr.a1.tre-avoir-and-il-y-a.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.a1.tre-avoir-and-il-y-a.practice-2",
        index: 2,
        requirementIds: [
          "fr.a1.tre-avoir-and-il-y-a.r2",
          "fr.a1.tre-avoir-and-il-y-a.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.a1.tre-avoir-and-il-y-a.practice-3",
        index: 3,
        requirementIds: [
          "fr.a1.tre-avoir-and-il-y-a.r1",
          "fr.a1.tre-avoir-and-il-y-a.r2",
          "fr.a1.tre-avoir-and-il-y-a.r3",
          "fr.a1.tre-avoir-and-il-y-a.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.a1.everyday-actions",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 1,
    levelLabel: "Beginner 1",
    cefr: "A1",
    title: "Everyday actions",
    outcome: "Talk about routine actions and immediate needs.",
    familyId: null,
    requirements: [
      {
        id: "fr.a1.everyday-actions.r1",
        outcome: "Present -er verbs and high-frequency irregulars",
        focus: ["Present -er verbs and high-frequency irregulars"],
        acceptableEvidence:
          "The learner understands or produces present -er verbs and high-frequency irregulars in a new, meaningful example.",
      },
      {
        id: "fr.a1.everyday-actions.r2",
        outcome: "subject pronouns are normally required",
        focus: ["subject pronouns are normally required"],
        acceptableEvidence:
          "The learner understands or produces subject pronouns are normally required in a new, meaningful example.",
      },
      {
        id: "fr.a1.everyday-actions.r3",
        outcome:
          "Use the chapter language to talk about routine actions and immediate needs.",
        focus: [
          "Use the chapter language to talk about routine actions and immediate needs.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to talk about routine actions and immediate needs. in a new, meaningful example.",
      },
      {
        id: "fr.a1.everyday-actions.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Full verb-group taxonomy."],
    practices: [
      {
        id: "fr.a1.everyday-actions.practice-1",
        index: 1,
        requirementIds: [
          "fr.a1.everyday-actions.r1",
          "fr.a1.everyday-actions.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.a1.everyday-actions.practice-2",
        index: 2,
        requirementIds: [
          "fr.a1.everyday-actions.r2",
          "fr.a1.everyday-actions.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.a1.everyday-actions.practice-3",
        index: 3,
        requirementIds: [
          "fr.a1.everyday-actions.r1",
          "fr.a1.everyday-actions.r2",
          "fr.a1.everyday-actions.r3",
          "fr.a1.everyday-actions.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.a1.ask-a-question",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 1,
    levelLabel: "Beginner 1",
    cefr: "A1",
    title: "Ask a question",
    outcome: "Get simple information in ordinary speech.",
    familyId: null,
    requirements: [
      {
        id: "fr.a1.ask-a-question.r1",
        outcome: "Intonation and est-ce que",
        focus: ["Intonation and est-ce que"],
        acceptableEvidence:
          "The learner understands or produces intonation and est-ce que in a new, meaningful example.",
      },
      {
        id: "fr.a1.ask-a-question.r2",
        outcome: "question words",
        focus: ["question words"],
        acceptableEvidence:
          "The learner understands or produces question words in a new, meaningful example.",
      },
      {
        id: "fr.a1.ask-a-question.r3",
        outcome: "qu'est-ce que",
        focus: ["qu'est-ce que"],
        acceptableEvidence:
          "The learner understands or produces qu'est-ce que in a new, meaningful example.",
      },
      {
        id: "fr.a1.ask-a-question.r4",
        outcome: "recognize formal inversion",
        focus: ["recognize formal inversion"],
        acceptableEvidence:
          "The learner understands or produces recognize formal inversion in a new, meaningful example.",
      },
    ],
    exclude: ["Requiring inversion in conversation."],
    practices: [
      {
        id: "fr.a1.ask-a-question.practice-1",
        index: 1,
        requirementIds: ["fr.a1.ask-a-question.r1", "fr.a1.ask-a-question.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.a1.ask-a-question.practice-2",
        index: 2,
        requirementIds: ["fr.a1.ask-a-question.r2", "fr.a1.ask-a-question.r4"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.a1.ask-a-question.practice-3",
        index: 3,
        requirementIds: [
          "fr.a1.ask-a-question.r1",
          "fr.a1.ask-a-question.r2",
          "fr.a1.ask-a-question.r3",
          "fr.a1.ask-a-question.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.a1.say-no",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 1,
    levelLabel: "Beginner 1",
    cefr: "A1",
    title: "Say no",
    outcome:
      "Negate a simple statement and understand ordinary spoken variation.",
    familyId: null,
    requirements: [
      {
        id: "fr.a1.say-no.r1",
        outcome: "ne ..",
        focus: ["ne .."],
        acceptableEvidence:
          "The learner understands or produces ne .. in a new, meaningful example.",
      },
      {
        id: "fr.a1.say-no.r2",
        outcome: "pas",
        focus: ["pas"],
        acceptableEvidence:
          "The learner understands or produces pas in a new, meaningful example.",
      },
      {
        id: "fr.a1.say-no.r3",
        outcome: "ne often absent in informal speech",
        focus: ["ne often absent in informal speech"],
        acceptableEvidence:
          "The learner understands or produces ne often absent in informal speech in a new, meaningful example.",
      },
      {
        id: "fr.a1.say-no.r4",
        outcome: "non, pas de",
        focus: ["non, pas de"],
        acceptableEvidence:
          "The learner understands or produces non, pas de in a new, meaningful example.",
      },
    ],
    exclude: ["Teaching omitted ne as careless speech."],
    practices: [
      {
        id: "fr.a1.say-no.practice-1",
        index: 1,
        requirementIds: [
          "fr.a1.say-no.r1",
          "fr.a1.say-no.r2",
          "fr.a1.say-no.r3",
          "fr.a1.say-no.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.a1.say-no.practice-2",
        index: 2,
        requirementIds: [
          "fr.a1.say-no.r1",
          "fr.a1.say-no.r2",
          "fr.a1.say-no.r3",
          "fr.a1.say-no.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.a1.describe-people-and-things",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 1,
    levelLabel: "Beginner 1",
    cefr: "A1",
    title: "Describe people and things",
    outcome: "Give a short useful description.",
    familyId: null,
    requirements: [
      {
        id: "fr.a1.describe-people-and-things.r1",
        outcome: "Adjective agreement",
        focus: ["Adjective agreement"],
        acceptableEvidence:
          "The learner understands or produces adjective agreement in a new, meaningful example.",
      },
      {
        id: "fr.a1.describe-people-and-things.r2",
        outcome: "common adjective position",
        focus: ["common adjective position"],
        acceptableEvidence:
          "The learner understands or produces common adjective position in a new, meaningful example.",
      },
      {
        id: "fr.a1.describe-people-and-things.r3",
        outcome: "très",
        focus: ["très"],
        acceptableEvidence:
          "The learner understands or produces très in a new, meaningful example.",
      },
      {
        id: "fr.a1.describe-people-and-things.r4",
        outcome: "possessives and demonstratives",
        focus: ["possessives and demonstratives"],
        acceptableEvidence:
          "The learner understands or produces possessives and demonstratives in a new, meaningful example.",
      },
    ],
    exclude: ["Long BAGS-style exception lists."],
    practices: [
      {
        id: "fr.a1.describe-people-and-things.practice-1",
        index: 1,
        requirementIds: [
          "fr.a1.describe-people-and-things.r1",
          "fr.a1.describe-people-and-things.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.a1.describe-people-and-things.practice-2",
        index: 2,
        requirementIds: [
          "fr.a1.describe-people-and-things.r2",
          "fr.a1.describe-people-and-things.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.a1.describe-people-and-things.practice-3",
        index: 3,
        requirementIds: [
          "fr.a1.describe-people-and-things.r1",
          "fr.a1.describe-people-and-things.r2",
          "fr.a1.describe-people-and-things.r3",
          "fr.a1.describe-people-and-things.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.a1.likes-wants-and-ability",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 1,
    levelLabel: "Beginner 1",
    cefr: "A1",
    title: "Likes, wants, and ability",
    outcome: "Say what you like, want, can, and must do.",
    familyId: null,
    requirements: [
      {
        id: "fr.a1.likes-wants-and-ability.r1",
        outcome: "aimer, vouloir, pouvoir, devoir + infinitive",
        focus: ["aimer, vouloir, pouvoir, devoir + infinitive"],
        acceptableEvidence:
          "The learner understands or produces aimer, vouloir, pouvoir, devoir + infinitive in a new, meaningful example.",
      },
      {
        id: "fr.a1.likes-wants-and-ability.r2",
        outcome: "j'aimerais as a polite chunk",
        focus: ["j'aimerais as a polite chunk"],
        acceptableEvidence:
          "The learner understands or produces j'aimerais as a polite chunk in a new, meaningful example.",
      },
      {
        id: "fr.a1.likes-wants-and-ability.r3",
        outcome:
          "Use the chapter language to say what you like, want, can, and must do.",
        focus: [
          "Use the chapter language to say what you like, want, can, and must do.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to say what you like, want, can, and must do. in a new, meaningful example.",
      },
      {
        id: "fr.a1.likes-wants-and-ability.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Full conditional paradigm."],
    practices: [
      {
        id: "fr.a1.likes-wants-and-ability.practice-1",
        index: 1,
        requirementIds: [
          "fr.a1.likes-wants-and-ability.r1",
          "fr.a1.likes-wants-and-ability.r2",
          "fr.a1.likes-wants-and-ability.r3",
          "fr.a1.likes-wants-and-ability.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.a1.likes-wants-and-ability.practice-2",
        index: 2,
        requirementIds: [
          "fr.a1.likes-wants-and-ability.r1",
          "fr.a1.likes-wants-and-ability.r2",
          "fr.a1.likes-wants-and-ability.r3",
          "fr.a1.likes-wants-and-ability.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.a1.numbers-prices-and-amounts",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 1,
    levelLabel: "Beginner 1",
    cefr: "A1",
    title: "Numbers, prices, and amounts",
    outcome: "Understand and say common prices and quantities.",
    familyId: null,
    requirements: [
      {
        id: "fr.a1.numbers-prices-and-amounts.r1",
        outcome: "0-100 with French number formation",
        focus: ["0-100 with French number formation"],
        acceptableEvidence:
          "The learner understands or produces 0-100 with french number formation in a new, meaningful example.",
      },
      {
        id: "fr.a1.numbers-prices-and-amounts.r2",
        outcome: "euro",
        focus: ["euro"],
        acceptableEvidence:
          "The learner understands or produces euro in a new, meaningful example.",
      },
      {
        id: "fr.a1.numbers-prices-and-amounts.r3",
        outcome: "combien",
        focus: ["combien"],
        acceptableEvidence:
          "The learner understands or produces combien in a new, meaningful example.",
      },
      {
        id: "fr.a1.numbers-prices-and-amounts.r4",
        outcome: "basic partitives in food contexts",
        focus: ["basic partitives in food contexts"],
        acceptableEvidence:
          "The learner understands or produces basic partitives in food contexts in a new, meaningful example.",
      },
    ],
    exclude: ["Regional number variants."],
    practices: [
      {
        id: "fr.a1.numbers-prices-and-amounts.practice-1",
        index: 1,
        requirementIds: [
          "fr.a1.numbers-prices-and-amounts.r1",
          "fr.a1.numbers-prices-and-amounts.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.a1.numbers-prices-and-amounts.practice-2",
        index: 2,
        requirementIds: ["fr.a1.numbers-prices-and-amounts.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.a1.numbers-prices-and-amounts.practice-3",
        index: 3,
        requirementIds: ["fr.a1.numbers-prices-and-amounts.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.a1.numbers-prices-and-amounts.practice-4",
        index: 4,
        requirementIds: [
          "fr.a1.numbers-prices-and-amounts.r1",
          "fr.a1.numbers-prices-and-amounts.r2",
          "fr.a1.numbers-prices-and-amounts.r3",
          "fr.a1.numbers-prices-and-amounts.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.a1.time-and-dates",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 1,
    levelLabel: "Beginner 1",
    cefr: "A1",
    title: "Time and dates",
    outcome: "Arrange a simple time and date.",
    familyId: null,
    requirements: [
      {
        id: "fr.a1.time-and-dates.r1",
        outcome: "il est ..",
        focus: ["il est .."],
        acceptableEvidence:
          "The learner understands or produces il est .. in a new, meaningful example.",
      },
      {
        id: "fr.a1.time-and-dates.r2",
        outcome:
          "heure(s), days, months, cardinal dates, à, aujourd'hui/demain/hier",
        focus: [
          "heure(s), days, months, cardinal dates, à, aujourd'hui/demain/hier",
        ],
        acceptableEvidence:
          "The learner understands or produces heure(s), days, months, cardinal dates, à, aujourd'hui/demain/hier in a new, meaningful example.",
      },
      {
        id: "fr.a1.time-and-dates.r3",
        outcome: "Use the chapter language to arrange a simple time and date.",
        focus: ["Use the chapter language to arrange a simple time and date."],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to arrange a simple time and date. in a new, meaningful example.",
      },
      {
        id: "fr.a1.time-and-dates.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Formal calendar language."],
    practices: [
      {
        id: "fr.a1.time-and-dates.practice-1",
        index: 1,
        requirementIds: [
          "fr.a1.time-and-dates.r1",
          "fr.a1.time-and-dates.r2",
          "fr.a1.time-and-dates.r3",
          "fr.a1.time-and-dates.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.a1.time-and-dates.practice-2",
        index: 2,
        requirementIds: [
          "fr.a1.time-and-dates.r1",
          "fr.a1.time-and-dates.r2",
          "fr.a1.time-and-dates.r3",
          "fr.a1.time-and-dates.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.a2.completed-past-events",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 2,
    levelLabel: "Beginner 2",
    cefr: "A2",
    title: "Completed past events",
    outcome: "Say what happened in a simple sequence.",
    familyId: null,
    requirements: [
      {
        id: "fr.a2.completed-past-events.r1",
        outcome: "passé composé",
        focus: ["passé composé"],
        acceptableEvidence:
          "The learner understands or produces passé composé in a new, meaningful example.",
      },
      {
        id: "fr.a2.completed-past-events.r2",
        outcome: "avoir/être",
        focus: ["avoir/être"],
        acceptableEvidence:
          "The learner understands or produces avoir/être in a new, meaningful example.",
      },
      {
        id: "fr.a2.completed-past-events.r3",
        outcome: "frequent participles",
        focus: ["frequent participles"],
        acceptableEvidence:
          "The learner understands or produces frequent participles in a new, meaningful example.",
      },
      {
        id: "fr.a2.completed-past-events.r4",
        outcome: "agreement with être",
        focus: ["agreement with être"],
        acceptableEvidence:
          "The learner understands or produces agreement with être in a new, meaningful example.",
      },
    ],
    exclude: ["Object-pronoun agreement."],
    practices: [
      {
        id: "fr.a2.completed-past-events.practice-1",
        index: 1,
        requirementIds: [
          "fr.a2.completed-past-events.r1",
          "fr.a2.completed-past-events.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.a2.completed-past-events.practice-2",
        index: 2,
        requirementIds: ["fr.a2.completed-past-events.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.a2.completed-past-events.practice-3",
        index: 3,
        requirementIds: ["fr.a2.completed-past-events.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.a2.completed-past-events.practice-4",
        index: 4,
        requirementIds: [
          "fr.a2.completed-past-events.r1",
          "fr.a2.completed-past-events.r2",
          "fr.a2.completed-past-events.r3",
          "fr.a2.completed-past-events.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.a2.background-and-past-habit",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 2,
    levelLabel: "Beginner 2",
    cefr: "A2",
    title: "Background and past habit",
    outcome: "Describe what things were like or used to happen.",
    familyId: null,
    requirements: [
      {
        id: "fr.a2.background-and-past-habit.r1",
        outcome: "imparfait",
        focus: ["imparfait"],
        acceptableEvidence:
          "The learner understands or produces imparfait in a new, meaningful example.",
      },
      {
        id: "fr.a2.background-and-past-habit.r2",
        outcome: "first contrast with passé composé",
        focus: ["first contrast with passé composé"],
        acceptableEvidence:
          "The learner understands or produces first contrast with passé composé in a new, meaningful example.",
      },
      {
        id: "fr.a2.background-and-past-habit.r3",
        outcome:
          "Use the chapter language to describe what things were like or used to happen.",
        focus: [
          "Use the chapter language to describe what things were like or used to happen.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to describe what things were like or used to happen. in a new, meaningful example.",
      },
      {
        id: "fr.a2.background-and-past-habit.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Literary past."],
    practices: [
      {
        id: "fr.a2.background-and-past-habit.practice-1",
        index: 1,
        requirementIds: [
          "fr.a2.background-and-past-habit.r1",
          "fr.a2.background-and-past-habit.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.a2.background-and-past-habit.practice-2",
        index: 2,
        requirementIds: [
          "fr.a2.background-and-past-habit.r2",
          "fr.a2.background-and-past-habit.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.a2.background-and-past-habit.practice-3",
        index: 3,
        requirementIds: [
          "fr.a2.background-and-past-habit.r1",
          "fr.a2.background-and-past-habit.r2",
          "fr.a2.background-and-past-habit.r3",
          "fr.a2.background-and-past-habit.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.a2.near-and-planned-future",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 2,
    levelLabel: "Beginner 2",
    cefr: "A2",
    title: "Near and planned future",
    outcome: "Explain what is about to happen or planned.",
    familyId: null,
    requirements: [
      {
        id: "fr.a2.near-and-planned-future.r1",
        outcome: "aller + infinitive",
        focus: ["aller + infinitive"],
        acceptableEvidence:
          "The learner understands or produces aller + infinitive in a new, meaningful example.",
      },
      {
        id: "fr.a2.near-and-planned-future.r2",
        outcome: "present for schedules",
        focus: ["present for schedules"],
        acceptableEvidence:
          "The learner understands or produces present for schedules in a new, meaningful example.",
      },
      {
        id: "fr.a2.near-and-planned-future.r3",
        outcome: "simple future introduced for prediction",
        focus: ["simple future introduced for prediction"],
        acceptableEvidence:
          "The learner understands or produces simple future introduced for prediction in a new, meaningful example.",
      },
    ],
    exclude: ["Forcing simple future into every plan."],
    practices: [
      {
        id: "fr.a2.near-and-planned-future.practice-1",
        index: 1,
        requirementIds: [
          "fr.a2.near-and-planned-future.r1",
          "fr.a2.near-and-planned-future.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.a2.near-and-planned-future.practice-2",
        index: 2,
        requirementIds: ["fr.a2.near-and-planned-future.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.a2.near-and-planned-future.practice-3",
        index: 3,
        requirementIds: [
          "fr.a2.near-and-planned-future.r1",
          "fr.a2.near-and-planned-future.r2",
          "fr.a2.near-and-planned-future.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.a2.food-and-quantities",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 2,
    levelLabel: "Beginner 2",
    cefr: "A2",
    title: "Food and quantities",
    outcome: "Ask for usable amounts and talk about consumption.",
    familyId: null,
    requirements: [
      {
        id: "fr.a2.food-and-quantities.r1",
        outcome: "Partitive articles",
        focus: ["Partitive articles"],
        acceptableEvidence:
          "The learner understands or produces partitive articles in a new, meaningful example.",
      },
      {
        id: "fr.a2.food-and-quantities.r2",
        outcome: "de after quantity and negation",
        focus: ["de after quantity and negation"],
        acceptableEvidence:
          "The learner understands or produces de after quantity and negation in a new, meaningful example.",
      },
      {
        id: "fr.a2.food-and-quantities.r3",
        outcome: "containers and measurements",
        focus: ["containers and measurements"],
        acceptableEvidence:
          "The learner understands or produces containers and measurements in a new, meaningful example.",
      },
    ],
    exclude: ["Edge-case article analysis."],
    practices: [
      {
        id: "fr.a2.food-and-quantities.practice-1",
        index: 1,
        requirementIds: [
          "fr.a2.food-and-quantities.r1",
          "fr.a2.food-and-quantities.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.a2.food-and-quantities.practice-2",
        index: 2,
        requirementIds: ["fr.a2.food-and-quantities.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.a2.food-and-quantities.practice-3",
        index: 3,
        requirementIds: [
          "fr.a2.food-and-quantities.r1",
          "fr.a2.food-and-quantities.r2",
          "fr.a2.food-and-quantities.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.a2.objects-and-people-as-pronouns",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 2,
    levelLabel: "Beginner 2",
    cefr: "A2",
    title: "Objects and people as pronouns",
    outcome: "Avoid repeating a noun.",
    familyId: null,
    requirements: [
      {
        id: "fr.a2.objects-and-people-as-pronouns.r1",
        outcome: "Direct and indirect object pronouns",
        focus: ["Direct and indirect object pronouns"],
        acceptableEvidence:
          "The learner understands or produces direct and indirect object pronouns in a new, meaningful example.",
      },
      {
        id: "fr.a2.objects-and-people-as-pronouns.r2",
        outcome: "placement before finite verbs",
        focus: ["placement before finite verbs"],
        acceptableEvidence:
          "The learner understands or produces placement before finite verbs in a new, meaningful example.",
      },
      {
        id: "fr.a2.objects-and-people-as-pronouns.r3",
        outcome: "frequent lui/leur",
        focus: ["frequent lui/leur"],
        acceptableEvidence:
          "The learner understands or produces frequent lui/leur in a new, meaningful example.",
      },
    ],
    exclude: ["Double-pronoun order."],
    practices: [
      {
        id: "fr.a2.objects-and-people-as-pronouns.practice-1",
        index: 1,
        requirementIds: ["fr.a2.objects-and-people-as-pronouns.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.a2.objects-and-people-as-pronouns.practice-2",
        index: 2,
        requirementIds: ["fr.a2.objects-and-people-as-pronouns.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.a2.objects-and-people-as-pronouns.practice-3",
        index: 3,
        requirementIds: ["fr.a2.objects-and-people-as-pronouns.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.a2.objects-and-people-as-pronouns.practice-4",
        index: 4,
        requirementIds: [
          "fr.a2.objects-and-people-as-pronouns.r1",
          "fr.a2.objects-and-people-as-pronouns.r2",
          "fr.a2.objects-and-people-as-pronouns.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.a2.y-and-en",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 2,
    levelLabel: "Beginner 2",
    cefr: "A2",
    title: "Y and en",
    outcome: "Refer to places, things, and quantities naturally.",
    familyId: null,
    requirements: [
      {
        id: "fr.a2.y-and-en.r1",
        outcome: "High-frequency y and en meanings in chunks",
        focus: ["High-frequency y and en meanings in chunks"],
        acceptableEvidence:
          "The learner understands or produces high-frequency y and en meanings in chunks in a new, meaningful example.",
      },
      {
        id: "fr.a2.y-and-en.r2",
        outcome: "placement",
        focus: ["placement"],
        acceptableEvidence:
          "The learner understands or produces placement in a new, meaningful example.",
      },
      {
        id: "fr.a2.y-and-en.r3",
        outcome:
          "Use the chapter language to refer to places, things, and quantities naturally.",
        focus: [
          "Use the chapter language to refer to places, things, and quantities naturally.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to refer to places, things, and quantities naturally. in a new, meaningful example.",
      },
      {
        id: "fr.a2.y-and-en.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Every lexicalized expression."],
    practices: [
      {
        id: "fr.a2.y-and-en.practice-1",
        index: 1,
        requirementIds: ["fr.a2.y-and-en.r1", "fr.a2.y-and-en.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.a2.y-and-en.practice-2",
        index: 2,
        requirementIds: ["fr.a2.y-and-en.r2", "fr.a2.y-and-en.r4"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.a2.y-and-en.practice-3",
        index: 3,
        requirementIds: [
          "fr.a2.y-and-en.r1",
          "fr.a2.y-and-en.r2",
          "fr.a2.y-and-en.r3",
          "fr.a2.y-and-en.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.a2.places-and-movement",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 2,
    levelLabel: "Beginner 2",
    cefr: "A2",
    title: "Places and movement",
    outcome: "Explain where someone is and goes.",
    familyId: null,
    requirements: [
      {
        id: "fr.a2.places-and-movement.r1",
        outcome: "à/au/aux/en, de/du/des, cities vs countries",
        focus: ["à/au/aux/en, de/du/des, cities vs countries"],
        acceptableEvidence:
          "The learner understands or produces à/au/aux/en, de/du/des, cities vs countries in a new, meaningful example.",
      },
      {
        id: "fr.a2.places-and-movement.r2",
        outcome: "common location prepositions",
        focus: ["common location prepositions"],
        acceptableEvidence:
          "The learner understands or produces common location prepositions in a new, meaningful example.",
      },
      {
        id: "fr.a2.places-and-movement.r3",
        outcome:
          "Use the chapter language to explain where someone is and goes.",
        focus: [
          "Use the chapter language to explain where someone is and goes.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to explain where someone is and goes. in a new, meaningful example.",
      },
      {
        id: "fr.a2.places-and-movement.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["One English translation for each preposition."],
    practices: [
      {
        id: "fr.a2.places-and-movement.practice-1",
        index: 1,
        requirementIds: [
          "fr.a2.places-and-movement.r1",
          "fr.a2.places-and-movement.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.a2.places-and-movement.practice-2",
        index: 2,
        requirementIds: [
          "fr.a2.places-and-movement.r2",
          "fr.a2.places-and-movement.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.a2.places-and-movement.practice-3",
        index: 3,
        requirementIds: [
          "fr.a2.places-and-movement.r1",
          "fr.a2.places-and-movement.r2",
          "fr.a2.places-and-movement.r3",
          "fr.a2.places-and-movement.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.a2.requests-and-instructions",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 2,
    levelLabel: "Beginner 2",
    cefr: "A2",
    title: "Requests and instructions",
    outcome: "Ask or tell someone to act.",
    familyId: null,
    requirements: [
      {
        id: "fr.a2.requests-and-instructions.r1",
        outcome: "Imperative",
        focus: ["Imperative"],
        acceptableEvidence:
          "The learner understands or produces imperative in a new, meaningful example.",
      },
      {
        id: "fr.a2.requests-and-instructions.r2",
        outcome: "pronoun placement in common affirmative/negative forms",
        focus: ["pronoun placement in common affirmative/negative forms"],
        acceptableEvidence:
          "The learner understands or produces pronoun placement in common affirmative/negative forms in a new, meaningful example.",
      },
      {
        id: "fr.a2.requests-and-instructions.r3",
        outcome: "polite request frames",
        focus: ["polite request frames"],
        acceptableEvidence:
          "The learner understands or produces polite request frames in a new, meaningful example.",
      },
    ],
    exclude: ["Complete multi-pronoun imperative system."],
    practices: [
      {
        id: "fr.a2.requests-and-instructions.practice-1",
        index: 1,
        requirementIds: [
          "fr.a2.requests-and-instructions.r1",
          "fr.a2.requests-and-instructions.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.a2.requests-and-instructions.practice-2",
        index: 2,
        requirementIds: ["fr.a2.requests-and-instructions.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.a2.requests-and-instructions.practice-3",
        index: 3,
        requirementIds: [
          "fr.a2.requests-and-instructions.r1",
          "fr.a2.requests-and-instructions.r2",
          "fr.a2.requests-and-instructions.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.a2.compare-and-choose",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 2,
    levelLabel: "Beginner 2",
    cefr: "A2",
    title: "Compare and choose",
    outcome: "Compare alternatives and state a preference.",
    familyId: null,
    requirements: [
      {
        id: "fr.a2.compare-and-choose.r1",
        outcome: "plus/moins/aussi ..",
        focus: ["plus/moins/aussi .."],
        acceptableEvidence:
          "The learner understands or produces plus/moins/aussi .. in a new, meaningful example.",
      },
      {
        id: "fr.a2.compare-and-choose.r2",
        outcome: "que, superlatives, meilleur/mieux",
        focus: ["que, superlatives, meilleur/mieux"],
        acceptableEvidence:
          "The learner understands or produces que, superlatives, meilleur/mieux in a new, meaningful example.",
      },
      {
        id: "fr.a2.compare-and-choose.r3",
        outcome:
          "Use the chapter language to compare alternatives and state a preference.",
        focus: [
          "Use the chapter language to compare alternatives and state a preference.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to compare alternatives and state a preference. in a new, meaningful example.",
      },
      {
        id: "fr.a2.compare-and-choose.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Rare irregular comparisons."],
    practices: [
      {
        id: "fr.a2.compare-and-choose.practice-1",
        index: 1,
        requirementIds: [
          "fr.a2.compare-and-choose.r1",
          "fr.a2.compare-and-choose.r2",
          "fr.a2.compare-and-choose.r3",
          "fr.a2.compare-and-choose.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.a2.compare-and-choose.practice-2",
        index: 2,
        requirementIds: [
          "fr.a2.compare-and-choose.r1",
          "fr.a2.compare-and-choose.r2",
          "fr.a2.compare-and-choose.r3",
          "fr.a2.compare-and-choose.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.a2.everyday-spoken-french",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 2,
    levelLabel: "Beginner 2",
    cefr: "A2",
    title: "Everyday spoken French",
    outcome:
      "Follow ordinary reductions while keeping a clear productive base.",
    familyId: null,
    requirements: [
      {
        id: "fr.a2.everyday-spoken-french.r1",
        outcome:
          "on for nous, dropped ne, common contractions and fillers, question patterns",
        focus: [
          "on for nous, dropped ne, common contractions and fillers, question patterns",
        ],
        acceptableEvidence:
          "The learner understands or produces on for nous, dropped ne, common contractions and fillers, question patterns in a new, meaningful example.",
      },
      {
        id: "fr.a2.everyday-spoken-french.r2",
        outcome:
          "Use the chapter language to follow ordinary reductions while keeping a clear productive base.",
        focus: [
          "Use the chapter language to follow ordinary reductions while keeping a clear productive base.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to follow ordinary reductions while keeping a clear productive base. in a new, meaningful example.",
      },
      {
        id: "fr.a2.everyday-spoken-french.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Phonetic spelling or caricatured slang."],
    practices: [
      {
        id: "fr.a2.everyday-spoken-french.practice-1",
        index: 1,
        requirementIds: [
          "fr.a2.everyday-spoken-french.r1",
          "fr.a2.everyday-spoken-french.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.a2.everyday-spoken-french.practice-2",
        index: 2,
        requirementIds: ["fr.a2.everyday-spoken-french.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.a2.everyday-spoken-french.practice-3",
        index: 3,
        requirementIds: [
          "fr.a2.everyday-spoken-french.r1",
          "fr.a2.everyday-spoken-french.r2",
          "fr.a2.everyday-spoken-french.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.b1.tell-a-coherent-past-story",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 3,
    levelLabel: "Intermediate 1",
    cefr: "B1",
    title: "Tell a coherent past story",
    outcome: "Move between background, events, and earlier events.",
    familyId: null,
    requirements: [
      {
        id: "fr.b1.tell-a-coherent-past-story.r1",
        outcome: "imparfait vs passé composé",
        focus: ["imparfait vs passé composé"],
        acceptableEvidence:
          "The learner understands or produces imparfait vs passé composé in a new, meaningful example.",
      },
      {
        id: "fr.b1.tell-a-coherent-past-story.r2",
        outcome: "plus-que-parfait",
        focus: ["plus-que-parfait"],
        acceptableEvidence:
          "The learner understands or produces plus-que-parfait in a new, meaningful example.",
      },
      {
        id: "fr.b1.tell-a-coherent-past-story.r3",
        outcome: "temporal connectors",
        focus: ["temporal connectors"],
        acceptableEvidence:
          "The learner understands or produces temporal connectors in a new, meaningful example.",
      },
    ],
    exclude: ["passé simple production."],
    practices: [
      {
        id: "fr.b1.tell-a-coherent-past-story.practice-1",
        index: 1,
        requirementIds: ["fr.b1.tell-a-coherent-past-story.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b1.tell-a-coherent-past-story.practice-2",
        index: 2,
        requirementIds: ["fr.b1.tell-a-coherent-past-story.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b1.tell-a-coherent-past-story.practice-3",
        index: 3,
        requirementIds: ["fr.b1.tell-a-coherent-past-story.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b1.tell-a-coherent-past-story.practice-4",
        index: 4,
        requirementIds: [
          "fr.b1.tell-a-coherent-past-story.r1",
          "fr.b1.tell-a-coherent-past-story.r2",
          "fr.b1.tell-a-coherent-past-story.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.b1.give-advice-and-imagine",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 3,
    levelLabel: "Intermediate 1",
    cefr: "B1",
    title: "Give advice and imagine",
    outcome: "Make polite requests and discuss possible choices.",
    familyId: null,
    requirements: [
      {
        id: "fr.b1.give-advice-and-imagine.r1",
        outcome: "Present conditional",
        focus: ["Present conditional"],
        acceptableEvidence:
          "The learner understands or produces present conditional in a new, meaningful example.",
      },
      {
        id: "fr.b1.give-advice-and-imagine.r2",
        outcome: "je voudrais, on pourrait, tu devrais",
        focus: ["je voudrais, on pourrait, tu devrais"],
        acceptableEvidence:
          "The learner understands or produces je voudrais, on pourrait, tu devrais in a new, meaningful example.",
      },
      {
        id: "fr.b1.give-advice-and-imagine.r3",
        outcome: "si + imparfait",
        focus: ["si + imparfait"],
        acceptableEvidence:
          "The learner understands or produces si + imparfait in a new, meaningful example.",
      },
    ],
    exclude: ["Full counterfactual system at once."],
    practices: [
      {
        id: "fr.b1.give-advice-and-imagine.practice-1",
        index: 1,
        requirementIds: [
          "fr.b1.give-advice-and-imagine.r1",
          "fr.b1.give-advice-and-imagine.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b1.give-advice-and-imagine.practice-2",
        index: 2,
        requirementIds: ["fr.b1.give-advice-and-imagine.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b1.give-advice-and-imagine.practice-3",
        index: 3,
        requirementIds: [
          "fr.b1.give-advice-and-imagine.r1",
          "fr.b1.give-advice-and-imagine.r2",
          "fr.b1.give-advice-and-imagine.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.b1.express-necessity-and-feeling",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 3,
    levelLabel: "Intermediate 1",
    cefr: "B1",
    title: "Express necessity and feeling",
    outcome: "Say what is wanted, necessary, feared, or appreciated.",
    familyId: null,
    requirements: [
      {
        id: "fr.b1.express-necessity-and-feeling.r1",
        outcome: "Present subjunctive after high-frequency expressions",
        focus: ["Present subjunctive after high-frequency expressions"],
        acceptableEvidence:
          "The learner understands or produces present subjunctive after high-frequency expressions in a new, meaningful example.",
      },
      {
        id: "fr.b1.express-necessity-and-feeling.r2",
        outcome: "common irregulars",
        focus: ["common irregulars"],
        acceptableEvidence:
          "The learner understands or produces common irregulars in a new, meaningful example.",
      },
      {
        id: "fr.b1.express-necessity-and-feeling.r3",
        outcome:
          "Use the chapter language to say what is wanted, necessary, feared, or appreciated.",
        focus: [
          "Use the chapter language to say what is wanted, necessary, feared, or appreciated.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to say what is wanted, necessary, feared, or appreciated. in a new, meaningful example.",
      },
      {
        id: "fr.b1.express-necessity-and-feeling.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Exhaustive trigger lists."],
    practices: [
      {
        id: "fr.b1.express-necessity-and-feeling.practice-1",
        index: 1,
        requirementIds: [
          "fr.b1.express-necessity-and-feeling.r1",
          "fr.b1.express-necessity-and-feeling.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b1.express-necessity-and-feeling.practice-2",
        index: 2,
        requirementIds: ["fr.b1.express-necessity-and-feeling.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b1.express-necessity-and-feeling.practice-3",
        index: 3,
        requirementIds: ["fr.b1.express-necessity-and-feeling.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b1.express-necessity-and-feeling.practice-4",
        index: 4,
        requirementIds: [
          "fr.b1.express-necessity-and-feeling.r1",
          "fr.b1.express-necessity-and-feeling.r2",
          "fr.b1.express-necessity-and-feeling.r3",
          "fr.b1.express-necessity-and-feeling.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.b1.connect-reasons-and-results",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 3,
    levelLabel: "Intermediate 1",
    cefr: "B1",
    title: "Connect reasons and results",
    outcome: "Build a clear multi-sentence explanation.",
    familyId: null,
    requirements: [
      {
        id: "fr.b1.connect-reasons-and-results.r1",
        outcome: "Cause, contrast, result, concession, purpose",
        focus: ["Cause, contrast, result, concession, purpose"],
        acceptableEvidence:
          "The learner understands or produces cause, contrast, result, concession, purpose in a new, meaningful example.",
      },
      {
        id: "fr.b1.connect-reasons-and-results.r2",
        outcome: "spoken and written connector differences",
        focus: ["spoken and written connector differences"],
        acceptableEvidence:
          "The learner understands or produces spoken and written connector differences in a new, meaningful example.",
      },
      {
        id: "fr.b1.connect-reasons-and-results.r3",
        outcome:
          "Use the chapter language to build a clear multi-sentence explanation.",
        focus: [
          "Use the chapter language to build a clear multi-sentence explanation.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to build a clear multi-sentence explanation. in a new, meaningful example.",
      },
      {
        id: "fr.b1.connect-reasons-and-results.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Essay connectors in casual speech."],
    practices: [
      {
        id: "fr.b1.connect-reasons-and-results.practice-1",
        index: 1,
        requirementIds: [
          "fr.b1.connect-reasons-and-results.r1",
          "fr.b1.connect-reasons-and-results.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b1.connect-reasons-and-results.practice-2",
        index: 2,
        requirementIds: [
          "fr.b1.connect-reasons-and-results.r2",
          "fr.b1.connect-reasons-and-results.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b1.connect-reasons-and-results.practice-3",
        index: 3,
        requirementIds: [
          "fr.b1.connect-reasons-and-results.r1",
          "fr.b1.connect-reasons-and-results.r2",
          "fr.b1.connect-reasons-and-results.r3",
          "fr.b1.connect-reasons-and-results.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.b1.use-two-pronouns-without-freezing",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 3,
    levelLabel: "Intermediate 1",
    cefr: "B1",
    title: "Use two pronouns without freezing",
    outcome: "Produce frequent combinations in ordinary speech.",
    familyId: null,
    requirements: [
      {
        id: "fr.b1.use-two-pronouns-without-freezing.r1",
        outcome: "Pronoun order before finite verbs and with infinitives",
        focus: ["Pronoun order before finite verbs and with infinitives"],
        acceptableEvidence:
          "The learner understands or produces pronoun order before finite verbs and with infinitives in a new, meaningful example.",
      },
      {
        id: "fr.b1.use-two-pronouns-without-freezing.r2",
        outcome: "high-frequency pairs",
        focus: ["high-frequency pairs"],
        acceptableEvidence:
          "The learner understands or produces high-frequency pairs in a new, meaningful example.",
      },
      {
        id: "fr.b1.use-two-pronouns-without-freezing.r3",
        outcome:
          "Use the chapter language to produce frequent combinations in ordinary speech.",
        focus: [
          "Use the chapter language to produce frequent combinations in ordinary speech.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to produce frequent combinations in ordinary speech. in a new, meaningful example.",
      },
      {
        id: "fr.b1.use-two-pronouns-without-freezing.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Every imperative-order exception initially."],
    practices: [
      {
        id: "fr.b1.use-two-pronouns-without-freezing.practice-1",
        index: 1,
        requirementIds: [
          "fr.b1.use-two-pronouns-without-freezing.r1",
          "fr.b1.use-two-pronouns-without-freezing.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b1.use-two-pronouns-without-freezing.practice-2",
        index: 2,
        requirementIds: ["fr.b1.use-two-pronouns-without-freezing.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b1.use-two-pronouns-without-freezing.practice-3",
        index: 3,
        requirementIds: ["fr.b1.use-two-pronouns-without-freezing.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b1.use-two-pronouns-without-freezing.practice-4",
        index: 4,
        requirementIds: [
          "fr.b1.use-two-pronouns-without-freezing.r1",
          "fr.b1.use-two-pronouns-without-freezing.r2",
          "fr.b1.use-two-pronouns-without-freezing.r3",
          "fr.b1.use-two-pronouns-without-freezing.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.b1.refer-precisely",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 3,
    levelLabel: "Intermediate 1",
    cefr: "B1",
    title: "Refer precisely",
    outcome: "Add information about a person, thing, place, or possession.",
    familyId: null,
    requirements: [
      {
        id: "fr.b1.refer-precisely.r1",
        outcome: "qui, que, où, dont",
        focus: ["qui, que, où, dont"],
        acceptableEvidence:
          "The learner understands or produces qui, que, où, dont in a new, meaningful example.",
      },
      {
        id: "fr.b1.refer-precisely.r2",
        outcome: "antecedent clarity",
        focus: ["antecedent clarity"],
        acceptableEvidence:
          "The learner understands or produces antecedent clarity in a new, meaningful example.",
      },
      {
        id: "fr.b1.refer-precisely.r3",
        outcome:
          "Use the chapter language to add information about a person, thing, place, or possession.",
        focus: [
          "Use the chapter language to add information about a person, thing, place, or possession.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to add information about a person, thing, place, or possession. in a new, meaningful example.",
      },
      {
        id: "fr.b1.refer-precisely.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Formal compound relatives in production."],
    practices: [
      {
        id: "fr.b1.refer-precisely.practice-1",
        index: 1,
        requirementIds: [
          "fr.b1.refer-precisely.r1",
          "fr.b1.refer-precisely.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b1.refer-precisely.practice-2",
        index: 2,
        requirementIds: [
          "fr.b1.refer-precisely.r2",
          "fr.b1.refer-precisely.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b1.refer-precisely.practice-3",
        index: 3,
        requirementIds: [
          "fr.b1.refer-precisely.r1",
          "fr.b1.refer-precisely.r2",
          "fr.b1.refer-precisely.r3",
          "fr.b1.refer-precisely.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.b1.report-a-message",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 3,
    levelLabel: "Intermediate 1",
    cefr: "B1",
    title: "Report a message",
    outcome: "Relay what someone said, asked, or requested.",
    familyId: null,
    requirements: [
      {
        id: "fr.b1.report-a-message.r1",
        outcome:
          "Reporting verbs, indirect questions, pronoun/deictic changes, necessary tense shifts",
        focus: [
          "Reporting verbs, indirect questions, pronoun/deictic changes, necessary tense shifts",
        ],
        acceptableEvidence:
          "The learner understands or produces reporting verbs, indirect questions, pronoun/deictic changes, necessary tense shifts in a new, meaningful example.",
      },
      {
        id: "fr.b1.report-a-message.r2",
        outcome:
          "Use the chapter language to relay what someone said, asked, or requested.",
        focus: [
          "Use the chapter language to relay what someone said, asked, or requested.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to relay what someone said, asked, or requested. in a new, meaningful example.",
      },
      {
        id: "fr.b1.report-a-message.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Mechanical backshift regardless of context."],
    practices: [
      {
        id: "fr.b1.report-a-message.practice-1",
        index: 1,
        requirementIds: [
          "fr.b1.report-a-message.r1",
          "fr.b1.report-a-message.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b1.report-a-message.practice-2",
        index: 2,
        requirementIds: ["fr.b1.report-a-message.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b1.report-a-message.practice-3",
        index: 3,
        requirementIds: [
          "fr.b1.report-a-message.r1",
          "fr.b1.report-a-message.r2",
          "fr.b1.report-a-message.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.b1.express-duration-and-recent-change",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 3,
    levelLabel: "Intermediate 1",
    cefr: "B1",
    title: "Express duration and recent change",
    outcome: "Say since when, for how long, just now, and still.",
    familyId: null,
    requirements: [
      {
        id: "fr.b1.express-duration-and-recent-change.r1",
        outcome:
          "depuis, pendant, il y a, venir de, être en train de, encore/ne ..",
        focus: [
          "depuis, pendant, il y a, venir de, être en train de, encore/ne ..",
        ],
        acceptableEvidence:
          "The learner understands or produces depuis, pendant, il y a, venir de, être en train de, encore/ne .. in a new, meaningful example.",
      },
      {
        id: "fr.b1.express-duration-and-recent-change.r2",
        outcome: "plus",
        focus: ["plus"],
        acceptableEvidence:
          "The learner understands or produces plus in a new, meaningful example.",
      },
      {
        id: "fr.b1.express-duration-and-recent-change.r3",
        outcome:
          "Use the chapter language to say since when, for how long, just now, and still.",
        focus: [
          "Use the chapter language to say since when, for how long, just now, and still.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to say since when, for how long, just now, and still. in a new, meaningful example.",
      },
      {
        id: "fr.b1.express-duration-and-recent-change.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Treating English progressive as default."],
    practices: [
      {
        id: "fr.b1.express-duration-and-recent-change.practice-1",
        index: 1,
        requirementIds: [
          "fr.b1.express-duration-and-recent-change.r1",
          "fr.b1.express-duration-and-recent-change.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b1.express-duration-and-recent-change.practice-2",
        index: 2,
        requirementIds: [
          "fr.b1.express-duration-and-recent-change.r2",
          "fr.b1.express-duration-and-recent-change.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b1.express-duration-and-recent-change.practice-3",
        index: 3,
        requirementIds: [
          "fr.b1.express-duration-and-recent-change.r1",
          "fr.b1.express-duration-and-recent-change.r2",
          "fr.b1.express-duration-and-recent-change.r3",
          "fr.b1.express-duration-and-recent-change.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.b1.present-actions-impersonally",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 3,
    levelLabel: "Intermediate 1",
    cefr: "B1",
    title: "Present actions impersonally",
    outcome: "Explain what is done, expected, or allowed.",
    familyId: null,
    requirements: [
      {
        id: "fr.b1.present-actions-impersonally.r1",
        outcome:
          "on, passive voice in frequent contexts, il faut, impersonal expressions",
        focus: [
          "on, passive voice in frequent contexts, il faut, impersonal expressions",
        ],
        acceptableEvidence:
          "The learner understands or produces on, passive voice in frequent contexts, il faut, impersonal expressions in a new, meaningful example.",
      },
      {
        id: "fr.b1.present-actions-impersonally.r2",
        outcome:
          "Use the chapter language to explain what is done, expected, or allowed.",
        focus: [
          "Use the chapter language to explain what is done, expected, or allowed.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to explain what is done, expected, or allowed. in a new, meaningful example.",
      },
      {
        id: "fr.b1.present-actions-impersonally.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Bureaucratic passive overuse."],
    practices: [
      {
        id: "fr.b1.present-actions-impersonally.practice-1",
        index: 1,
        requirementIds: [
          "fr.b1.present-actions-impersonally.r1",
          "fr.b1.present-actions-impersonally.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b1.present-actions-impersonally.practice-2",
        index: 2,
        requirementIds: ["fr.b1.present-actions-impersonally.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b1.present-actions-impersonally.practice-3",
        index: 3,
        requirementIds: [
          "fr.b1.present-actions-impersonally.r1",
          "fr.b1.present-actions-impersonally.r2",
          "fr.b1.present-actions-impersonally.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.b1.choose-social-register",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 3,
    levelLabel: "Intermediate 1",
    cefr: "B1",
    title: "Choose social register",
    outcome: "Adapt address and requests to relationship and setting.",
    familyId: null,
    requirements: [
      {
        id: "fr.b1.choose-social-register.r1",
        outcome: "tu/vous, softeners, titles, spoken vs service/work phrasing",
        focus: ["tu/vous, softeners, titles, spoken vs service/work phrasing"],
        acceptableEvidence:
          "The learner understands or produces tu/vous, softeners, titles, spoken vs service/work phrasing in a new, meaningful example.",
      },
      {
        id: "fr.b1.choose-social-register.r2",
        outcome:
          "Use the chapter language to adapt address and requests to relationship and setting.",
        focus: [
          "Use the chapter language to adapt address and requests to relationship and setting.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to adapt address and requests to relationship and setting. in a new, meaningful example.",
      },
      {
        id: "fr.b1.choose-social-register.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["One universal rule for when friendship permits tu."],
    practices: [
      {
        id: "fr.b1.choose-social-register.practice-1",
        index: 1,
        requirementIds: [
          "fr.b1.choose-social-register.r1",
          "fr.b1.choose-social-register.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b1.choose-social-register.practice-2",
        index: 2,
        requirementIds: ["fr.b1.choose-social-register.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b1.choose-social-register.practice-3",
        index: 3,
        requirementIds: [
          "fr.b1.choose-social-register.r1",
          "fr.b1.choose-social-register.r2",
          "fr.b1.choose-social-register.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.b2.hypothesize-and-regret",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 4,
    levelLabel: "Intermediate 2",
    cefr: "B2",
    title: "Hypothesize and regret",
    outcome: "Discuss possible, unreal, and past counterfactual situations.",
    familyId: null,
    requirements: [
      {
        id: "fr.b2.hypothesize-and-regret.r1",
        outcome: "si patterns, conditional present/past, plus-que-parfait",
        focus: ["si patterns, conditional present/past, plus-que-parfait"],
        acceptableEvidence:
          "The learner understands or produces si patterns, conditional present/past, plus-que-parfait in a new, meaningful example.",
      },
      {
        id: "fr.b2.hypothesize-and-regret.r2",
        outcome:
          "Use the chapter language to discuss possible, unreal, and past counterfactual situations.",
        focus: [
          "Use the chapter language to discuss possible, unreal, and past counterfactual situations.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to discuss possible, unreal, and past counterfactual situations. in a new, meaningful example.",
      },
      {
        id: "fr.b2.hypothesize-and-regret.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Mixing conditional after si."],
    practices: [
      {
        id: "fr.b2.hypothesize-and-regret.practice-1",
        index: 1,
        requirementIds: ["fr.b2.hypothesize-and-regret.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b2.hypothesize-and-regret.practice-2",
        index: 2,
        requirementIds: ["fr.b2.hypothesize-and-regret.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b2.hypothesize-and-regret.practice-3",
        index: 3,
        requirementIds: ["fr.b2.hypothesize-and-regret.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b2.hypothesize-and-regret.practice-4",
        index: 4,
        requirementIds: [
          "fr.b2.hypothesize-and-regret.r1",
          "fr.b2.hypothesize-and-regret.r2",
          "fr.b2.hypothesize-and-regret.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.b2.keep-tense-and-mood-aligned",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 4,
    levelLabel: "Intermediate 2",
    cefr: "B2",
    title: "Keep tense and mood aligned",
    outcome: "Sustain viewpoint across a developed response.",
    familyId: null,
    requirements: [
      {
        id: "fr.b2.keep-tense-and-mood-aligned.r1",
        outcome:
          "Subjunctive tenses used in current French, future/conditional, reported speech, anteriority",
        focus: [
          "Subjunctive tenses used in current French, future/conditional, reported speech, anteriority",
        ],
        acceptableEvidence:
          "The learner understands or produces subjunctive tenses used in current french, future/conditional, reported speech, anteriority in a new, meaningful example.",
      },
      {
        id: "fr.b2.keep-tense-and-mood-aligned.r2",
        outcome:
          "Use the chapter language to sustain viewpoint across a developed response.",
        focus: [
          "Use the chapter language to sustain viewpoint across a developed response.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to sustain viewpoint across a developed response. in a new, meaningful example.",
      },
      {
        id: "fr.b2.keep-tense-and-mood-aligned.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Literary subjunctive production."],
    practices: [
      {
        id: "fr.b2.keep-tense-and-mood-aligned.practice-1",
        index: 1,
        requirementIds: ["fr.b2.keep-tense-and-mood-aligned.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b2.keep-tense-and-mood-aligned.practice-2",
        index: 2,
        requirementIds: ["fr.b2.keep-tense-and-mood-aligned.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b2.keep-tense-and-mood-aligned.practice-3",
        index: 3,
        requirementIds: ["fr.b2.keep-tense-and-mood-aligned.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b2.keep-tense-and-mood-aligned.practice-4",
        index: 4,
        requirementIds: [
          "fr.b2.keep-tense-and-mood-aligned.r1",
          "fr.b2.keep-tense-and-mood-aligned.r2",
          "fr.b2.keep-tense-and-mood-aligned.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.b2.control-past-participle-agreement",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 4,
    levelLabel: "Intermediate 2",
    cefr: "B2",
    title: "Control past-participle agreement",
    outcome: "Apply the cases that matter in edited and careful French.",
    familyId: null,
    requirements: [
      {
        id: "fr.b2.control-past-participle-agreement.r1",
        outcome:
          "Agreement with être, preceding direct objects, pronominal verbs",
        focus: [
          "Agreement with être, preceding direct objects, pronominal verbs",
        ],
        acceptableEvidence:
          "The learner understands or produces agreement with être, preceding direct objects, pronominal verbs in a new, meaningful example.",
      },
      {
        id: "fr.b2.control-past-participle-agreement.r2",
        outcome: "spoken audibility vs written control",
        focus: ["spoken audibility vs written control"],
        acceptableEvidence:
          "The learner understands or produces spoken audibility vs written control in a new, meaningful example.",
      },
      {
        id: "fr.b2.control-past-participle-agreement.r3",
        outcome:
          "Use the chapter language to apply the cases that matter in edited and careful French.",
        focus: [
          "Use the chapter language to apply the cases that matter in edited and careful French.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to apply the cases that matter in edited and careful french. in a new, meaningful example.",
      },
      {
        id: "fr.b2.control-past-participle-agreement.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Obscure prescriptive edge cases."],
    practices: [
      {
        id: "fr.b2.control-past-participle-agreement.practice-1",
        index: 1,
        requirementIds: [
          "fr.b2.control-past-participle-agreement.r1",
          "fr.b2.control-past-participle-agreement.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b2.control-past-participle-agreement.practice-2",
        index: 2,
        requirementIds: ["fr.b2.control-past-participle-agreement.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b2.control-past-participle-agreement.practice-3",
        index: 3,
        requirementIds: ["fr.b2.control-past-participle-agreement.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b2.control-past-participle-agreement.practice-4",
        index: 4,
        requirementIds: [
          "fr.b2.control-past-participle-agreement.r1",
          "fr.b2.control-past-participle-agreement.r2",
          "fr.b2.control-past-participle-agreement.r3",
          "fr.b2.control-past-participle-agreement.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.b2.develop-an-argument",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 4,
    levelLabel: "Intermediate 2",
    cefr: "B2",
    title: "Develop an argument",
    outcome: "Support, qualify, concede, reformulate, and conclude.",
    familyId: null,
    requirements: [
      {
        id: "fr.b2.develop-an-argument.r1",
        outcome:
          "Discourse organizers, reference, stance phrases, examples and counterexamples",
        focus: [
          "Discourse organizers, reference, stance phrases, examples and counterexamples",
        ],
        acceptableEvidence:
          "The learner understands or produces discourse organizers, reference, stance phrases, examples and counterexamples in a new, meaningful example.",
      },
      {
        id: "fr.b2.develop-an-argument.r2",
        outcome:
          "Use the chapter language to support, qualify, concede, reformulate, and conclude.",
        focus: [
          "Use the chapter language to support, qualify, concede, reformulate, and conclude.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to support, qualify, concede, reformulate, and conclude. in a new, meaningful example.",
      },
      {
        id: "fr.b2.develop-an-argument.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Stacking formal connectors."],
    practices: [
      {
        id: "fr.b2.develop-an-argument.practice-1",
        index: 1,
        requirementIds: [
          "fr.b2.develop-an-argument.r1",
          "fr.b2.develop-an-argument.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b2.develop-an-argument.practice-2",
        index: 2,
        requirementIds: ["fr.b2.develop-an-argument.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b2.develop-an-argument.practice-3",
        index: 3,
        requirementIds: [
          "fr.b2.develop-an-argument.r1",
          "fr.b2.develop-an-argument.r2",
          "fr.b2.develop-an-argument.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.b2.focus-and-resume-information",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 4,
    levelLabel: "Intermediate 2",
    cefr: "B2",
    title: "Focus and resume information",
    outcome: "Keep topics and pronoun reference clear.",
    familyId: null,
    requirements: [
      {
        id: "fr.b2.focus-and-resume-information.r1",
        outcome: "Dislocation, c'est ..",
        focus: ["Dislocation, c'est .."],
        acceptableEvidence:
          "The learner understands or produces dislocation, c'est .. in a new, meaningful example.",
      },
      {
        id: "fr.b2.focus-and-resume-information.r2",
        outcome: "qui/que, tonic pronouns, y/en, ellipsis, spoken focus",
        focus: ["qui/que, tonic pronouns, y/en, ellipsis, spoken focus"],
        acceptableEvidence:
          "The learner understands or produces qui/que, tonic pronouns, y/en, ellipsis, spoken focus in a new, meaningful example.",
      },
      {
        id: "fr.b2.focus-and-resume-information.r3",
        outcome:
          "Use the chapter language to keep topics and pronoun reference clear.",
        focus: [
          "Use the chapter language to keep topics and pronoun reference clear.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to keep topics and pronoun reference clear. in a new, meaningful example.",
      },
      {
        id: "fr.b2.focus-and-resume-information.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Treating dislocation as always informal or wrong."],
    practices: [
      {
        id: "fr.b2.focus-and-resume-information.practice-1",
        index: 1,
        requirementIds: [
          "fr.b2.focus-and-resume-information.r1",
          "fr.b2.focus-and-resume-information.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b2.focus-and-resume-information.practice-2",
        index: 2,
        requirementIds: [
          "fr.b2.focus-and-resume-information.r2",
          "fr.b2.focus-and-resume-information.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b2.focus-and-resume-information.practice-3",
        index: 3,
        requirementIds: [
          "fr.b2.focus-and-resume-information.r1",
          "fr.b2.focus-and-resume-information.r2",
          "fr.b2.focus-and-resume-information.r3",
          "fr.b2.focus-and-resume-information.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.b2.calibrate-certainty-and-distance",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 4,
    levelLabel: "Intermediate 2",
    cefr: "B2",
    title: "Calibrate certainty and distance",
    outcome: "Separate fact, report, inference, and speculation.",
    familyId: null,
    requirements: [
      {
        id: "fr.b2.calibrate-certainty-and-distance.r1",
        outcome:
          "Modal expressions, conditional journalism, mood, adverbs, reporting verbs",
        focus: [
          "Modal expressions, conditional journalism, mood, adverbs, reporting verbs",
        ],
        acceptableEvidence:
          "The learner understands or produces modal expressions, conditional journalism, mood, adverbs, reporting verbs in a new, meaningful example.",
      },
      {
        id: "fr.b2.calibrate-certainty-and-distance.r2",
        outcome:
          "Use the chapter language to separate fact, report, inference, and speculation.",
        focus: [
          "Use the chapter language to separate fact, report, inference, and speculation.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to separate fact, report, inference, and speculation. in a new, meaningful example.",
      },
      {
        id: "fr.b2.calibrate-certainty-and-distance.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Saying conditional always means hypothetical."],
    practices: [
      {
        id: "fr.b2.calibrate-certainty-and-distance.practice-1",
        index: 1,
        requirementIds: ["fr.b2.calibrate-certainty-and-distance.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b2.calibrate-certainty-and-distance.practice-2",
        index: 2,
        requirementIds: ["fr.b2.calibrate-certainty-and-distance.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b2.calibrate-certainty-and-distance.practice-3",
        index: 3,
        requirementIds: ["fr.b2.calibrate-certainty-and-distance.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b2.calibrate-certainty-and-distance.practice-4",
        index: 4,
        requirementIds: [
          "fr.b2.calibrate-certainty-and-distance.r1",
          "fr.b2.calibrate-certainty-and-distance.r2",
          "fr.b2.calibrate-certainty-and-distance.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.b2.shift-spoken-and-written-register",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 4,
    levelLabel: "Intermediate 2",
    cefr: "B2",
    title: "Shift spoken and written register",
    outcome:
      "Adapt the same message to conversation, work, and formal writing.",
    familyId: null,
    requirements: [
      {
        id: "fr.b2.shift-spoken-and-written-register.r1",
        outcome:
          "Negation, question forms, vocabulary, sentence packaging, address",
        focus: [
          "Negation, question forms, vocabulary, sentence packaging, address",
        ],
        acceptableEvidence:
          "The learner understands or produces negation, question forms, vocabulary, sentence packaging, address in a new, meaningful example.",
      },
      {
        id: "fr.b2.shift-spoken-and-written-register.r2",
        outcome:
          "Use the chapter language to adapt the same message to conversation, work, and formal writing.",
        focus: [
          "Use the chapter language to adapt the same message to conversation, work, and formal writing.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to adapt the same message to conversation, work, and formal writing. in a new, meaningful example.",
      },
      {
        id: "fr.b2.shift-spoken-and-written-register.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["“Spoken French” as slang alone."],
    practices: [
      {
        id: "fr.b2.shift-spoken-and-written-register.practice-1",
        index: 1,
        requirementIds: [
          "fr.b2.shift-spoken-and-written-register.r1",
          "fr.b2.shift-spoken-and-written-register.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b2.shift-spoken-and-written-register.practice-2",
        index: 2,
        requirementIds: ["fr.b2.shift-spoken-and-written-register.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b2.shift-spoken-and-written-register.practice-3",
        index: 3,
        requirementIds: [
          "fr.b2.shift-spoken-and-written-register.r1",
          "fr.b2.shift-spoken-and-written-register.r2",
          "fr.b2.shift-spoken-and-written-register.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.b2.interpret-implied-meaning",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 4,
    levelLabel: "Intermediate 2",
    cefr: "B2",
    title: "Interpret implied meaning",
    outcome:
      "Follow indirect refusals, understatement, irony, and interpersonal stance.",
    familyId: null,
    requirements: [
      {
        id: "fr.b2.interpret-implied-meaning.r1",
        outcome: "Prosody, particles, context, politeness, idiomatic phrasing",
        focus: ["Prosody, particles, context, politeness, idiomatic phrasing"],
        acceptableEvidence:
          "The learner understands or produces prosody, particles, context, politeness, idiomatic phrasing in a new, meaningful example.",
      },
      {
        id: "fr.b2.interpret-implied-meaning.r2",
        outcome:
          "Use the chapter language to follow indirect refusals, understatement, irony, and interpersonal stance.",
        focus: [
          "Use the chapter language to follow indirect refusals, understatement, irony, and interpersonal stance.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to follow indirect refusals, understatement, irony, and interpersonal stance. in a new, meaningful example.",
      },
      {
        id: "fr.b2.interpret-implied-meaning.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["National personality stereotypes."],
    practices: [
      {
        id: "fr.b2.interpret-implied-meaning.practice-1",
        index: 1,
        requirementIds: ["fr.b2.interpret-implied-meaning.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b2.interpret-implied-meaning.practice-2",
        index: 2,
        requirementIds: ["fr.b2.interpret-implied-meaning.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b2.interpret-implied-meaning.practice-3",
        index: 3,
        requirementIds: ["fr.b2.interpret-implied-meaning.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b2.interpret-implied-meaning.practice-4",
        index: 4,
        requirementIds: [
          "fr.b2.interpret-implied-meaning.r1",
          "fr.b2.interpret-implied-meaning.r2",
          "fr.b2.interpret-implied-meaning.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.b2.report-and-summarize-sources",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 4,
    levelLabel: "Intermediate 2",
    cefr: "B2",
    title: "Report and summarize sources",
    outcome: "Relay a point accurately and economically.",
    familyId: null,
    requirements: [
      {
        id: "fr.b2.report-and-summarize-sources.r1",
        outcome:
          "Reporting verbs, paraphrase, source distance, tense/deixis, nominal reference",
        focus: [
          "Reporting verbs, paraphrase, source distance, tense/deixis, nominal reference",
        ],
        acceptableEvidence:
          "The learner understands or produces reporting verbs, paraphrase, source distance, tense/deixis, nominal reference in a new, meaningful example.",
      },
      {
        id: "fr.b2.report-and-summarize-sources.r2",
        outcome:
          "Use the chapter language to relay a point accurately and economically.",
        focus: [
          "Use the chapter language to relay a point accurately and economically.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to relay a point accurately and economically. in a new, meaningful example.",
      },
      {
        id: "fr.b2.report-and-summarize-sources.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Journalist-style complexity without need."],
    practices: [
      {
        id: "fr.b2.report-and-summarize-sources.practice-1",
        index: 1,
        requirementIds: [
          "fr.b2.report-and-summarize-sources.r1",
          "fr.b2.report-and-summarize-sources.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b2.report-and-summarize-sources.practice-2",
        index: 2,
        requirementIds: ["fr.b2.report-and-summarize-sources.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b2.report-and-summarize-sources.practice-3",
        index: 3,
        requirementIds: [
          "fr.b2.report-and-summarize-sources.r1",
          "fr.b2.report-and-summarize-sources.r2",
          "fr.b2.report-and-summarize-sources.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.b2.connected-standard-french",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 4,
    levelLabel: "Intermediate 2",
    cefr: "B2",
    title: "Connected standard French",
    outcome: "Recognize familiar language when words run together.",
    familyId: null,
    requirements: [
      {
        id: "fr.b2.connected-standard-french.r1",
        outcome:
          "Obligatory and prohibited liaison in frequent structures, enchaînement, silent endings, and meaning-bearing sound contrasts",
        focus: [
          "Obligatory and prohibited liaison in frequent structures, enchaînement, silent endings, and meaning-bearing sound contrasts",
        ],
        acceptableEvidence:
          "The learner understands or produces obligatory and prohibited liaison in frequent structures, enchaînement, silent endings, and meaning-bearing sound contrasts in a new, meaningful example.",
      },
      {
        id: "fr.b2.connected-standard-french.r2",
        outcome:
          "Use the chapter language to recognize familiar language when words run together.",
        focus: [
          "Use the chapter language to recognize familiar language when words run together.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to recognize familiar language when words run together. in a new, meaningful example.",
      },
      {
        id: "fr.b2.connected-standard-french.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Accent imitation."],
    practices: [
      {
        id: "fr.b2.connected-standard-french.practice-1",
        index: 1,
        requirementIds: [
          "fr.b2.connected-standard-french.r1",
          "fr.b2.connected-standard-french.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b2.connected-standard-french.practice-2",
        index: 2,
        requirementIds: ["fr.b2.connected-standard-french.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.b2.connected-standard-french.practice-3",
        index: 3,
        requirementIds: [
          "fr.b2.connected-standard-french.r1",
          "fr.b2.connected-standard-french.r2",
          "fr.b2.connected-standard-french.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.c1.shape-a-nuanced-position",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 5,
    levelLabel: "Advanced 1",
    cefr: "C1",
    title: "Shape a nuanced position",
    outcome: "Assert, limit, concede, and revise a claim.",
    familyId: null,
    requirements: [
      {
        id: "fr.c1.shape-a-nuanced-position.r1",
        outcome: "Stance, hedging, mood, concession, rhetorical sequencing",
        focus: ["Stance, hedging, mood, concession, rhetorical sequencing"],
        acceptableEvidence:
          "The learner understands or produces stance, hedging, mood, concession, rhetorical sequencing in a new, meaningful example.",
      },
      {
        id: "fr.c1.shape-a-nuanced-position.r2",
        outcome:
          "Use the chapter language to assert, limit, concede, and revise a claim.",
        focus: [
          "Use the chapter language to assert, limit, concede, and revise a claim.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to assert, limit, concede, and revise a claim. in a new, meaningful example.",
      },
      {
        id: "fr.c1.shape-a-nuanced-position.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Inflated dissertation language."],
    practices: [
      {
        id: "fr.c1.shape-a-nuanced-position.practice-1",
        index: 1,
        requirementIds: ["fr.c1.shape-a-nuanced-position.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c1.shape-a-nuanced-position.practice-2",
        index: 2,
        requirementIds: ["fr.c1.shape-a-nuanced-position.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c1.shape-a-nuanced-position.practice-3",
        index: 3,
        requirementIds: ["fr.c1.shape-a-nuanced-position.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c1.shape-a-nuanced-position.practice-4",
        index: 4,
        requirementIds: [
          "fr.c1.shape-a-nuanced-position.r1",
          "fr.c1.shape-a-nuanced-position.r2",
          "fr.c1.shape-a-nuanced-position.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.c1.control-complex-time-and-viewpoint",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 5,
    levelLabel: "Advanced 1",
    cefr: "C1",
    title: "Control complex time and viewpoint",
    outcome: "Move cleanly among narration, report, and reflection.",
    familyId: null,
    requirements: [
      {
        id: "fr.c1.control-complex-time-and-viewpoint.r1",
        outcome:
          "Full contemporary tense system, anteriority, free indirect cues, historical present",
        focus: [
          "Full contemporary tense system, anteriority, free indirect cues, historical present",
        ],
        acceptableEvidence:
          "The learner understands or produces full contemporary tense system, anteriority, free indirect cues, historical present in a new, meaningful example.",
      },
      {
        id: "fr.c1.control-complex-time-and-viewpoint.r2",
        outcome:
          "Use the chapter language to move cleanly among narration, report, and reflection.",
        focus: [
          "Use the chapter language to move cleanly among narration, report, and reflection.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to move cleanly among narration, report, and reflection. in a new, meaningful example.",
      },
      {
        id: "fr.c1.control-complex-time-and-viewpoint.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Requiring literary tense production."],
    practices: [
      {
        id: "fr.c1.control-complex-time-and-viewpoint.practice-1",
        index: 1,
        requirementIds: ["fr.c1.control-complex-time-and-viewpoint.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c1.control-complex-time-and-viewpoint.practice-2",
        index: 2,
        requirementIds: ["fr.c1.control-complex-time-and-viewpoint.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c1.control-complex-time-and-viewpoint.practice-3",
        index: 3,
        requirementIds: ["fr.c1.control-complex-time-and-viewpoint.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c1.control-complex-time-and-viewpoint.practice-4",
        index: 4,
        requirementIds: [
          "fr.c1.control-complex-time-and-viewpoint.r1",
          "fr.c1.control-complex-time-and-viewpoint.r2",
          "fr.c1.control-complex-time-and-viewpoint.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.c1.use-mood-by-intended-meaning",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 5,
    levelLabel: "Advanced 1",
    cefr: "C1",
    title: "Use mood by intended meaning",
    outcome:
      "Choose indicative, subjunctive, infinitive, or conditional precisely.",
    familyId: null,
    requirements: [
      {
        id: "fr.c1.use-mood-by-intended-meaning.r1",
        outcome:
          "Assertion, evaluation, concession, relative clauses, distancing, tense matching",
        focus: [
          "Assertion, evaluation, concession, relative clauses, distancing, tense matching",
        ],
        acceptableEvidence:
          "The learner understands or produces assertion, evaluation, concession, relative clauses, distancing, tense matching in a new, meaningful example.",
      },
      {
        id: "fr.c1.use-mood-by-intended-meaning.r2",
        outcome:
          "Use the chapter language to choose indicative, subjunctive, infinitive, or conditional precisely.",
        focus: [
          "Use the chapter language to choose indicative, subjunctive, infinitive, or conditional precisely.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to choose indicative, subjunctive, infinitive, or conditional precisely. in a new, meaningful example.",
      },
      {
        id: "fr.c1.use-mood-by-intended-meaning.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Trigger-list teaching as the final model."],
    practices: [
      {
        id: "fr.c1.use-mood-by-intended-meaning.practice-1",
        index: 1,
        requirementIds: ["fr.c1.use-mood-by-intended-meaning.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c1.use-mood-by-intended-meaning.practice-2",
        index: 2,
        requirementIds: ["fr.c1.use-mood-by-intended-meaning.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c1.use-mood-by-intended-meaning.practice-3",
        index: 3,
        requirementIds: ["fr.c1.use-mood-by-intended-meaning.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c1.use-mood-by-intended-meaning.practice-4",
        index: 4,
        requirementIds: [
          "fr.c1.use-mood-by-intended-meaning.r1",
          "fr.c1.use-mood-by-intended-meaning.r2",
          "fr.c1.use-mood-by-intended-meaning.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.c1.compress-and-unpack-ideas",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 5,
    levelLabel: "Advanced 1",
    cefr: "C1",
    title: "Compress and unpack ideas",
    outcome: "Reformulate dense content for a different listener.",
    familyId: null,
    requirements: [
      {
        id: "fr.c1.compress-and-unpack-ideas.r1",
        outcome:
          "Nominalization, subordination, apposition, paraphrase, explicit reference",
        focus: [
          "Nominalization, subordination, apposition, paraphrase, explicit reference",
        ],
        acceptableEvidence:
          "The learner understands or produces nominalization, subordination, apposition, paraphrase, explicit reference in a new, meaningful example.",
      },
      {
        id: "fr.c1.compress-and-unpack-ideas.r2",
        outcome:
          "Use the chapter language to reformulate dense content for a different listener.",
        focus: [
          "Use the chapter language to reformulate dense content for a different listener.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to reformulate dense content for a different listener. in a new, meaningful example.",
      },
      {
        id: "fr.c1.compress-and-unpack-ideas.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Noun-heavy administrative French as ideal speech."],
    practices: [
      {
        id: "fr.c1.compress-and-unpack-ideas.practice-1",
        index: 1,
        requirementIds: [
          "fr.c1.compress-and-unpack-ideas.r1",
          "fr.c1.compress-and-unpack-ideas.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c1.compress-and-unpack-ideas.practice-2",
        index: 2,
        requirementIds: ["fr.c1.compress-and-unpack-ideas.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c1.compress-and-unpack-ideas.practice-3",
        index: 3,
        requirementIds: [
          "fr.c1.compress-and-unpack-ideas.r1",
          "fr.c1.compress-and-unpack-ideas.r2",
          "fr.c1.compress-and-unpack-ideas.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.c1.control-conversational-emphasis",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 5,
    levelLabel: "Advanced 1",
    cefr: "C1",
    title: "Control conversational emphasis",
    outcome: "Manage topic, focus, ellipsis, and turns naturally.",
    familyId: null,
    requirements: [
      {
        id: "fr.c1.control-conversational-emphasis.r1",
        outcome:
          "Dislocation, clefts, tonic pronouns, discourse markers, prosody, repair",
        focus: [
          "Dislocation, clefts, tonic pronouns, discourse markers, prosody, repair",
        ],
        acceptableEvidence:
          "The learner understands or produces dislocation, clefts, tonic pronouns, discourse markers, prosody, repair in a new, meaningful example.",
      },
      {
        id: "fr.c1.control-conversational-emphasis.r2",
        outcome:
          "Use the chapter language to manage topic, focus, ellipsis, and turns naturally.",
        focus: [
          "Use the chapter language to manage topic, focus, ellipsis, and turns naturally.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to manage topic, focus, ellipsis, and turns naturally. in a new, meaningful example.",
      },
      {
        id: "fr.c1.control-conversational-emphasis.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Filling speech with habitual markers."],
    practices: [
      {
        id: "fr.c1.control-conversational-emphasis.practice-1",
        index: 1,
        requirementIds: ["fr.c1.control-conversational-emphasis.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c1.control-conversational-emphasis.practice-2",
        index: 2,
        requirementIds: ["fr.c1.control-conversational-emphasis.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c1.control-conversational-emphasis.practice-3",
        index: 3,
        requirementIds: ["fr.c1.control-conversational-emphasis.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c1.control-conversational-emphasis.practice-4",
        index: 4,
        requirementIds: [
          "fr.c1.control-conversational-emphasis.r1",
          "fr.c1.control-conversational-emphasis.r2",
          "fr.c1.control-conversational-emphasis.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.c1.navigate-professional-register",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 5,
    levelLabel: "Advanced 1",
    cefr: "C1",
    title: "Navigate professional register",
    outcome: "Make proposals, disagree, and set boundaries tactfully.",
    familyId: null,
    requirements: [
      {
        id: "fr.c1.navigate-professional-register.r1",
        outcome:
          "Modal and conditional softening, address, institutional collocations, email/speech distinctions",
        focus: [
          "Modal and conditional softening, address, institutional collocations, email/speech distinctions",
        ],
        acceptableEvidence:
          "The learner understands or produces modal and conditional softening, address, institutional collocations, email/speech distinctions in a new, meaningful example.",
      },
      {
        id: "fr.c1.navigate-professional-register.r2",
        outcome:
          "Use the chapter language to make proposals, disagree, and set boundaries tactfully.",
        focus: [
          "Use the chapter language to make proposals, disagree, and set boundaries tactfully.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to make proposals, disagree, and set boundaries tactfully. in a new, meaningful example.",
      },
      {
        id: "fr.c1.navigate-professional-register.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Archaic formal formulas."],
    practices: [
      {
        id: "fr.c1.navigate-professional-register.practice-1",
        index: 1,
        requirementIds: [
          "fr.c1.navigate-professional-register.r1",
          "fr.c1.navigate-professional-register.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c1.navigate-professional-register.practice-2",
        index: 2,
        requirementIds: ["fr.c1.navigate-professional-register.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c1.navigate-professional-register.practice-3",
        index: 3,
        requirementIds: [
          "fr.c1.navigate-professional-register.r1",
          "fr.c1.navigate-professional-register.r2",
          "fr.c1.navigate-professional-register.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.c1.interpret-cultural-and-implied-meaning",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 5,
    levelLabel: "Advanced 1",
    cefr: "C1",
    title: "Interpret cultural and implied meaning",
    outcome:
      "Follow humor, allusion, euphemism, understatement, and indirectness.",
    familyId: null,
    requirements: [
      {
        id: "fr.c1.interpret-cultural-and-implied-meaning.r1",
        outcome: "Pragmatic inference, connotation, prosody, fixed phrasing",
        focus: ["Pragmatic inference, connotation, prosody, fixed phrasing"],
        acceptableEvidence:
          "The learner understands or produces pragmatic inference, connotation, prosody, fixed phrasing in a new, meaningful example.",
      },
      {
        id: "fr.c1.interpret-cultural-and-implied-meaning.r2",
        outcome:
          "Use the chapter language to follow humor, allusion, euphemism, understatement, and indirectness.",
        focus: [
          "Use the chapter language to follow humor, allusion, euphemism, understatement, and indirectness.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to follow humor, allusion, euphemism, understatement, and indirectness. in a new, meaningful example.",
      },
      {
        id: "fr.c1.interpret-cultural-and-implied-meaning.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Treating one francophone culture as universal."],
    practices: [
      {
        id: "fr.c1.interpret-cultural-and-implied-meaning.practice-1",
        index: 1,
        requirementIds: ["fr.c1.interpret-cultural-and-implied-meaning.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c1.interpret-cultural-and-implied-meaning.practice-2",
        index: 2,
        requirementIds: ["fr.c1.interpret-cultural-and-implied-meaning.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c1.interpret-cultural-and-implied-meaning.practice-3",
        index: 3,
        requirementIds: ["fr.c1.interpret-cultural-and-implied-meaning.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c1.interpret-cultural-and-implied-meaning.practice-4",
        index: 4,
        requirementIds: [
          "fr.c1.interpret-cultural-and-implied-meaning.r1",
          "fr.c1.interpret-cultural-and-implied-meaning.r2",
          "fr.c1.interpret-cultural-and-implied-meaning.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.c1.build-collocational-precision",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 5,
    levelLabel: "Advanced 1",
    cefr: "C1",
    title: "Build collocational precision",
    outcome: "Select words and prepositions that naturally fit together.",
    familyId: null,
    requirements: [
      {
        id: "fr.c1.build-collocational-precision.r1",
        outcome:
          "Collocations, verb complements, derivation, false friends, connotation",
        focus: [
          "Collocations, verb complements, derivation, false friends, connotation",
        ],
        acceptableEvidence:
          "The learner understands or produces collocations, verb complements, derivation, false friends, connotation in a new, meaningful example.",
      },
      {
        id: "fr.c1.build-collocational-precision.r2",
        outcome:
          "Use the chapter language to select words and prepositions that naturally fit together.",
        focus: [
          "Use the chapter language to select words and prepositions that naturally fit together.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to select words and prepositions that naturally fit together. in a new, meaningful example.",
      },
      {
        id: "fr.c1.build-collocational-precision.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Collecting rare synonyms."],
    practices: [
      {
        id: "fr.c1.build-collocational-precision.practice-1",
        index: 1,
        requirementIds: ["fr.c1.build-collocational-precision.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c1.build-collocational-precision.practice-2",
        index: 2,
        requirementIds: ["fr.c1.build-collocational-precision.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c1.build-collocational-precision.practice-3",
        index: 3,
        requirementIds: ["fr.c1.build-collocational-precision.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c1.build-collocational-precision.practice-4",
        index: 4,
        requirementIds: [
          "fr.c1.build-collocational-precision.r1",
          "fr.c1.build-collocational-precision.r2",
          "fr.c1.build-collocational-precision.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.c1.read-literary-forms-when-relevant",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 5,
    levelLabel: "Advanced 1",
    cefr: "C1",
    title: "Read literary forms when relevant",
    outcome: "Understand forms common in narrative and formal texts.",
    familyId: null,
    requirements: [
      {
        id: "fr.c1.read-literary-forms-when-relevant.r1",
        outcome:
          "passé simple, literary tense relationships, inversion, marked syntax mainly receptively",
        focus: [
          "passé simple, literary tense relationships, inversion, marked syntax mainly receptively",
        ],
        acceptableEvidence:
          "The learner understands or produces passé simple, literary tense relationships, inversion, marked syntax mainly receptively in a new, meaningful example.",
      },
      {
        id: "fr.c1.read-literary-forms-when-relevant.r2",
        outcome:
          "Use the chapter language to understand forms common in narrative and formal texts.",
        focus: [
          "Use the chapter language to understand forms common in narrative and formal texts.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to understand forms common in narrative and formal texts. in a new, meaningful example.",
      },
      {
        id: "fr.c1.read-literary-forms-when-relevant.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Productive mastery unless tied to learner goals."],
    practices: [
      {
        id: "fr.c1.read-literary-forms-when-relevant.practice-1",
        index: 1,
        requirementIds: [
          "fr.c1.read-literary-forms-when-relevant.r1",
          "fr.c1.read-literary-forms-when-relevant.r2",
          "fr.c1.read-literary-forms-when-relevant.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c1.read-literary-forms-when-relevant.practice-2",
        index: 2,
        requirementIds: [
          "fr.c1.read-literary-forms-when-relevant.r1",
          "fr.c1.read-literary-forms-when-relevant.r2",
          "fr.c1.read-literary-forms-when-relevant.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.c1.precision-in-standard-writing",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 5,
    levelLabel: "Advanced 1",
    cefr: "C1",
    title: "Precision in standard writing",
    outcome: "Repair the mistakes that obscure meaning in careful French.",
    familyId: null,
    requirements: [
      {
        id: "fr.c1.precision-in-standard-writing.r1",
        outcome:
          "Agreement, homophones, accents, punctuation, and concise sentence repair",
        focus: [
          "Agreement, homophones, accents, punctuation, and concise sentence repair",
        ],
        acceptableEvidence:
          "The learner understands or produces agreement, homophones, accents, punctuation, and concise sentence repair in a new, meaningful example.",
      },
      {
        id: "fr.c1.precision-in-standard-writing.r2",
        outcome:
          "Use the chapter language to repair the mistakes that obscure meaning in careful French.",
        focus: [
          "Use the chapter language to repair the mistakes that obscure meaning in careful French.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to repair the mistakes that obscure meaning in careful french. in a new, meaningful example.",
      },
      {
        id: "fr.c1.precision-in-standard-writing.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Rare editorial exceptions."],
    practices: [
      {
        id: "fr.c1.precision-in-standard-writing.practice-1",
        index: 1,
        requirementIds: [
          "fr.c1.precision-in-standard-writing.r1",
          "fr.c1.precision-in-standard-writing.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c1.precision-in-standard-writing.practice-2",
        index: 2,
        requirementIds: ["fr.c1.precision-in-standard-writing.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c1.precision-in-standard-writing.practice-3",
        index: 3,
        requirementIds: [
          "fr.c1.precision-in-standard-writing.r1",
          "fr.c1.precision-in-standard-writing.r2",
          "fr.c1.precision-in-standard-writing.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.c2.speak-with-exact-social-intent",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 6,
    levelLabel: "Advanced 2",
    cefr: "C2",
    title: "Speak with exact social intent",
    outcome:
      "Make tact, intimacy, distance, irony, and firmness land as intended.",
    familyId: null,
    requirements: [
      {
        id: "fr.c2.speak-with-exact-social-intent.r1",
        outcome:
          "Prosody, address, indirectness, particles, lexical register, understatement",
        focus: [
          "Prosody, address, indirectness, particles, lexical register, understatement",
        ],
        acceptableEvidence:
          "The learner understands or produces prosody, address, indirectness, particles, lexical register, understatement in a new, meaningful example.",
      },
      {
        id: "fr.c2.speak-with-exact-social-intent.r2",
        outcome:
          "Use the chapter language to make tact, intimacy, distance, irony, and firmness land as intended.",
        focus: [
          "Use the chapter language to make tact, intimacy, distance, irony, and firmness land as intended.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to make tact, intimacy, distance, irony, and firmness land as intended. in a new, meaningful example.",
      },
      {
        id: "fr.c2.speak-with-exact-social-intent.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Imitating one elite register."],
    practices: [
      {
        id: "fr.c2.speak-with-exact-social-intent.practice-1",
        index: 1,
        requirementIds: ["fr.c2.speak-with-exact-social-intent.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c2.speak-with-exact-social-intent.practice-2",
        index: 2,
        requirementIds: ["fr.c2.speak-with-exact-social-intent.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c2.speak-with-exact-social-intent.practice-3",
        index: 3,
        requirementIds: ["fr.c2.speak-with-exact-social-intent.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c2.speak-with-exact-social-intent.practice-4",
        index: 4,
        requirementIds: [
          "fr.c2.speak-with-exact-social-intent.r1",
          "fr.c2.speak-with-exact-social-intent.r2",
          "fr.c2.speak-with-exact-social-intent.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.c2.reframe-instantly",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 6,
    levelLabel: "Advanced 2",
    cefr: "C2",
    title: "Reframe instantly",
    outcome: "Restate an idea for different ages and expertise.",
    familyId: null,
    requirements: [
      {
        id: "fr.c2.reframe-instantly.r1",
        outcome:
          "Recasting, definition, examples, metaphor, compression and expansion",
        focus: [
          "Recasting, definition, examples, metaphor, compression and expansion",
        ],
        acceptableEvidence:
          "The learner understands or produces recasting, definition, examples, metaphor, compression and expansion in a new, meaningful example.",
      },
      {
        id: "fr.c2.reframe-instantly.r2",
        outcome:
          "Use the chapter language to restate an idea for different ages and expertise.",
        focus: [
          "Use the chapter language to restate an idea for different ages and expertise.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to restate an idea for different ages and expertise. in a new, meaningful example.",
      },
      {
        id: "fr.c2.reframe-instantly.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Showing range for itself."],
    practices: [
      {
        id: "fr.c2.reframe-instantly.practice-1",
        index: 1,
        requirementIds: ["fr.c2.reframe-instantly.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c2.reframe-instantly.practice-2",
        index: 2,
        requirementIds: ["fr.c2.reframe-instantly.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c2.reframe-instantly.practice-3",
        index: 3,
        requirementIds: ["fr.c2.reframe-instantly.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c2.reframe-instantly.practice-4",
        index: 4,
        requirementIds: [
          "fr.c2.reframe-instantly.r1",
          "fr.c2.reframe-instantly.r2",
          "fr.c2.reframe-instantly.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.c2.sustain-complex-argument",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 6,
    levelLabel: "Advanced 2",
    cefr: "C2",
    title: "Sustain complex argument",
    outcome: "Develop and revise a position under live pressure.",
    familyId: null,
    requirements: [
      {
        id: "fr.c2.sustain-complex-argument.r1",
        outcome:
          "Cohesion, counterargument, source stance, interruption, synthesis",
        focus: [
          "Cohesion, counterargument, source stance, interruption, synthesis",
        ],
        acceptableEvidence:
          "The learner understands or produces cohesion, counterargument, source stance, interruption, synthesis in a new, meaningful example.",
      },
      {
        id: "fr.c2.sustain-complex-argument.r2",
        outcome:
          "Use the chapter language to develop and revise a position under live pressure.",
        focus: [
          "Use the chapter language to develop and revise a position under live pressure.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to develop and revise a position under live pressure. in a new, meaningful example.",
      },
      {
        id: "fr.c2.sustain-complex-argument.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Memorized debate templates."],
    practices: [
      {
        id: "fr.c2.sustain-complex-argument.practice-1",
        index: 1,
        requirementIds: ["fr.c2.sustain-complex-argument.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c2.sustain-complex-argument.practice-2",
        index: 2,
        requirementIds: ["fr.c2.sustain-complex-argument.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c2.sustain-complex-argument.practice-3",
        index: 3,
        requirementIds: ["fr.c2.sustain-complex-argument.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c2.sustain-complex-argument.practice-4",
        index: 4,
        requirementIds: [
          "fr.c2.sustain-complex-argument.r1",
          "fr.c2.sustain-complex-argument.r2",
          "fr.c2.sustain-complex-argument.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.c2.control-ambiguity-and-implication",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 6,
    levelLabel: "Advanced 2",
    cefr: "C2",
    title: "Control ambiguity and implication",
    outcome: "Use or remove ambiguity deliberately.",
    familyId: null,
    requirements: [
      {
        id: "fr.c2.control-ambiguity-and-implication.r1",
        outcome:
          "Pronoun reference, scope, ellipsis, polysemy, word order, implicature",
        focus: [
          "Pronoun reference, scope, ellipsis, polysemy, word order, implicature",
        ],
        acceptableEvidence:
          "The learner understands or produces pronoun reference, scope, ellipsis, polysemy, word order, implicature in a new, meaningful example.",
      },
      {
        id: "fr.c2.control-ambiguity-and-implication.r2",
        outcome:
          "Use the chapter language to use or remove ambiguity deliberately.",
        focus: [
          "Use the chapter language to use or remove ambiguity deliberately.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to use or remove ambiguity deliberately. in a new, meaningful example.",
      },
      {
        id: "fr.c2.control-ambiguity-and-implication.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Formal semantic analysis without use."],
    practices: [
      {
        id: "fr.c2.control-ambiguity-and-implication.practice-1",
        index: 1,
        requirementIds: [
          "fr.c2.control-ambiguity-and-implication.r1",
          "fr.c2.control-ambiguity-and-implication.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c2.control-ambiguity-and-implication.practice-2",
        index: 2,
        requirementIds: ["fr.c2.control-ambiguity-and-implication.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c2.control-ambiguity-and-implication.practice-3",
        index: 3,
        requirementIds: [
          "fr.c2.control-ambiguity-and-implication.r1",
          "fr.c2.control-ambiguity-and-implication.r2",
          "fr.c2.control-ambiguity-and-implication.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.c2.mediate-difficult-exchanges",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 6,
    levelLabel: "Advanced 2",
    cefr: "C2",
    title: "Mediate difficult exchanges",
    outcome: "Preserve meaning and relationships across registers.",
    familyId: null,
    requirements: [
      {
        id: "fr.c2.mediate-difficult-exchanges.r1",
        outcome:
          "Neutral paraphrase, tactful repair, stance preservation, summary",
        focus: [
          "Neutral paraphrase, tactful repair, stance preservation, summary",
        ],
        acceptableEvidence:
          "The learner understands or produces neutral paraphrase, tactful repair, stance preservation, summary in a new, meaningful example.",
      },
      {
        id: "fr.c2.mediate-difficult-exchanges.r2",
        outcome:
          "Use the chapter language to preserve meaning and relationships across registers.",
        focus: [
          "Use the chapter language to preserve meaning and relationships across registers.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to preserve meaning and relationships across registers. in a new, meaningful example.",
      },
      {
        id: "fr.c2.mediate-difficult-exchanges.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Literal translation as mediation."],
    practices: [
      {
        id: "fr.c2.mediate-difficult-exchanges.practice-1",
        index: 1,
        requirementIds: ["fr.c2.mediate-difficult-exchanges.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c2.mediate-difficult-exchanges.practice-2",
        index: 2,
        requirementIds: ["fr.c2.mediate-difficult-exchanges.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c2.mediate-difficult-exchanges.practice-3",
        index: 3,
        requirementIds: ["fr.c2.mediate-difficult-exchanges.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c2.mediate-difficult-exchanges.practice-4",
        index: 4,
        requirementIds: [
          "fr.c2.mediate-difficult-exchanges.r1",
          "fr.c2.mediate-difficult-exchanges.r2",
          "fr.c2.mediate-difficult-exchanges.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.c2.command-idiom-and-collocation",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 6,
    levelLabel: "Advanced 2",
    cefr: "C2",
    title: "Command idiom and collocation",
    outcome: "Use conventional phrasing with accurate social marking.",
    familyId: null,
    requirements: [
      {
        id: "fr.c2.command-idiom-and-collocation.r1",
        outcome:
          "Idioms, collocations, generational usage, allusion, connotation",
        focus: [
          "Idioms, collocations, generational usage, allusion, connotation",
        ],
        acceptableEvidence:
          "The learner understands or produces idioms, collocations, generational usage, allusion, connotation in a new, meaningful example.",
      },
      {
        id: "fr.c2.command-idiom-and-collocation.r2",
        outcome:
          "Use the chapter language to use conventional phrasing with accurate social marking.",
        focus: [
          "Use the chapter language to use conventional phrasing with accurate social marking.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to use conventional phrasing with accurate social marking. in a new, meaningful example.",
      },
      {
        id: "fr.c2.command-idiom-and-collocation.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Rare idiom quotas."],
    practices: [
      {
        id: "fr.c2.command-idiom-and-collocation.practice-1",
        index: 1,
        requirementIds: ["fr.c2.command-idiom-and-collocation.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c2.command-idiom-and-collocation.practice-2",
        index: 2,
        requirementIds: ["fr.c2.command-idiom-and-collocation.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c2.command-idiom-and-collocation.practice-3",
        index: 3,
        requirementIds: ["fr.c2.command-idiom-and-collocation.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c2.command-idiom-and-collocation.practice-4",
        index: 4,
        requirementIds: [
          "fr.c2.command-idiom-and-collocation.r1",
          "fr.c2.command-idiom-and-collocation.r2",
          "fr.c2.command-idiom-and-collocation.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.c2.follow-fast-layered-conversation",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 6,
    levelLabel: "Advanced 2",
    cefr: "C2",
    title: "Follow fast, layered conversation",
    outcome: "Track overlap, reductions, humor, and implicit reference.",
    familyId: null,
    requirements: [
      {
        id: "fr.c2.follow-fast-layered-conversation.r1",
        outcome:
          "Connected speech, liaison variation, turn cues, inference, repair",
        focus: [
          "Connected speech, liaison variation, turn cues, inference, repair",
        ],
        acceptableEvidence:
          "The learner understands or produces connected speech, liaison variation, turn cues, inference, repair in a new, meaningful example.",
      },
      {
        id: "fr.c2.follow-fast-layered-conversation.r2",
        outcome:
          "Use the chapter language to track overlap, reductions, humor, and implicit reference.",
        focus: [
          "Use the chapter language to track overlap, reductions, humor, and implicit reference.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to track overlap, reductions, humor, and implicit reference. in a new, meaningful example.",
      },
      {
        id: "fr.c2.follow-fast-layered-conversation.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Expecting every localism to become productive."],
    practices: [
      {
        id: "fr.c2.follow-fast-layered-conversation.practice-1",
        index: 1,
        requirementIds: ["fr.c2.follow-fast-layered-conversation.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c2.follow-fast-layered-conversation.practice-2",
        index: 2,
        requirementIds: ["fr.c2.follow-fast-layered-conversation.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c2.follow-fast-layered-conversation.practice-3",
        index: 3,
        requirementIds: ["fr.c2.follow-fast-layered-conversation.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c2.follow-fast-layered-conversation.practice-4",
        index: 4,
        requirementIds: [
          "fr.c2.follow-fast-layered-conversation.r1",
          "fr.c2.follow-fast-layered-conversation.r2",
          "fr.c2.follow-fast-layered-conversation.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.c2.edit-yourself-in-real-time",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 6,
    levelLabel: "Advanced 2",
    cefr: "C2",
    title: "Edit yourself in real time",
    outcome:
      "Repair subtle agreement, reference, register, and collocation mismatches smoothly.",
    familyId: null,
    requirements: [
      {
        id: "fr.c2.edit-yourself-in-real-time.r1",
        outcome: "Self-monitoring and unobtrusive reformulation",
        focus: ["Self-monitoring and unobtrusive reformulation"],
        acceptableEvidence:
          "The learner understands or produces self-monitoring and unobtrusive reformulation in a new, meaningful example.",
      },
      {
        id: "fr.c2.edit-yourself-in-real-time.r2",
        outcome:
          "Use the chapter language to repair subtle agreement, reference, register, and collocation mismatches smoothly.",
        focus: [
          "Use the chapter language to repair subtle agreement, reference, register, and collocation mismatches smoothly.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to repair subtle agreement, reference, register, and collocation mismatches smoothly. in a new, meaningful example.",
      },
      {
        id: "fr.c2.edit-yourself-in-real-time.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Interrupting harmless variation."],
    practices: [
      {
        id: "fr.c2.edit-yourself-in-real-time.practice-1",
        index: 1,
        requirementIds: [
          "fr.c2.edit-yourself-in-real-time.r1",
          "fr.c2.edit-yourself-in-real-time.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c2.edit-yourself-in-real-time.practice-2",
        index: 2,
        requirementIds: ["fr.c2.edit-yourself-in-real-time.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c2.edit-yourself-in-real-time.practice-3",
        index: 3,
        requirementIds: [
          "fr.c2.edit-yourself-in-real-time.r1",
          "fr.c2.edit-yourself-in-real-time.r2",
          "fr.c2.edit-yourself-in-real-time.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.c2.enter-specialist-domains",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 6,
    levelLabel: "Advanced 2",
    cefr: "C2",
    title: "Enter specialist domains",
    outcome: "Use and explain field language without sacrificing clarity.",
    familyId: null,
    requirements: [
      {
        id: "fr.c2.enter-specialist-domains.r1",
        outcome:
          "Terminology, definition, qualification, genre and community conventions",
        focus: [
          "Terminology, definition, qualification, genre and community conventions",
        ],
        acceptableEvidence:
          "The learner understands or produces terminology, definition, qualification, genre and community conventions in a new, meaningful example.",
      },
      {
        id: "fr.c2.enter-specialist-domains.r2",
        outcome:
          "Use the chapter language to use and explain field language without sacrificing clarity.",
        focus: [
          "Use the chapter language to use and explain field language without sacrificing clarity.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to use and explain field language without sacrificing clarity. in a new, meaningful example.",
      },
      {
        id: "fr.c2.enter-specialist-domains.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Universal specialist vocabulary."],
    practices: [
      {
        id: "fr.c2.enter-specialist-domains.practice-1",
        index: 1,
        requirementIds: [
          "fr.c2.enter-specialist-domains.r1",
          "fr.c2.enter-specialist-domains.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c2.enter-specialist-domains.practice-2",
        index: 2,
        requirementIds: ["fr.c2.enter-specialist-domains.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c2.enter-specialist-domains.practice-3",
        index: 3,
        requirementIds: [
          "fr.c2.enter-specialist-domains.r1",
          "fr.c2.enter-specialist-domains.r2",
          "fr.c2.enter-specialist-domains.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "fr.c2.develop-a-personal-french-voice",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "fr",
    languageName: "French",
    levelId: 6,
    levelLabel: "Advanced 2",
    cefr: "C2",
    title: "Develop a personal French voice",
    outcome: "Make context-aware choices that remain recognizably one's own.",
    familyId: null,
    requirements: [
      {
        id: "fr.c2.develop-a-personal-french-voice.r1",
        outcome:
          "Stable register range, rhythm, humor, rhetorical preference, standard-language register control",
        focus: [
          "Stable register range, rhythm, humor, rhetorical preference, standard-language register control",
        ],
        acceptableEvidence:
          "The learner understands or produces stable register range, rhythm, humor, rhetorical preference, standard-language register control in a new, meaningful example.",
      },
      {
        id: "fr.c2.develop-a-personal-french-voice.r2",
        outcome:
          "Use the chapter language to make context-aware choices that remain recognizably one's own.",
        focus: [
          "Use the chapter language to make context-aware choices that remain recognizably one's own.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to make context-aware choices that remain recognizably one's own. in a new, meaningful example.",
      },
      {
        id: "fr.c2.develop-a-personal-french-voice.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Passing as native as mastery."],
    practices: [
      {
        id: "fr.c2.develop-a-personal-french-voice.practice-1",
        index: 1,
        requirementIds: ["fr.c2.develop-a-personal-french-voice.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c2.develop-a-personal-french-voice.practice-2",
        index: 2,
        requirementIds: ["fr.c2.develop-a-personal-french-voice.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c2.develop-a-personal-french-voice.practice-3",
        index: 3,
        requirementIds: ["fr.c2.develop-a-personal-french-voice.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "fr.c2.develop-a-personal-french-voice.practice-4",
        index: 4,
        requirementIds: [
          "fr.c2.develop-a-personal-french-voice.r1",
          "fr.c2.develop-a-personal-french-voice.r2",
          "fr.c2.develop-a-personal-french-voice.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.a1.sounds-spelling-and-noun-capitals",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 1,
    levelLabel: "Beginner 1",
    cefr: "A1",
    title: "Sounds, spelling, and noun capitals",
    outcome: "Read familiar German and make key contrasts audible.",
    familyId: null,
    requirements: [
      {
        id: "de.a1.sounds-spelling-and-noun-capitals.r1",
        outcome: "Long/short vowels, umlauts, ch, r, final devoicing",
        focus: ["Long/short vowels, umlauts, ch, r, final devoicing"],
        acceptableEvidence:
          "The learner understands or produces long/short vowels, umlauts, ch, r, final devoicing in a new, meaningful example.",
      },
      {
        id: "de.a1.sounds-spelling-and-noun-capitals.r2",
        outcome: "all nouns capitalized",
        focus: ["all nouns capitalized"],
        acceptableEvidence:
          "The learner understands or produces all nouns capitalized in a new, meaningful example.",
      },
      {
        id: "de.a1.sounds-spelling-and-noun-capitals.r3",
        outcome:
          "Use the chapter language to read familiar German and make key contrasts audible.",
        focus: [
          "Use the chapter language to read familiar German and make key contrasts audible.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to read familiar german and make key contrasts audible. in a new, meaningful example.",
      },
      {
        id: "de.a1.sounds-spelling-and-noun-capitals.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Enforcing one regional r."],
    practices: [
      {
        id: "de.a1.sounds-spelling-and-noun-capitals.practice-1",
        index: 1,
        requirementIds: [
          "de.a1.sounds-spelling-and-noun-capitals.r1",
          "de.a1.sounds-spelling-and-noun-capitals.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a1.sounds-spelling-and-noun-capitals.practice-2",
        index: 2,
        requirementIds: [
          "de.a1.sounds-spelling-and-noun-capitals.r2",
          "de.a1.sounds-spelling-and-noun-capitals.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a1.sounds-spelling-and-noun-capitals.practice-3",
        index: 3,
        requirementIds: [
          "de.a1.sounds-spelling-and-noun-capitals.r1",
          "de.a1.sounds-spelling-and-noun-capitals.r2",
          "de.a1.sounds-spelling-and-noun-capitals.r3",
          "de.a1.sounds-spelling-and-noun-capitals.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.a1.nouns-gender-and-plurals",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 1,
    levelLabel: "Beginner 1",
    cefr: "A1",
    title: "Nouns, gender, and plurals",
    outcome: "Learn common nouns in usable chunks.",
    familyId: null,
    requirements: [
      {
        id: "de.a1.nouns-gender-and-plurals.r1",
        outcome: "Noun with article and plural",
        focus: ["Noun with article and plural"],
        acceptableEvidence:
          "The learner understands or produces noun with article and plural in a new, meaningful example.",
      },
      {
        id: "de.a1.nouns-gender-and-plurals.r2",
        outcome: "der/die/das",
        focus: ["der/die/das"],
        acceptableEvidence:
          "The learner understands or produces der/die/das in a new, meaningful example.",
      },
      {
        id: "de.a1.nouns-gender-and-plurals.r3",
        outcome: "plural patterns as memory aids, not rules",
        focus: ["plural patterns as memory aids, not rules"],
        acceptableEvidence:
          "The learner understands or produces plural patterns as memory aids, not rules in a new, meaningful example.",
      },
    ],
    exclude: ["Predicting gender from unreliable shortcuts."],
    practices: [
      {
        id: "de.a1.nouns-gender-and-plurals.practice-1",
        index: 1,
        requirementIds: ["de.a1.nouns-gender-and-plurals.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a1.nouns-gender-and-plurals.practice-2",
        index: 2,
        requirementIds: ["de.a1.nouns-gender-and-plurals.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a1.nouns-gender-and-plurals.practice-3",
        index: 3,
        requirementIds: ["de.a1.nouns-gender-and-plurals.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a1.nouns-gender-and-plurals.practice-4",
        index: 4,
        requirementIds: [
          "de.a1.nouns-gender-and-plurals.r1",
          "de.a1.nouns-gender-and-plurals.r2",
          "de.a1.nouns-gender-and-plurals.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.a1.be-have-and-there-is",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 1,
    levelLabel: "Beginner 1",
    cefr: "A1",
    title: "Be, have, and there is",
    outcome: "Identify, describe, possess, and say what exists.",
    familyId: null,
    requirements: [
      {
        id: "de.a1.be-have-and-there-is.r1",
        outcome: "sein, haben, es gibt",
        focus: ["sein, haben, es gibt"],
        acceptableEvidence:
          "The learner understands or produces sein, haben, es gibt in a new, meaningful example.",
      },
      {
        id: "de.a1.be-have-and-there-is.r2",
        outcome: "nominative subject",
        focus: ["nominative subject"],
        acceptableEvidence:
          "The learner understands or produces nominative subject in a new, meaningful example.",
      },
      {
        id: "de.a1.be-have-and-there-is.r3",
        outcome: "pronouns",
        focus: ["pronouns"],
        acceptableEvidence:
          "The learner understands or produces pronouns in a new, meaningful example.",
      },
    ],
    exclude: ["Full case explanation first."],
    practices: [
      {
        id: "de.a1.be-have-and-there-is.practice-1",
        index: 1,
        requirementIds: [
          "de.a1.be-have-and-there-is.r1",
          "de.a1.be-have-and-there-is.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a1.be-have-and-there-is.practice-2",
        index: 2,
        requirementIds: ["de.a1.be-have-and-there-is.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a1.be-have-and-there-is.practice-3",
        index: 3,
        requirementIds: [
          "de.a1.be-have-and-there-is.r1",
          "de.a1.be-have-and-there-is.r2",
          "de.a1.be-have-and-there-is.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.a1.the-verb-in-the-main-clause",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 1,
    levelLabel: "Beginner 1",
    cefr: "A1",
    title: "The verb in the main clause",
    outcome: "Make statements with the verb in the right place.",
    familyId: null,
    requirements: [
      {
        id: "de.a1.the-verb-in-the-main-clause.r1",
        outcome: "Finite verb in position two",
        focus: ["Finite verb in position two"],
        acceptableEvidence:
          "The learner understands or produces finite verb in position two in a new, meaningful example.",
      },
      {
        id: "de.a1.the-verb-in-the-main-clause.r2",
        outcome: "one constituent before it",
        focus: ["one constituent before it"],
        acceptableEvidence:
          "The learner understands or produces one constituent before it in a new, meaningful example.",
      },
      {
        id: "de.a1.the-verb-in-the-main-clause.r3",
        outcome: "inversion after time/place",
        focus: ["inversion after time/place"],
        acceptableEvidence:
          "The learner understands or produces inversion after time/place in a new, meaningful example.",
      },
    ],
    exclude: ["Treating “subject-verb-object” as the German rule."],
    practices: [
      {
        id: "de.a1.the-verb-in-the-main-clause.practice-1",
        index: 1,
        requirementIds: ["de.a1.the-verb-in-the-main-clause.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a1.the-verb-in-the-main-clause.practice-2",
        index: 2,
        requirementIds: ["de.a1.the-verb-in-the-main-clause.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a1.the-verb-in-the-main-clause.practice-3",
        index: 3,
        requirementIds: ["de.a1.the-verb-in-the-main-clause.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a1.the-verb-in-the-main-clause.practice-4",
        index: 4,
        requirementIds: [
          "de.a1.the-verb-in-the-main-clause.r1",
          "de.a1.the-verb-in-the-main-clause.r2",
          "de.a1.the-verb-in-the-main-clause.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.a1.ask-a-question",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 1,
    levelLabel: "Beginner 1",
    cefr: "A1",
    title: "Ask a question",
    outcome: "Get basic information and confirm details.",
    familyId: null,
    requirements: [
      {
        id: "de.a1.ask-a-question.r1",
        outcome: "Verb-first yes/no questions",
        focus: ["Verb-first yes/no questions"],
        acceptableEvidence:
          "The learner understands or produces verb-first yes/no questions in a new, meaningful example.",
      },
      {
        id: "de.a1.ask-a-question.r2",
        outcome: "W- questions",
        focus: ["W- questions"],
        acceptableEvidence:
          "The learner understands or produces w- questions in a new, meaningful example.",
      },
      {
        id: "de.a1.ask-a-question.r3",
        outcome: "question words and intonation",
        focus: ["question words and intonation"],
        acceptableEvidence:
          "The learner understands or produces question words and intonation in a new, meaningful example.",
      },
    ],
    exclude: ["Complex question embedding."],
    practices: [
      {
        id: "de.a1.ask-a-question.practice-1",
        index: 1,
        requirementIds: [
          "de.a1.ask-a-question.r1",
          "de.a1.ask-a-question.r2",
          "de.a1.ask-a-question.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a1.ask-a-question.practice-2",
        index: 2,
        requirementIds: [
          "de.a1.ask-a-question.r1",
          "de.a1.ask-a-question.r2",
          "de.a1.ask-a-question.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.a1.everyday-actions-and-split-verbs",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 1,
    levelLabel: "Beginner 1",
    cefr: "A1",
    title: "Everyday actions and split verbs",
    outcome: "Talk about routines and common actions.",
    familyId: null,
    requirements: [
      {
        id: "de.a1.everyday-actions-and-split-verbs.r1",
        outcome: "Present tense",
        focus: ["Present tense"],
        acceptableEvidence:
          "The learner understands or produces present tense in a new, meaningful example.",
      },
      {
        id: "de.a1.everyday-actions-and-split-verbs.r2",
        outcome: "high-frequency irregulars",
        focus: ["high-frequency irregulars"],
        acceptableEvidence:
          "The learner understands or produces high-frequency irregulars in a new, meaningful example.",
      },
      {
        id: "de.a1.everyday-actions-and-split-verbs.r3",
        outcome: "separable prefixes and sentence brackets",
        focus: ["separable prefixes and sentence brackets"],
        acceptableEvidence:
          "The learner understands or produces separable prefixes and sentence brackets in a new, meaningful example.",
      },
    ],
    exclude: ["Full ablaut taxonomy."],
    practices: [
      {
        id: "de.a1.everyday-actions-and-split-verbs.practice-1",
        index: 1,
        requirementIds: ["de.a1.everyday-actions-and-split-verbs.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a1.everyday-actions-and-split-verbs.practice-2",
        index: 2,
        requirementIds: ["de.a1.everyday-actions-and-split-verbs.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a1.everyday-actions-and-split-verbs.practice-3",
        index: 3,
        requirementIds: ["de.a1.everyday-actions-and-split-verbs.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a1.everyday-actions-and-split-verbs.practice-4",
        index: 4,
        requirementIds: [
          "de.a1.everyday-actions-and-split-verbs.r1",
          "de.a1.everyday-actions-and-split-verbs.r2",
          "de.a1.everyday-actions-and-split-verbs.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.a1.can-must-and-want",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 1,
    levelLabel: "Beginner 1",
    cefr: "A1",
    title: "Can, must, and want",
    outcome: "Say what is possible, necessary, or wanted.",
    familyId: null,
    requirements: [
      {
        id: "de.a1.can-must-and-want.r1",
        outcome: "Modal verbs",
        focus: ["Modal verbs"],
        acceptableEvidence:
          "The learner understands or produces modal verbs in a new, meaningful example.",
      },
      {
        id: "de.a1.can-must-and-want.r2",
        outcome: "infinitive at the end",
        focus: ["infinitive at the end"],
        acceptableEvidence:
          "The learner understands or produces infinitive at the end in a new, meaningful example.",
      },
      {
        id: "de.a1.can-must-and-want.r3",
        outcome: "möchten as a useful form",
        focus: ["möchten as a useful form"],
        acceptableEvidence:
          "The learner understands or produces möchten as a useful form in a new, meaningful example.",
      },
    ],
    exclude: ["Historical explanation of subjunctive forms."],
    practices: [
      {
        id: "de.a1.can-must-and-want.practice-1",
        index: 1,
        requirementIds: [
          "de.a1.can-must-and-want.r1",
          "de.a1.can-must-and-want.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a1.can-must-and-want.practice-2",
        index: 2,
        requirementIds: ["de.a1.can-must-and-want.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a1.can-must-and-want.practice-3",
        index: 3,
        requirementIds: [
          "de.a1.can-must-and-want.r1",
          "de.a1.can-must-and-want.r2",
          "de.a1.can-must-and-want.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.a1.people-and-things-as-objects",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 1,
    levelLabel: "Beginner 1",
    cefr: "A1",
    title: "People and things as objects",
    outcome: "Say what you see, need, buy, or have.",
    familyId: null,
    requirements: [
      {
        id: "de.a1.people-and-things-as-objects.r1",
        outcome: "Accusative articles/pronouns, especially masculine change",
        focus: ["Accusative articles/pronouns, especially masculine change"],
        acceptableEvidence:
          "The learner understands or produces accusative articles/pronouns, especially masculine change in a new, meaningful example.",
      },
      {
        id: "de.a1.people-and-things-as-objects.r2",
        outcome: "frequent accusative verbs",
        focus: ["frequent accusative verbs"],
        acceptableEvidence:
          "The learner understands or produces frequent accusative verbs in a new, meaningful example.",
      },
      {
        id: "de.a1.people-and-things-as-objects.r3",
        outcome:
          "Use the chapter language to say what you see, need, buy, or have.",
        focus: [
          "Use the chapter language to say what you see, need, buy, or have.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to say what you see, need, buy, or have. in a new, meaningful example.",
      },
      {
        id: "de.a1.people-and-things-as-objects.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["All four cases together."],
    practices: [
      {
        id: "de.a1.people-and-things-as-objects.practice-1",
        index: 1,
        requirementIds: [
          "de.a1.people-and-things-as-objects.r1",
          "de.a1.people-and-things-as-objects.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a1.people-and-things-as-objects.practice-2",
        index: 2,
        requirementIds: ["de.a1.people-and-things-as-objects.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a1.people-and-things-as-objects.practice-3",
        index: 3,
        requirementIds: ["de.a1.people-and-things-as-objects.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a1.people-and-things-as-objects.practice-4",
        index: 4,
        requirementIds: [
          "de.a1.people-and-things-as-objects.r1",
          "de.a1.people-and-things-as-objects.r2",
          "de.a1.people-and-things-as-objects.r3",
          "de.a1.people-and-things-as-objects.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.a1.numbers-prices-and-amounts",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 1,
    levelLabel: "Beginner 1",
    cefr: "A1",
    title: "Numbers, prices, and amounts",
    outcome: "Understand and say common prices and quantities.",
    familyId: null,
    requirements: [
      {
        id: "de.a1.numbers-prices-and-amounts.r1",
        outcome: "0-100, reversed tens, currency, measurements, compounds",
        focus: ["0-100, reversed tens, currency, measurements, compounds"],
        acceptableEvidence:
          "The learner understands or produces 0-100, reversed tens, currency, measurements, compounds in a new, meaningful example.",
      },
      {
        id: "de.a1.numbers-prices-and-amounts.r2",
        outcome:
          "Use the chapter language to understand and say common prices and quantities.",
        focus: [
          "Use the chapter language to understand and say common prices and quantities.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to understand and say common prices and quantities. in a new, meaningful example.",
      },
      {
        id: "de.a1.numbers-prices-and-amounts.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Very large number edge cases."],
    practices: [
      {
        id: "de.a1.numbers-prices-and-amounts.practice-1",
        index: 1,
        requirementIds: [
          "de.a1.numbers-prices-and-amounts.r1",
          "de.a1.numbers-prices-and-amounts.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a1.numbers-prices-and-amounts.practice-2",
        index: 2,
        requirementIds: ["de.a1.numbers-prices-and-amounts.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a1.numbers-prices-and-amounts.practice-3",
        index: 3,
        requirementIds: [
          "de.a1.numbers-prices-and-amounts.r1",
          "de.a1.numbers-prices-and-amounts.r2",
          "de.a1.numbers-prices-and-amounts.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.a1.time-and-dates",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 1,
    levelLabel: "Beginner 1",
    cefr: "A1",
    title: "Time and dates",
    outcome: "Arrange a simple time and date.",
    familyId: null,
    requirements: [
      {
        id: "de.a1.time-and-dates.r1",
        outcome:
          "Formal and conversational time, um/am/im, ordinal dates, weekdays and months",
        focus: [
          "Formal and conversational time, um/am/im, ordinal dates, weekdays and months",
        ],
        acceptableEvidence:
          "The learner understands or produces formal and conversational time, um/am/im, ordinal dates, weekdays and months in a new, meaningful example.",
      },
      {
        id: "de.a1.time-and-dates.r2",
        outcome: "Use the chapter language to arrange a simple time and date.",
        focus: ["Use the chapter language to arrange a simple time and date."],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to arrange a simple time and date. in a new, meaningful example.",
      },
      {
        id: "de.a1.time-and-dates.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Regional clock variants beyond recognition."],
    practices: [
      {
        id: "de.a1.time-and-dates.practice-1",
        index: 1,
        requirementIds: ["de.a1.time-and-dates.r1", "de.a1.time-and-dates.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a1.time-and-dates.practice-2",
        index: 2,
        requirementIds: ["de.a1.time-and-dates.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a1.time-and-dates.practice-3",
        index: 3,
        requirementIds: [
          "de.a1.time-and-dates.r1",
          "de.a1.time-and-dates.r2",
          "de.a1.time-and-dates.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.a2.completed-past-events",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 2,
    levelLabel: "Beginner 2",
    cefr: "A2",
    title: "Completed past events",
    outcome: "Report ordinary past events.",
    familyId: null,
    requirements: [
      {
        id: "de.a2.completed-past-events.r1",
        outcome:
          "Perfekt, haben/sein, participle formation, separable/inseparable prefixes, frequent irregulars",
        focus: [
          "Perfekt, haben/sein, participle formation, separable/inseparable prefixes, frequent irregulars",
        ],
        acceptableEvidence:
          "The learner understands or produces perfekt, haben/sein, participle formation, separable/inseparable prefixes, frequent irregulars in a new, meaningful example.",
      },
      {
        id: "de.a2.completed-past-events.r2",
        outcome: "Use the chapter language to report ordinary past events.",
        focus: ["Use the chapter language to report ordinary past events."],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to report ordinary past events. in a new, meaningful example.",
      },
      {
        id: "de.a2.completed-past-events.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Full strong-verb inventory."],
    practices: [
      {
        id: "de.a2.completed-past-events.practice-1",
        index: 1,
        requirementIds: ["de.a2.completed-past-events.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a2.completed-past-events.practice-2",
        index: 2,
        requirementIds: ["de.a2.completed-past-events.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a2.completed-past-events.practice-3",
        index: 3,
        requirementIds: ["de.a2.completed-past-events.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a2.completed-past-events.practice-4",
        index: 4,
        requirementIds: [
          "de.a2.completed-past-events.r1",
          "de.a2.completed-past-events.r2",
          "de.a2.completed-past-events.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.a2.give-something-to-someone",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 2,
    levelLabel: "Beginner 2",
    cefr: "A2",
    title: "Give something to someone",
    outcome: "Express recipients and common relationships.",
    familyId: null,
    requirements: [
      {
        id: "de.a2.give-something-to-someone.r1",
        outcome: "Dative articles/pronouns",
        focus: ["Dative articles/pronouns"],
        acceptableEvidence:
          "The learner understands or produces dative articles/pronouns in a new, meaningful example.",
      },
      {
        id: "de.a2.give-something-to-someone.r2",
        outcome: "frequent dative verbs",
        focus: ["frequent dative verbs"],
        acceptableEvidence:
          "The learner understands or produces frequent dative verbs in a new, meaningful example.",
      },
      {
        id: "de.a2.give-something-to-someone.r3",
        outcome: "dative + accusative basic order",
        focus: ["dative + accusative basic order"],
        acceptableEvidence:
          "The learner understands or produces dative + accusative basic order in a new, meaningful example.",
      },
    ],
    exclude: ["Abstract case charts without phrases."],
    practices: [
      {
        id: "de.a2.give-something-to-someone.practice-1",
        index: 1,
        requirementIds: ["de.a2.give-something-to-someone.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a2.give-something-to-someone.practice-2",
        index: 2,
        requirementIds: ["de.a2.give-something-to-someone.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a2.give-something-to-someone.practice-3",
        index: 3,
        requirementIds: ["de.a2.give-something-to-someone.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a2.give-something-to-someone.practice-4",
        index: 4,
        requirementIds: [
          "de.a2.give-something-to-someone.r1",
          "de.a2.give-something-to-someone.r2",
          "de.a2.give-something-to-someone.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.a2.places-and-movement",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 2,
    levelLabel: "Beginner 2",
    cefr: "A2",
    title: "Places and movement",
    outcome: "Distinguish location from destination.",
    familyId: null,
    requirements: [
      {
        id: "de.a2.places-and-movement.r1",
        outcome: "Two-way prepositions with wo/wohin",
        focus: ["Two-way prepositions with wo/wohin"],
        acceptableEvidence:
          "The learner understands or produces two-way prepositions with wo/wohin in a new, meaningful example.",
      },
      {
        id: "de.a2.places-and-movement.r2",
        outcome: "dative vs accusative",
        focus: ["dative vs accusative"],
        acceptableEvidence:
          "The learner understands or produces dative vs accusative in a new, meaningful example.",
      },
      {
        id: "de.a2.places-and-movement.r3",
        outcome: "contracted forms",
        focus: ["contracted forms"],
        acceptableEvidence:
          "The learner understands or produces contracted forms in a new, meaningful example.",
      },
    ],
    exclude: ["Every preposition in one lesson."],
    practices: [
      {
        id: "de.a2.places-and-movement.practice-1",
        index: 1,
        requirementIds: ["de.a2.places-and-movement.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a2.places-and-movement.practice-2",
        index: 2,
        requirementIds: ["de.a2.places-and-movement.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a2.places-and-movement.practice-3",
        index: 3,
        requirementIds: ["de.a2.places-and-movement.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a2.places-and-movement.practice-4",
        index: 4,
        requirementIds: [
          "de.a2.places-and-movement.r1",
          "de.a2.places-and-movement.r2",
          "de.a2.places-and-movement.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.a2.connect-clauses",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 2,
    levelLabel: "Beginner 2",
    cefr: "A2",
    title: "Connect clauses",
    outcome: "Explain a reason or contrast without losing verb position.",
    familyId: null,
    requirements: [
      {
        id: "de.a2.connect-clauses.r1",
        outcome: "Coordinators keep main-clause order",
        focus: ["Coordinators keep main-clause order"],
        acceptableEvidence:
          "The learner understands or produces coordinators keep main-clause order in a new, meaningful example.",
      },
      {
        id: "de.a2.connect-clauses.r2",
        outcome: "weil/dass/wenn send the finite verb to the end",
        focus: ["weil/dass/wenn send the finite verb to the end"],
        acceptableEvidence:
          "The learner understands or produces weil/dass/wenn send the finite verb to the end in a new, meaningful example.",
      },
      {
        id: "de.a2.connect-clauses.r3",
        outcome:
          "Use the chapter language to explain a reason or contrast without losing verb position.",
        focus: [
          "Use the chapter language to explain a reason or contrast without losing verb position.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to explain a reason or contrast without losing verb position. in a new, meaningful example.",
      },
      {
        id: "de.a2.connect-clauses.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Long nested clauses."],
    practices: [
      {
        id: "de.a2.connect-clauses.practice-1",
        index: 1,
        requirementIds: [
          "de.a2.connect-clauses.r1",
          "de.a2.connect-clauses.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a2.connect-clauses.practice-2",
        index: 2,
        requirementIds: ["de.a2.connect-clauses.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a2.connect-clauses.practice-3",
        index: 3,
        requirementIds: ["de.a2.connect-clauses.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a2.connect-clauses.practice-4",
        index: 4,
        requirementIds: [
          "de.a2.connect-clauses.r1",
          "de.a2.connect-clauses.r2",
          "de.a2.connect-clauses.r3",
          "de.a2.connect-clauses.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.a2.refer-to-yourself-and-each-other",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 2,
    levelLabel: "Beginner 2",
    cefr: "A2",
    title: "Refer to yourself and each other",
    outcome: "Talk about routines and reciprocal action.",
    familyId: null,
    requirements: [
      {
        id: "de.a2.refer-to-yourself-and-each-other.r1",
        outcome: "Reflexive pronouns in accusative/dative",
        focus: ["Reflexive pronouns in accusative/dative"],
        acceptableEvidence:
          "The learner understands or produces reflexive pronouns in accusative/dative in a new, meaningful example.",
      },
      {
        id: "de.a2.refer-to-yourself-and-each-other.r2",
        outcome: "common reflexive verbs",
        focus: ["common reflexive verbs"],
        acceptableEvidence:
          "The learner understands or produces common reflexive verbs in a new, meaningful example.",
      },
      {
        id: "de.a2.refer-to-yourself-and-each-other.r3",
        outcome:
          "Use the chapter language to talk about routines and reciprocal action.",
        focus: [
          "Use the chapter language to talk about routines and reciprocal action.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to talk about routines and reciprocal action. in a new, meaningful example.",
      },
      {
        id: "de.a2.refer-to-yourself-and-each-other.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Rare reflexive government."],
    practices: [
      {
        id: "de.a2.refer-to-yourself-and-each-other.practice-1",
        index: 1,
        requirementIds: [
          "de.a2.refer-to-yourself-and-each-other.r1",
          "de.a2.refer-to-yourself-and-each-other.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a2.refer-to-yourself-and-each-other.practice-2",
        index: 2,
        requirementIds: [
          "de.a2.refer-to-yourself-and-each-other.r2",
          "de.a2.refer-to-yourself-and-each-other.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a2.refer-to-yourself-and-each-other.practice-3",
        index: 3,
        requirementIds: [
          "de.a2.refer-to-yourself-and-each-other.r1",
          "de.a2.refer-to-yourself-and-each-other.r2",
          "de.a2.refer-to-yourself-and-each-other.r3",
          "de.a2.refer-to-yourself-and-each-other.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.a2.compare-and-choose",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 2,
    levelLabel: "Beginner 2",
    cefr: "A2",
    title: "Compare and choose",
    outcome: "Compare alternatives and express a preference.",
    familyId: null,
    requirements: [
      {
        id: "de.a2.compare-and-choose.r1",
        outcome:
          "Comparative/superlative, als/wie, common irregulars, adjective predicative use",
        focus: [
          "Comparative/superlative, als/wie, common irregulars, adjective predicative use",
        ],
        acceptableEvidence:
          "The learner understands or produces comparative/superlative, als/wie, common irregulars, adjective predicative use in a new, meaningful example.",
      },
      {
        id: "de.a2.compare-and-choose.r2",
        outcome:
          "Use the chapter language to compare alternatives and express a preference.",
        focus: [
          "Use the chapter language to compare alternatives and express a preference.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to compare alternatives and express a preference. in a new, meaningful example.",
      },
      {
        id: "de.a2.compare-and-choose.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Full attributive adjective endings here."],
    practices: [
      {
        id: "de.a2.compare-and-choose.practice-1",
        index: 1,
        requirementIds: [
          "de.a2.compare-and-choose.r1",
          "de.a2.compare-and-choose.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a2.compare-and-choose.practice-2",
        index: 2,
        requirementIds: ["de.a2.compare-and-choose.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a2.compare-and-choose.practice-3",
        index: 3,
        requirementIds: [
          "de.a2.compare-and-choose.r1",
          "de.a2.compare-and-choose.r2",
          "de.a2.compare-and-choose.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.a2.describe-a-noun",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 2,
    levelLabel: "Beginner 2",
    cefr: "A2",
    title: "Describe a noun",
    outcome: "Add useful detail before a noun.",
    familyId: null,
    requirements: [
      {
        id: "de.a2.describe-a-noun.r1",
        outcome:
          "First adjective endings with definite/indefinite articles in frequent nominative/accusative chunks",
        focus: [
          "First adjective endings with definite/indefinite articles in frequent nominative/accusative chunks",
        ],
        acceptableEvidence:
          "The learner understands or produces first adjective endings with definite/indefinite articles in frequent nominative/accusative chunks in a new, meaningful example.",
      },
      {
        id: "de.a2.describe-a-noun.r2",
        outcome: "Use the chapter language to add useful detail before a noun.",
        focus: ["Use the chapter language to add useful detail before a noun."],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to add useful detail before a noun. in a new, meaningful example.",
      },
      {
        id: "de.a2.describe-a-noun.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["The complete paradigm at once."],
    practices: [
      {
        id: "de.a2.describe-a-noun.practice-1",
        index: 1,
        requirementIds: ["de.a2.describe-a-noun.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a2.describe-a-noun.practice-2",
        index: 2,
        requirementIds: ["de.a2.describe-a-noun.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a2.describe-a-noun.practice-3",
        index: 3,
        requirementIds: ["de.a2.describe-a-noun.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a2.describe-a-noun.practice-4",
        index: 4,
        requirementIds: [
          "de.a2.describe-a-noun.r1",
          "de.a2.describe-a-noun.r2",
          "de.a2.describe-a-noun.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.a2.requests-and-instructions",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 2,
    levelLabel: "Beginner 2",
    cefr: "A2",
    title: "Requests and instructions",
    outcome: "Ask or tell someone to act appropriately.",
    familyId: null,
    requirements: [
      {
        id: "de.a2.requests-and-instructions.r1",
        outcome: "Imperative forms",
        focus: ["Imperative forms"],
        acceptableEvidence:
          "The learner understands or produces imperative forms in a new, meaningful example.",
      },
      {
        id: "de.a2.requests-and-instructions.r2",
        outcome: "modal requests",
        focus: ["modal requests"],
        acceptableEvidence:
          "The learner understands or produces modal requests in a new, meaningful example.",
      },
      {
        id: "de.a2.requests-and-instructions.r3",
        outcome: "könnten/würden as polite chunks",
        focus: ["könnten/würden as polite chunks"],
        acceptableEvidence:
          "The learner understands or produces könnten/würden as polite chunks in a new, meaningful example.",
      },
    ],
    exclude: ["Full Konjunktiv II system."],
    practices: [
      {
        id: "de.a2.requests-and-instructions.practice-1",
        index: 1,
        requirementIds: [
          "de.a2.requests-and-instructions.r1",
          "de.a2.requests-and-instructions.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a2.requests-and-instructions.practice-2",
        index: 2,
        requirementIds: ["de.a2.requests-and-instructions.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a2.requests-and-instructions.practice-3",
        index: 3,
        requirementIds: [
          "de.a2.requests-and-instructions.r1",
          "de.a2.requests-and-instructions.r2",
          "de.a2.requests-and-instructions.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.a2.plans-and-predictions",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 2,
    levelLabel: "Beginner 2",
    cefr: "A2",
    title: "Plans and predictions",
    outcome: "Explain future intentions and likely events.",
    familyId: null,
    requirements: [
      {
        id: "de.a2.plans-and-predictions.r1",
        outcome: "Present with time phrase",
        focus: ["Present with time phrase"],
        acceptableEvidence:
          "The learner understands or produces present with time phrase in a new, meaningful example.",
      },
      {
        id: "de.a2.plans-and-predictions.r2",
        outcome: "werden + infinitive for prediction/emphasis",
        focus: ["werden + infinitive for prediction/emphasis"],
        acceptableEvidence:
          "The learner understands or produces werden + infinitive for prediction/emphasis in a new, meaningful example.",
      },
      {
        id: "de.a2.plans-and-predictions.r3",
        outcome: "vorhaben",
        focus: ["vorhaben"],
        acceptableEvidence:
          "The learner understands or produces vorhaben in a new, meaningful example.",
      },
    ],
    exclude: ["Insisting future always needs werden."],
    practices: [
      {
        id: "de.a2.plans-and-predictions.practice-1",
        index: 1,
        requirementIds: [
          "de.a2.plans-and-predictions.r1",
          "de.a2.plans-and-predictions.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a2.plans-and-predictions.practice-2",
        index: 2,
        requirementIds: ["de.a2.plans-and-predictions.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a2.plans-and-predictions.practice-3",
        index: 3,
        requirementIds: [
          "de.a2.plans-and-predictions.r1",
          "de.a2.plans-and-predictions.r2",
          "de.a2.plans-and-predictions.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.a2.everyday-spoken-german",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 2,
    levelLabel: "Beginner 2",
    cefr: "A2",
    title: "Everyday spoken German",
    outcome: "Follow ordinary standard spoken German.",
    familyId: null,
    requirements: [
      {
        id: "de.a2.everyday-spoken-german.r1",
        outcome: "mal, doch, denn receptively and in safe chunks",
        focus: ["mal, doch, denn receptively and in safe chunks"],
        acceptableEvidence:
          "The learner understands or produces mal, doch, denn receptively and in safe chunks in a new, meaningful example.",
      },
      {
        id: "de.a2.everyday-spoken-german.r2",
        outcome: "standard greetings and request softeners",
        focus: ["standard greetings and request softeners"],
        acceptableEvidence:
          "The learner understands or produces standard greetings and request softeners in a new, meaningful example.",
      },
      {
        id: "de.a2.everyday-spoken-german.r3",
        outcome:
          "Use the chapter language to follow ordinary standard spoken German.",
        focus: [
          "Use the chapter language to follow ordinary standard spoken German.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to follow ordinary standard spoken german. in a new, meaningful example.",
      },
      {
        id: "de.a2.everyday-spoken-german.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Teaching particles as fixed English translations."],
    practices: [
      {
        id: "de.a2.everyday-spoken-german.practice-1",
        index: 1,
        requirementIds: [
          "de.a2.everyday-spoken-german.r1",
          "de.a2.everyday-spoken-german.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a2.everyday-spoken-german.practice-2",
        index: 2,
        requirementIds: [
          "de.a2.everyday-spoken-german.r2",
          "de.a2.everyday-spoken-german.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.a2.everyday-spoken-german.practice-3",
        index: 3,
        requirementIds: [
          "de.a2.everyday-spoken-german.r1",
          "de.a2.everyday-spoken-german.r2",
          "de.a2.everyday-spoken-german.r3",
          "de.a2.everyday-spoken-german.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.b1.tell-a-coherent-past-story",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 3,
    levelLabel: "Intermediate 1",
    cefr: "B1",
    title: "Tell a coherent past story",
    outcome: "Sequence events and supply background.",
    familyId: null,
    requirements: [
      {
        id: "de.b1.tell-a-coherent-past-story.r1",
        outcome: "Perfekt",
        focus: ["Perfekt"],
        acceptableEvidence:
          "The learner understands or produces perfekt in a new, meaningful example.",
      },
      {
        id: "de.b1.tell-a-coherent-past-story.r2",
        outcome: "common Präteritum of sein/haben/modals",
        focus: ["common Präteritum of sein/haben/modals"],
        acceptableEvidence:
          "The learner understands or produces common präteritum of sein/haben/modals in a new, meaningful example.",
      },
      {
        id: "de.b1.tell-a-coherent-past-story.r3",
        outcome: "pluperfect",
        focus: ["pluperfect"],
        acceptableEvidence:
          "The learner understands or produces pluperfect in a new, meaningful example.",
      },
      {
        id: "de.b1.tell-a-coherent-past-story.r4",
        outcome: "temporal connectors",
        focus: ["temporal connectors"],
        acceptableEvidence:
          "The learner understands or produces temporal connectors in a new, meaningful example.",
      },
    ],
    exclude: ["Productive literary narration with all strong verbs."],
    practices: [
      {
        id: "de.b1.tell-a-coherent-past-story.practice-1",
        index: 1,
        requirementIds: [
          "de.b1.tell-a-coherent-past-story.r1",
          "de.b1.tell-a-coherent-past-story.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b1.tell-a-coherent-past-story.practice-2",
        index: 2,
        requirementIds: ["de.b1.tell-a-coherent-past-story.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b1.tell-a-coherent-past-story.practice-3",
        index: 3,
        requirementIds: ["de.b1.tell-a-coherent-past-story.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b1.tell-a-coherent-past-story.practice-4",
        index: 4,
        requirementIds: [
          "de.b1.tell-a-coherent-past-story.r1",
          "de.b1.tell-a-coherent-past-story.r2",
          "de.b1.tell-a-coherent-past-story.r3",
          "de.b1.tell-a-coherent-past-story.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.b1.build-relative-clauses",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 3,
    levelLabel: "Intermediate 1",
    cefr: "B1",
    title: "Build relative clauses",
    outcome: "Add identifying and explanatory detail.",
    familyId: null,
    requirements: [
      {
        id: "de.b1.build-relative-clauses.r1",
        outcome: "Relative pronouns in nominative/accusative/dative",
        focus: ["Relative pronouns in nominative/accusative/dative"],
        acceptableEvidence:
          "The learner understands or produces relative pronouns in nominative/accusative/dative in a new, meaningful example.",
      },
      {
        id: "de.b1.build-relative-clauses.r2",
        outcome: "case comes from role inside clause",
        focus: ["case comes from role inside clause"],
        acceptableEvidence:
          "The learner understands or produces case comes from role inside clause in a new, meaningful example.",
      },
      {
        id: "de.b1.build-relative-clauses.r3",
        outcome: "verb-final order",
        focus: ["verb-final order"],
        acceptableEvidence:
          "The learner understands or produces verb-final order in a new, meaningful example.",
      },
    ],
    exclude: ["Genitive relatives initially."],
    practices: [
      {
        id: "de.b1.build-relative-clauses.practice-1",
        index: 1,
        requirementIds: ["de.b1.build-relative-clauses.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b1.build-relative-clauses.practice-2",
        index: 2,
        requirementIds: ["de.b1.build-relative-clauses.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b1.build-relative-clauses.practice-3",
        index: 3,
        requirementIds: ["de.b1.build-relative-clauses.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b1.build-relative-clauses.practice-4",
        index: 4,
        requirementIds: [
          "de.b1.build-relative-clauses.r1",
          "de.b1.build-relative-clauses.r2",
          "de.b1.build-relative-clauses.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.b1.give-advice-and-imagine",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 3,
    levelLabel: "Intermediate 1",
    cefr: "B1",
    title: "Give advice and imagine",
    outcome: "Make polite requests and discuss unreal possibilities.",
    familyId: null,
    requirements: [
      {
        id: "de.b1.give-advice-and-imagine.r1",
        outcome: "Konjunktiv II of common verbs",
        focus: ["Konjunktiv II of common verbs"],
        acceptableEvidence:
          "The learner understands or produces konjunktiv ii of common verbs in a new, meaningful example.",
      },
      {
        id: "de.b1.give-advice-and-imagine.r2",
        outcome: "würde + infinitive",
        focus: ["würde + infinitive"],
        acceptableEvidence:
          "The learner understands or produces würde + infinitive in a new, meaningful example.",
      },
      {
        id: "de.b1.give-advice-and-imagine.r3",
        outcome: "wenn clauses",
        focus: ["wenn clauses"],
        acceptableEvidence:
          "The learner understands or produces wenn clauses in a new, meaningful example.",
      },
    ],
    exclude: ["Stylistic policing of würde too early."],
    practices: [
      {
        id: "de.b1.give-advice-and-imagine.practice-1",
        index: 1,
        requirementIds: ["de.b1.give-advice-and-imagine.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b1.give-advice-and-imagine.practice-2",
        index: 2,
        requirementIds: ["de.b1.give-advice-and-imagine.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b1.give-advice-and-imagine.practice-3",
        index: 3,
        requirementIds: ["de.b1.give-advice-and-imagine.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b1.give-advice-and-imagine.practice-4",
        index: 4,
        requirementIds: [
          "de.b1.give-advice-and-imagine.r1",
          "de.b1.give-advice-and-imagine.r2",
          "de.b1.give-advice-and-imagine.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.b1.control-all-four-cases-in-useful-speech",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 3,
    levelLabel: "Intermediate 1",
    cefr: "B1",
    title: "Control all four cases in useful speech",
    outcome: "Express possession and governed relationships.",
    familyId: null,
    requirements: [
      {
        id: "de.b1.control-all-four-cases-in-useful-speech.r1",
        outcome: "Genitive recognition and selective production",
        focus: ["Genitive recognition and selective production"],
        acceptableEvidence:
          "The learner understands or produces genitive recognition and selective production in a new, meaningful example.",
      },
      {
        id: "de.b1.control-all-four-cases-in-useful-speech.r2",
        outcome: "verb/preposition government",
        focus: ["verb/preposition government"],
        acceptableEvidence:
          "The learner understands or produces verb/preposition government in a new, meaningful example.",
      },
      {
        id: "de.b1.control-all-four-cases-in-useful-speech.r3",
        outcome: "case as phrase-level memory",
        focus: ["case as phrase-level memory"],
        acceptableEvidence:
          "The learner understands or produces case as phrase-level memory in a new, meaningful example.",
      },
    ],
    exclude: ["Declension tables detached from use."],
    practices: [
      {
        id: "de.b1.control-all-four-cases-in-useful-speech.practice-1",
        index: 1,
        requirementIds: ["de.b1.control-all-four-cases-in-useful-speech.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b1.control-all-four-cases-in-useful-speech.practice-2",
        index: 2,
        requirementIds: ["de.b1.control-all-four-cases-in-useful-speech.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b1.control-all-four-cases-in-useful-speech.practice-3",
        index: 3,
        requirementIds: ["de.b1.control-all-four-cases-in-useful-speech.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b1.control-all-four-cases-in-useful-speech.practice-4",
        index: 4,
        requirementIds: [
          "de.b1.control-all-four-cases-in-useful-speech.r1",
          "de.b1.control-all-four-cases-in-useful-speech.r2",
          "de.b1.control-all-four-cases-in-useful-speech.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.b1.describe-precisely-with-adjective-endings",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 3,
    levelLabel: "Intermediate 1",
    cefr: "B1",
    title: "Describe precisely with adjective endings",
    outcome: "Use attributive adjectives across common case/article patterns.",
    familyId: null,
    requirements: [
      {
        id: "de.b1.describe-precisely-with-adjective-endings.r1",
        outcome:
          "Strong/weak/mixed endings taught by what the determiner already marks",
        focus: [
          "Strong/weak/mixed endings taught by what the determiner already marks",
        ],
        acceptableEvidence:
          "The learner understands or produces strong/weak/mixed endings taught by what the determiner already marks in a new, meaningful example.",
      },
      {
        id: "de.b1.describe-precisely-with-adjective-endings.r2",
        outcome:
          "Use the chapter language to use attributive adjectives across common case/article patterns.",
        focus: [
          "Use the chapter language to use attributive adjectives across common case/article patterns.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to use attributive adjectives across common case/article patterns. in a new, meaningful example.",
      },
      {
        id: "de.b1.describe-precisely-with-adjective-endings.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Speed drills before meaningful production."],
    practices: [
      {
        id: "de.b1.describe-precisely-with-adjective-endings.practice-1",
        index: 1,
        requirementIds: ["de.b1.describe-precisely-with-adjective-endings.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b1.describe-precisely-with-adjective-endings.practice-2",
        index: 2,
        requirementIds: ["de.b1.describe-precisely-with-adjective-endings.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b1.describe-precisely-with-adjective-endings.practice-3",
        index: 3,
        requirementIds: ["de.b1.describe-precisely-with-adjective-endings.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b1.describe-precisely-with-adjective-endings.practice-4",
        index: 4,
        requirementIds: [
          "de.b1.describe-precisely-with-adjective-endings.r1",
          "de.b1.describe-precisely-with-adjective-endings.r2",
          "de.b1.describe-precisely-with-adjective-endings.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.b1.connect-reasons-conditions-and-contrast",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 3,
    levelLabel: "Intermediate 1",
    cefr: "B1",
    title: "Connect reasons, conditions, and contrast",
    outcome: "Build a clear multi-clause explanation.",
    familyId: null,
    requirements: [
      {
        id: "de.b1.connect-reasons-conditions-and-contrast.r1",
        outcome: "obwohl, damit, falls, während",
        focus: ["obwohl, damit, falls, während"],
        acceptableEvidence:
          "The learner understands or produces obwohl, damit, falls, während in a new, meaningful example.",
      },
      {
        id: "de.b1.connect-reasons-conditions-and-contrast.r2",
        outcome: "verb-final clauses",
        focus: ["verb-final clauses"],
        acceptableEvidence:
          "The learner understands or produces verb-final clauses in a new, meaningful example.",
      },
      {
        id: "de.b1.connect-reasons-conditions-and-contrast.r3",
        outcome: "main-clause inversion after connectors",
        focus: ["main-clause inversion after connectors"],
        acceptableEvidence:
          "The learner understands or produces main-clause inversion after connectors in a new, meaningful example.",
      },
    ],
    exclude: ["Deep nesting."],
    practices: [
      {
        id: "de.b1.connect-reasons-conditions-and-contrast.practice-1",
        index: 1,
        requirementIds: [
          "de.b1.connect-reasons-conditions-and-contrast.r1",
          "de.b1.connect-reasons-conditions-and-contrast.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b1.connect-reasons-conditions-and-contrast.practice-2",
        index: 2,
        requirementIds: ["de.b1.connect-reasons-conditions-and-contrast.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b1.connect-reasons-conditions-and-contrast.practice-3",
        index: 3,
        requirementIds: [
          "de.b1.connect-reasons-conditions-and-contrast.r1",
          "de.b1.connect-reasons-conditions-and-contrast.r2",
          "de.b1.connect-reasons-conditions-and-contrast.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.b1.report-and-embed-information",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 3,
    levelLabel: "Intermediate 1",
    cefr: "B1",
    title: "Report and embed information",
    outcome: "Say what someone said and ask indirect questions.",
    familyId: null,
    requirements: [
      {
        id: "de.b1.report-and-embed-information.r1",
        outcome:
          "dass, ob, embedded W- clauses, reporting verbs, tense perspective",
        focus: [
          "dass, ob, embedded W- clauses, reporting verbs, tense perspective",
        ],
        acceptableEvidence:
          "The learner understands or produces dass, ob, embedded w- clauses, reporting verbs, tense perspective in a new, meaningful example.",
      },
      {
        id: "de.b1.report-and-embed-information.r2",
        outcome:
          "Use the chapter language to say what someone said and ask indirect questions.",
        focus: [
          "Use the chapter language to say what someone said and ask indirect questions.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to say what someone said and ask indirect questions. in a new, meaningful example.",
      },
      {
        id: "de.b1.report-and-embed-information.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Konjunktiv I production as the default."],
    practices: [
      {
        id: "de.b1.report-and-embed-information.practice-1",
        index: 1,
        requirementIds: [
          "de.b1.report-and-embed-information.r1",
          "de.b1.report-and-embed-information.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b1.report-and-embed-information.practice-2",
        index: 2,
        requirementIds: ["de.b1.report-and-embed-information.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b1.report-and-embed-information.practice-3",
        index: 3,
        requirementIds: [
          "de.b1.report-and-embed-information.r1",
          "de.b1.report-and-embed-information.r2",
          "de.b1.report-and-embed-information.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.b1.use-passive-for-processes",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 3,
    levelLabel: "Intermediate 1",
    cefr: "B1",
    title: "Use passive for processes",
    outcome: "Explain what is done and what happened to something.",
    familyId: null,
    requirements: [
      {
        id: "de.b1.use-passive-for-processes.r1",
        outcome: "werden passive",
        focus: ["werden passive"],
        acceptableEvidence:
          "The learner understands or produces werden passive in a new, meaningful example.",
      },
      {
        id: "de.b1.use-passive-for-processes.r2",
        outcome: "present/past",
        focus: ["present/past"],
        acceptableEvidence:
          "The learner understands or produces present/past in a new, meaningful example.",
      },
      {
        id: "de.b1.use-passive-for-processes.r3",
        outcome: "agent with von/durch",
        focus: ["agent with von/durch"],
        acceptableEvidence:
          "The learner understands or produces agent with von/durch in a new, meaningful example.",
      },
      {
        id: "de.b1.use-passive-for-processes.r4",
        outcome: "active alternative",
        focus: ["active alternative"],
        acceptableEvidence:
          "The learner understands or produces active alternative in a new, meaningful example.",
      },
    ],
    exclude: ["Passive-heavy official prose."],
    practices: [
      {
        id: "de.b1.use-passive-for-processes.practice-1",
        index: 1,
        requirementIds: [
          "de.b1.use-passive-for-processes.r1",
          "de.b1.use-passive-for-processes.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b1.use-passive-for-processes.practice-2",
        index: 2,
        requirementIds: [
          "de.b1.use-passive-for-processes.r2",
          "de.b1.use-passive-for-processes.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b1.use-passive-for-processes.practice-3",
        index: 3,
        requirementIds: [
          "de.b1.use-passive-for-processes.r1",
          "de.b1.use-passive-for-processes.r2",
          "de.b1.use-passive-for-processes.r3",
          "de.b1.use-passive-for-processes.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.b1.organize-the-middle-of-a-sentence",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 3,
    levelLabel: "Intermediate 1",
    cefr: "B1",
    title: "Organize the middle of a sentence",
    outcome: "Place pronouns, objects, time, manner, and place intelligibly.",
    familyId: null,
    requirements: [
      {
        id: "de.b1.organize-the-middle-of-a-sentence.r1",
        outcome: "Tendency rules, pronouns before nouns, information value",
        focus: ["Tendency rules, pronouns before nouns, information value"],
        acceptableEvidence:
          "The learner understands or produces tendency rules, pronouns before nouns, information value in a new, meaningful example.",
      },
      {
        id: "de.b1.organize-the-middle-of-a-sentence.r2",
        outcome: "flexibility rather than one rigid formula",
        focus: ["flexibility rather than one rigid formula"],
        acceptableEvidence:
          "The learner understands or produces flexibility rather than one rigid formula in a new, meaningful example.",
      },
      {
        id: "de.b1.organize-the-middle-of-a-sentence.r3",
        outcome:
          "Use the chapter language to place pronouns, objects, time, manner, and place intelligibly.",
        focus: [
          "Use the chapter language to place pronouns, objects, time, manner, and place intelligibly.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to place pronouns, objects, time, manner, and place intelligibly. in a new, meaningful example.",
      },
      {
        id: "de.b1.organize-the-middle-of-a-sentence.r4",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Claiming TeKaMoLo is exceptionless."],
    practices: [
      {
        id: "de.b1.organize-the-middle-of-a-sentence.practice-1",
        index: 1,
        requirementIds: [
          "de.b1.organize-the-middle-of-a-sentence.r1",
          "de.b1.organize-the-middle-of-a-sentence.r4",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b1.organize-the-middle-of-a-sentence.practice-2",
        index: 2,
        requirementIds: ["de.b1.organize-the-middle-of-a-sentence.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b1.organize-the-middle-of-a-sentence.practice-3",
        index: 3,
        requirementIds: ["de.b1.organize-the-middle-of-a-sentence.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b1.organize-the-middle-of-a-sentence.practice-4",
        index: 4,
        requirementIds: [
          "de.b1.organize-the-middle-of-a-sentence.r1",
          "de.b1.organize-the-middle-of-a-sentence.r2",
          "de.b1.organize-the-middle-of-a-sentence.r3",
          "de.b1.organize-the-middle-of-a-sentence.r4",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.b1.sound-socially-appropriate",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 3,
    levelLabel: "Intermediate 1",
    cefr: "B1",
    title: "Sound socially appropriate",
    outcome: "Choose address, particles, and directness for the situation.",
    familyId: null,
    requirements: [
      {
        id: "de.b1.sound-socially-appropriate.r1",
        outcome:
          "du/Sie, softeners, modal particles in high-frequency meanings, service/work conventions",
        focus: [
          "du/Sie, softeners, modal particles in high-frequency meanings, service/work conventions",
        ],
        acceptableEvidence:
          "The learner understands or produces du/sie, softeners, modal particles in high-frequency meanings, service/work conventions in a new, meaningful example.",
      },
      {
        id: "de.b1.sound-socially-appropriate.r2",
        outcome:
          "Use the chapter language to choose address, particles, and directness for the situation.",
        focus: [
          "Use the chapter language to choose address, particles, and directness for the situation.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to choose address, particles, and directness for the situation. in a new, meaningful example.",
      },
      {
        id: "de.b1.sound-socially-appropriate.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Stereotypes about German bluntness."],
    practices: [
      {
        id: "de.b1.sound-socially-appropriate.practice-1",
        index: 1,
        requirementIds: [
          "de.b1.sound-socially-appropriate.r1",
          "de.b1.sound-socially-appropriate.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b1.sound-socially-appropriate.practice-2",
        index: 2,
        requirementIds: ["de.b1.sound-socially-appropriate.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b1.sound-socially-appropriate.practice-3",
        index: 3,
        requirementIds: [
          "de.b1.sound-socially-appropriate.r1",
          "de.b1.sound-socially-appropriate.r2",
          "de.b1.sound-socially-appropriate.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.b2.hypothesize-and-regret",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 4,
    levelLabel: "Intermediate 2",
    cefr: "B2",
    title: "Hypothesize and regret",
    outcome: "Discuss unreal present and past outcomes.",
    familyId: null,
    requirements: [
      {
        id: "de.b2.hypothesize-and-regret.r1",
        outcome: "Konjunktiv II present/past",
        focus: ["Konjunktiv II present/past"],
        acceptableEvidence:
          "The learner understands or produces konjunktiv ii present/past in a new, meaningful example.",
      },
      {
        id: "de.b2.hypothesize-and-regret.r2",
        outcome: "conditional relationships",
        focus: ["conditional relationships"],
        acceptableEvidence:
          "The learner understands or produces conditional relationships in a new, meaningful example.",
      },
      {
        id: "de.b2.hypothesize-and-regret.r3",
        outcome: "modal combinations",
        focus: ["modal combinations"],
        acceptableEvidence:
          "The learner understands or produces modal combinations in a new, meaningful example.",
      },
    ],
    exclude: ["Rare synthetic forms where würde is normal."],
    practices: [
      {
        id: "de.b2.hypothesize-and-regret.practice-1",
        index: 1,
        requirementIds: ["de.b2.hypothesize-and-regret.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b2.hypothesize-and-regret.practice-2",
        index: 2,
        requirementIds: ["de.b2.hypothesize-and-regret.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b2.hypothesize-and-regret.practice-3",
        index: 3,
        requirementIds: ["de.b2.hypothesize-and-regret.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b2.hypothesize-and-regret.practice-4",
        index: 4,
        requirementIds: [
          "de.b2.hypothesize-and-regret.r1",
          "de.b2.hypothesize-and-regret.r2",
          "de.b2.hypothesize-and-regret.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.b2.report-speech-with-distance",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 4,
    levelLabel: "Intermediate 2",
    cefr: "B2",
    title: "Report speech with distance",
    outcome: "Relay claims while marking whose view they are.",
    familyId: null,
    requirements: [
      {
        id: "de.b2.report-speech-with-distance.r1",
        outcome:
          "Konjunktiv I, substitutes with II, indicative in ordinary speech, reporting verbs",
        focus: [
          "Konjunktiv I, substitutes with II, indicative in ordinary speech, reporting verbs",
        ],
        acceptableEvidence:
          "The learner understands or produces konjunktiv i, substitutes with ii, indicative in ordinary speech, reporting verbs in a new, meaningful example.",
      },
      {
        id: "de.b2.report-speech-with-distance.r2",
        outcome:
          "Use the chapter language to relay claims while marking whose view they are.",
        focus: [
          "Use the chapter language to relay claims while marking whose view they are.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to relay claims while marking whose view they are. in a new, meaningful example.",
      },
      {
        id: "de.b2.report-speech-with-distance.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Requiring news-style indirect speech everywhere."],
    practices: [
      {
        id: "de.b2.report-speech-with-distance.practice-1",
        index: 1,
        requirementIds: ["de.b2.report-speech-with-distance.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b2.report-speech-with-distance.practice-2",
        index: 2,
        requirementIds: ["de.b2.report-speech-with-distance.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b2.report-speech-with-distance.practice-3",
        index: 3,
        requirementIds: ["de.b2.report-speech-with-distance.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b2.report-speech-with-distance.practice-4",
        index: 4,
        requirementIds: [
          "de.b2.report-speech-with-distance.r1",
          "de.b2.report-speech-with-distance.r2",
          "de.b2.report-speech-with-distance.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.b2.build-dense-but-clear-clauses",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 4,
    levelLabel: "Intermediate 2",
    cefr: "B2",
    title: "Build dense but clear clauses",
    outcome: "Combine dependent clauses without losing the sentence bracket.",
    familyId: null,
    requirements: [
      {
        id: "de.b2.build-dense-but-clear-clauses.r1",
        outcome:
          "Multiple subordinate types, infinitive clauses, correlates, punctuation and planning",
        focus: [
          "Multiple subordinate types, infinitive clauses, correlates, punctuation and planning",
        ],
        acceptableEvidence:
          "The learner understands or produces multiple subordinate types, infinitive clauses, correlates, punctuation and planning in a new, meaningful example.",
      },
      {
        id: "de.b2.build-dense-but-clear-clauses.r2",
        outcome:
          "Use the chapter language to combine dependent clauses without losing the sentence bracket.",
        focus: [
          "Use the chapter language to combine dependent clauses without losing the sentence bracket.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to combine dependent clauses without losing the sentence bracket. in a new, meaningful example.",
      },
      {
        id: "de.b2.build-dense-but-clear-clauses.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Center-embedded sentence monsters."],
    practices: [
      {
        id: "de.b2.build-dense-but-clear-clauses.practice-1",
        index: 1,
        requirementIds: ["de.b2.build-dense-but-clear-clauses.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b2.build-dense-but-clear-clauses.practice-2",
        index: 2,
        requirementIds: ["de.b2.build-dense-but-clear-clauses.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b2.build-dense-but-clear-clauses.practice-3",
        index: 3,
        requirementIds: ["de.b2.build-dense-but-clear-clauses.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b2.build-dense-but-clear-clauses.practice-4",
        index: 4,
        requirementIds: [
          "de.b2.build-dense-but-clear-clauses.r1",
          "de.b2.build-dense-but-clear-clauses.r2",
          "de.b2.build-dense-but-clear-clauses.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.b2.present-processes-and-alternatives",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 4,
    levelLabel: "Intermediate 2",
    cefr: "B2",
    title: "Present processes and alternatives",
    outcome: "Choose active, passive, or passive-like phrasing.",
    familyId: null,
    requirements: [
      {
        id: "de.b2.present-processes-and-alternatives.r1",
        outcome:
          "Event/result passive, sein + zu, sich lassen, man-constructions",
        focus: [
          "Event/result passive, sein + zu, sich lassen, man-constructions",
        ],
        acceptableEvidence:
          "The learner understands or produces event/result passive, sein + zu, sich lassen, man-constructions in a new, meaningful example.",
      },
      {
        id: "de.b2.present-processes-and-alternatives.r2",
        outcome:
          "Use the chapter language to choose active, passive, or passive-like phrasing.",
        focus: [
          "Use the chapter language to choose active, passive, or passive-like phrasing.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to choose active, passive, or passive-like phrasing. in a new, meaningful example.",
      },
      {
        id: "de.b2.present-processes-and-alternatives.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Passive variation as mere transformation."],
    practices: [
      {
        id: "de.b2.present-processes-and-alternatives.practice-1",
        index: 1,
        requirementIds: [
          "de.b2.present-processes-and-alternatives.r1",
          "de.b2.present-processes-and-alternatives.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b2.present-processes-and-alternatives.practice-2",
        index: 2,
        requirementIds: ["de.b2.present-processes-and-alternatives.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b2.present-processes-and-alternatives.practice-3",
        index: 3,
        requirementIds: [
          "de.b2.present-processes-and-alternatives.r1",
          "de.b2.present-processes-and-alternatives.r2",
          "de.b2.present-processes-and-alternatives.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.b2.control-reference-across-clauses",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 4,
    levelLabel: "Intermediate 2",
    cefr: "B2",
    title: "Control reference across clauses",
    outcome: "Keep people, objects, and ideas traceable.",
    familyId: null,
    requirements: [
      {
        id: "de.b2.control-reference-across-clauses.r1",
        outcome:
          "Relative forms including prepositions, pronominal adverbs damit/daran, da-/wo- forms",
        focus: [
          "Relative forms including prepositions, pronominal adverbs damit/daran, da-/wo- forms",
        ],
        acceptableEvidence:
          "The learner understands or produces relative forms including prepositions, pronominal adverbs damit/daran, da-/wo- forms in a new, meaningful example.",
      },
      {
        id: "de.b2.control-reference-across-clauses.r2",
        outcome:
          "Use the chapter language to keep people, objects, and ideas traceable.",
        focus: [
          "Use the chapter language to keep people, objects, and ideas traceable.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to keep people, objects, and ideas traceable. in a new, meaningful example.",
      },
      {
        id: "de.b2.control-reference-across-clauses.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Avoiding pronominal adverbs because English lacks them."],
    practices: [
      {
        id: "de.b2.control-reference-across-clauses.practice-1",
        index: 1,
        requirementIds: ["de.b2.control-reference-across-clauses.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b2.control-reference-across-clauses.practice-2",
        index: 2,
        requirementIds: ["de.b2.control-reference-across-clauses.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b2.control-reference-across-clauses.practice-3",
        index: 3,
        requirementIds: ["de.b2.control-reference-across-clauses.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b2.control-reference-across-clauses.practice-4",
        index: 4,
        requirementIds: [
          "de.b2.control-reference-across-clauses.r1",
          "de.b2.control-reference-across-clauses.r2",
          "de.b2.control-reference-across-clauses.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.b2.develop-an-argument",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 4,
    levelLabel: "Intermediate 2",
    cefr: "B2",
    title: "Develop an argument",
    outcome: "State, support, qualify, concede, and conclude.",
    familyId: null,
    requirements: [
      {
        id: "de.b2.develop-an-argument.r1",
        outcome:
          "Connector adverbs and their word order, stance expressions, reference chains",
        focus: [
          "Connector adverbs and their word order, stance expressions, reference chains",
        ],
        acceptableEvidence:
          "The learner understands or produces connector adverbs and their word order, stance expressions, reference chains in a new, meaningful example.",
      },
      {
        id: "de.b2.develop-an-argument.r2",
        outcome:
          "Use the chapter language to state, support, qualify, concede, and conclude.",
        focus: [
          "Use the chapter language to state, support, qualify, concede, and conclude.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to state, support, qualify, concede, and conclude. in a new, meaningful example.",
      },
      {
        id: "de.b2.develop-an-argument.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Translating English connector order."],
    practices: [
      {
        id: "de.b2.develop-an-argument.practice-1",
        index: 1,
        requirementIds: [
          "de.b2.develop-an-argument.r1",
          "de.b2.develop-an-argument.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b2.develop-an-argument.practice-2",
        index: 2,
        requirementIds: ["de.b2.develop-an-argument.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b2.develop-an-argument.practice-3",
        index: 3,
        requirementIds: [
          "de.b2.develop-an-argument.r1",
          "de.b2.develop-an-argument.r2",
          "de.b2.develop-an-argument.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.b2.package-information-with-noun-phrases",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 4,
    levelLabel: "Intermediate 2",
    cefr: "B2",
    title: "Package information with noun phrases",
    outcome: "Compress processes when the genre benefits.",
    familyId: null,
    requirements: [
      {
        id: "de.b2.package-information-with-noun-phrases.r1",
        outcome:
          "Nominalization, compounds, genitive/prepositional attributes, unpacking into verbs",
        focus: [
          "Nominalization, compounds, genitive/prepositional attributes, unpacking into verbs",
        ],
        acceptableEvidence:
          "The learner understands or produces nominalization, compounds, genitive/prepositional attributes, unpacking into verbs in a new, meaningful example.",
      },
      {
        id: "de.b2.package-information-with-noun-phrases.r2",
        outcome:
          "Use the chapter language to compress processes when the genre benefits.",
        focus: [
          "Use the chapter language to compress processes when the genre benefits.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to compress processes when the genre benefits. in a new, meaningful example.",
      },
      {
        id: "de.b2.package-information-with-noun-phrases.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Officialese as a speaking ideal."],
    practices: [
      {
        id: "de.b2.package-information-with-noun-phrases.practice-1",
        index: 1,
        requirementIds: [
          "de.b2.package-information-with-noun-phrases.r1",
          "de.b2.package-information-with-noun-phrases.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b2.package-information-with-noun-phrases.practice-2",
        index: 2,
        requirementIds: ["de.b2.package-information-with-noun-phrases.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b2.package-information-with-noun-phrases.practice-3",
        index: 3,
        requirementIds: [
          "de.b2.package-information-with-noun-phrases.r1",
          "de.b2.package-information-with-noun-phrases.r2",
          "de.b2.package-information-with-noun-phrases.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.b2.control-focus-and-particles",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 4,
    levelLabel: "Intermediate 2",
    cefr: "B2",
    title: "Control focus and particles",
    outcome: "Signal topic, contrast, attitude, and shared knowledge.",
    familyId: null,
    requirements: [
      {
        id: "de.b2.control-focus-and-particles.r1",
        outcome:
          "Word order, stress, modal particles, clefts, left/right dislocation in speech",
        focus: [
          "Word order, stress, modal particles, clefts, left/right dislocation in speech",
        ],
        acceptableEvidence:
          "The learner understands or produces word order, stress, modal particles, clefts, left/right dislocation in speech in a new, meaningful example.",
      },
      {
        id: "de.b2.control-focus-and-particles.r2",
        outcome:
          "Use the chapter language to signal topic, contrast, attitude, and shared knowledge.",
        focus: [
          "Use the chapter language to signal topic, contrast, attitude, and shared knowledge.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to signal topic, contrast, attitude, and shared knowledge. in a new, meaningful example.",
      },
      {
        id: "de.b2.control-focus-and-particles.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Assigning particles one fixed definition."],
    practices: [
      {
        id: "de.b2.control-focus-and-particles.practice-1",
        index: 1,
        requirementIds: ["de.b2.control-focus-and-particles.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b2.control-focus-and-particles.practice-2",
        index: 2,
        requirementIds: ["de.b2.control-focus-and-particles.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b2.control-focus-and-particles.practice-3",
        index: 3,
        requirementIds: ["de.b2.control-focus-and-particles.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b2.control-focus-and-particles.practice-4",
        index: 4,
        requirementIds: [
          "de.b2.control-focus-and-particles.r1",
          "de.b2.control-focus-and-particles.r2",
          "de.b2.control-focus-and-particles.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.b2.shift-formal-and-informal-register",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 4,
    levelLabel: "Intermediate 2",
    cefr: "B2",
    title: "Shift formal and informal register",
    outcome:
      "Adapt the same message to friend, service, work, and edited text.",
    familyId: null,
    requirements: [
      {
        id: "de.b2.shift-formal-and-informal-register.r1",
        outcome:
          "Address, modal softening, nominal vs verbal style, conventional openings/closings",
        focus: [
          "Address, modal softening, nominal vs verbal style, conventional openings/closings",
        ],
        acceptableEvidence:
          "The learner understands or produces address, modal softening, nominal vs verbal style, conventional openings/closings in a new, meaningful example.",
      },
      {
        id: "de.b2.shift-formal-and-informal-register.r2",
        outcome:
          "Use the chapter language to adapt the same message to friend, service, work, and edited text.",
        focus: [
          "Use the chapter language to adapt the same message to friend, service, work, and edited text.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to adapt the same message to friend, service, work, and edited text. in a new, meaningful example.",
      },
      {
        id: "de.b2.shift-formal-and-informal-register.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Assuming longer always means more polite."],
    practices: [
      {
        id: "de.b2.shift-formal-and-informal-register.practice-1",
        index: 1,
        requirementIds: [
          "de.b2.shift-formal-and-informal-register.r1",
          "de.b2.shift-formal-and-informal-register.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b2.shift-formal-and-informal-register.practice-2",
        index: 2,
        requirementIds: ["de.b2.shift-formal-and-informal-register.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b2.shift-formal-and-informal-register.practice-3",
        index: 3,
        requirementIds: [
          "de.b2.shift-formal-and-informal-register.r1",
          "de.b2.shift-formal-and-informal-register.r2",
          "de.b2.shift-formal-and-informal-register.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.b2.standard-spelling-and-word-formation",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 4,
    levelLabel: "Intermediate 2",
    cefr: "B2",
    title: "Standard spelling and word formation",
    outcome: "Read and write useful German words and clauses accurately.",
    familyId: null,
    requirements: [
      {
        id: "de.b2.standard-spelling-and-word-formation.r1",
        outcome:
          "Noun capitalization, compounds, separable forms, das/dass, ss/ß, and punctuation",
        focus: [
          "Noun capitalization, compounds, separable forms, das/dass, ss/ß, and punctuation",
        ],
        acceptableEvidence:
          "The learner understands or produces noun capitalization, compounds, separable forms, das/dass, ss/ß, and punctuation in a new, meaningful example.",
      },
      {
        id: "de.b2.standard-spelling-and-word-formation.r2",
        outcome:
          "Use the chapter language to read and write useful German words and clauses accurately.",
        focus: [
          "Use the chapter language to read and write useful German words and clauses accurately.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to read and write useful german words and clauses accurately. in a new, meaningful example.",
      },
      {
        id: "de.b2.standard-spelling-and-word-formation.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Dialect comparison."],
    practices: [
      {
        id: "de.b2.standard-spelling-and-word-formation.practice-1",
        index: 1,
        requirementIds: [
          "de.b2.standard-spelling-and-word-formation.r1",
          "de.b2.standard-spelling-and-word-formation.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b2.standard-spelling-and-word-formation.practice-2",
        index: 2,
        requirementIds: ["de.b2.standard-spelling-and-word-formation.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.b2.standard-spelling-and-word-formation.practice-3",
        index: 3,
        requirementIds: [
          "de.b2.standard-spelling-and-word-formation.r1",
          "de.b2.standard-spelling-and-word-formation.r2",
          "de.b2.standard-spelling-and-word-formation.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.c1.shape-a-nuanced-position",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 5,
    levelLabel: "Advanced 1",
    cefr: "C1",
    title: "Shape a nuanced position",
    outcome: "Assert, limit, concede, and revise a claim.",
    familyId: null,
    requirements: [
      {
        id: "de.c1.shape-a-nuanced-position.r1",
        outcome:
          "Stance adverbs, particles, modal verbs, concessive structures, rhetorical sequencing",
        focus: [
          "Stance adverbs, particles, modal verbs, concessive structures, rhetorical sequencing",
        ],
        acceptableEvidence:
          "The learner understands or produces stance adverbs, particles, modal verbs, concessive structures, rhetorical sequencing in a new, meaningful example.",
      },
      {
        id: "de.c1.shape-a-nuanced-position.r2",
        outcome:
          "Use the chapter language to assert, limit, concede, and revise a claim.",
        focus: [
          "Use the chapter language to assert, limit, concede, and revise a claim.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to assert, limit, concede, and revise a claim. in a new, meaningful example.",
      },
      {
        id: "de.c1.shape-a-nuanced-position.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Academic nominal style by default."],
    practices: [
      {
        id: "de.c1.shape-a-nuanced-position.practice-1",
        index: 1,
        requirementIds: ["de.c1.shape-a-nuanced-position.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c1.shape-a-nuanced-position.practice-2",
        index: 2,
        requirementIds: ["de.c1.shape-a-nuanced-position.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c1.shape-a-nuanced-position.practice-3",
        index: 3,
        requirementIds: ["de.c1.shape-a-nuanced-position.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c1.shape-a-nuanced-position.practice-4",
        index: 4,
        requirementIds: [
          "de.c1.shape-a-nuanced-position.r1",
          "de.c1.shape-a-nuanced-position.r2",
          "de.c1.shape-a-nuanced-position.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.c1.control-complex-time-and-viewpoint",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 5,
    levelLabel: "Advanced 1",
    cefr: "C1",
    title: "Control complex time and viewpoint",
    outcome: "Move cleanly among narration, report, inference, and reflection.",
    familyId: null,
    requirements: [
      {
        id: "de.c1.control-complex-time-and-viewpoint.r1",
        outcome:
          "Tense choices, Konjunktiv, temporal relations, aspectual lexical choices",
        focus: [
          "Tense choices, Konjunktiv, temporal relations, aspectual lexical choices",
        ],
        acceptableEvidence:
          "The learner understands or produces tense choices, konjunktiv, temporal relations, aspectual lexical choices in a new, meaningful example.",
      },
      {
        id: "de.c1.control-complex-time-and-viewpoint.r2",
        outcome:
          "Use the chapter language to move cleanly among narration, report, inference, and reflection.",
        focus: [
          "Use the chapter language to move cleanly among narration, report, inference, and reflection.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to move cleanly among narration, report, inference, and reflection. in a new, meaningful example.",
      },
      {
        id: "de.c1.control-complex-time-and-viewpoint.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Forcing English tense distinctions onto German."],
    practices: [
      {
        id: "de.c1.control-complex-time-and-viewpoint.practice-1",
        index: 1,
        requirementIds: ["de.c1.control-complex-time-and-viewpoint.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c1.control-complex-time-and-viewpoint.practice-2",
        index: 2,
        requirementIds: ["de.c1.control-complex-time-and-viewpoint.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c1.control-complex-time-and-viewpoint.practice-3",
        index: 3,
        requirementIds: ["de.c1.control-complex-time-and-viewpoint.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c1.control-complex-time-and-viewpoint.practice-4",
        index: 4,
        requirementIds: [
          "de.c1.control-complex-time-and-viewpoint.r1",
          "de.c1.control-complex-time-and-viewpoint.r2",
          "de.c1.control-complex-time-and-viewpoint.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.c1.manage-long-sentence-architecture",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 5,
    levelLabel: "Advanced 1",
    cefr: "C1",
    title: "Manage long sentence architecture",
    outcome: "Keep the listener oriented through complex syntax.",
    familyId: null,
    requirements: [
      {
        id: "de.c1.manage-long-sentence-architecture.r1",
        outcome:
          "Sentence brackets, clause order, anticipatory correlates, planned extraposition, punctuation/prosody",
        focus: [
          "Sentence brackets, clause order, anticipatory correlates, planned extraposition, punctuation/prosody",
        ],
        acceptableEvidence:
          "The learner understands or produces sentence brackets, clause order, anticipatory correlates, planned extraposition, punctuation/prosody in a new, meaningful example.",
      },
      {
        id: "de.c1.manage-long-sentence-architecture.r2",
        outcome:
          "Use the chapter language to keep the listener oriented through complex syntax.",
        focus: [
          "Use the chapter language to keep the listener oriented through complex syntax.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to keep the listener oriented through complex syntax. in a new, meaningful example.",
      },
      {
        id: "de.c1.manage-long-sentence-architecture.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Maximum clause density."],
    practices: [
      {
        id: "de.c1.manage-long-sentence-architecture.practice-1",
        index: 1,
        requirementIds: ["de.c1.manage-long-sentence-architecture.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c1.manage-long-sentence-architecture.practice-2",
        index: 2,
        requirementIds: ["de.c1.manage-long-sentence-architecture.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c1.manage-long-sentence-architecture.practice-3",
        index: 3,
        requirementIds: ["de.c1.manage-long-sentence-architecture.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c1.manage-long-sentence-architecture.practice-4",
        index: 4,
        requirementIds: [
          "de.c1.manage-long-sentence-architecture.r1",
          "de.c1.manage-long-sentence-architecture.r2",
          "de.c1.manage-long-sentence-architecture.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.c1.compress-and-unpack-information",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 5,
    levelLabel: "Advanced 1",
    cefr: "C1",
    title: "Compress and unpack information",
    outcome: "Move between nominal density and clear verbal explanation.",
    familyId: null,
    requirements: [
      {
        id: "de.c1.compress-and-unpack-information.r1",
        outcome:
          "Word formation, compounds, nominalization, participial attributes, paraphrase",
        focus: [
          "Word formation, compounds, nominalization, participial attributes, paraphrase",
        ],
        acceptableEvidence:
          "The learner understands or produces word formation, compounds, nominalization, participial attributes, paraphrase in a new, meaningful example.",
      },
      {
        id: "de.c1.compress-and-unpack-information.r2",
        outcome:
          "Use the chapter language to move between nominal density and clear verbal explanation.",
        focus: [
          "Use the chapter language to move between nominal density and clear verbal explanation.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to move between nominal density and clear verbal explanation. in a new, meaningful example.",
      },
      {
        id: "de.c1.compress-and-unpack-information.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Unreadable compounds or bureaucratic style."],
    practices: [
      {
        id: "de.c1.compress-and-unpack-information.practice-1",
        index: 1,
        requirementIds: ["de.c1.compress-and-unpack-information.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c1.compress-and-unpack-information.practice-2",
        index: 2,
        requirementIds: ["de.c1.compress-and-unpack-information.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c1.compress-and-unpack-information.practice-3",
        index: 3,
        requirementIds: ["de.c1.compress-and-unpack-information.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c1.compress-and-unpack-information.practice-4",
        index: 4,
        requirementIds: [
          "de.c1.compress-and-unpack-information.r1",
          "de.c1.compress-and-unpack-information.r2",
          "de.c1.compress-and-unpack-information.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.c1.control-reference-and-cohesion",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 5,
    levelLabel: "Advanced 1",
    cefr: "C1",
    title: "Control reference and cohesion",
    outcome: "Maintain exact links across a developed explanation.",
    familyId: null,
    requirements: [
      {
        id: "de.c1.control-reference-and-cohesion.r1",
        outcome:
          "Pronominal adverbs, relative clauses, demonstrative reference, ellipsis, lexical chains",
        focus: [
          "Pronominal adverbs, relative clauses, demonstrative reference, ellipsis, lexical chains",
        ],
        acceptableEvidence:
          "The learner understands or produces pronominal adverbs, relative clauses, demonstrative reference, ellipsis, lexical chains in a new, meaningful example.",
      },
      {
        id: "de.c1.control-reference-and-cohesion.r2",
        outcome:
          "Use the chapter language to maintain exact links across a developed explanation.",
        focus: [
          "Use the chapter language to maintain exact links across a developed explanation.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to maintain exact links across a developed explanation. in a new, meaningful example.",
      },
      {
        id: "de.c1.control-reference-and-cohesion.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Repetition avoidance at the cost of clarity."],
    practices: [
      {
        id: "de.c1.control-reference-and-cohesion.practice-1",
        index: 1,
        requirementIds: [
          "de.c1.control-reference-and-cohesion.r1",
          "de.c1.control-reference-and-cohesion.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c1.control-reference-and-cohesion.practice-2",
        index: 2,
        requirementIds: ["de.c1.control-reference-and-cohesion.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c1.control-reference-and-cohesion.practice-3",
        index: 3,
        requirementIds: [
          "de.c1.control-reference-and-cohesion.r1",
          "de.c1.control-reference-and-cohesion.r2",
          "de.c1.control-reference-and-cohesion.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.c1.navigate-professional-register",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 5,
    levelLabel: "Advanced 1",
    cefr: "C1",
    title: "Navigate professional register",
    outcome: "Make proposals, disagree, and set boundaries tactfully.",
    familyId: null,
    requirements: [
      {
        id: "de.c1.navigate-professional-register.r1",
        outcome:
          "Modality, indirectness, particles, institutional collocations, spoken/written differences",
        focus: [
          "Modality, indirectness, particles, institutional collocations, spoken/written differences",
        ],
        acceptableEvidence:
          "The learner understands or produces modality, indirectness, particles, institutional collocations, spoken/written differences in a new, meaningful example.",
      },
      {
        id: "de.c1.navigate-professional-register.r2",
        outcome:
          "Use the chapter language to make proposals, disagree, and set boundaries tactfully.",
        focus: [
          "Use the chapter language to make proposals, disagree, and set boundaries tactfully.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to make proposals, disagree, and set boundaries tactfully. in a new, meaningful example.",
      },
      {
        id: "de.c1.navigate-professional-register.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Formulaic stiffness."],
    practices: [
      {
        id: "de.c1.navigate-professional-register.practice-1",
        index: 1,
        requirementIds: [
          "de.c1.navigate-professional-register.r1",
          "de.c1.navigate-professional-register.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c1.navigate-professional-register.practice-2",
        index: 2,
        requirementIds: ["de.c1.navigate-professional-register.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c1.navigate-professional-register.practice-3",
        index: 3,
        requirementIds: [
          "de.c1.navigate-professional-register.r1",
          "de.c1.navigate-professional-register.r2",
          "de.c1.navigate-professional-register.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.c1.interpret-implied-stance",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 5,
    levelLabel: "Advanced 1",
    cefr: "C1",
    title: "Interpret implied stance",
    outcome: "Follow irony, understatement, particles, and indirect criticism.",
    familyId: null,
    requirements: [
      {
        id: "de.c1.interpret-implied-stance.r1",
        outcome:
          "Prosody, modal particles, context, phraseology, shared knowledge",
        focus: [
          "Prosody, modal particles, context, phraseology, shared knowledge",
        ],
        acceptableEvidence:
          "The learner understands or produces prosody, modal particles, context, phraseology, shared knowledge in a new, meaningful example.",
      },
      {
        id: "de.c1.interpret-implied-stance.r2",
        outcome:
          "Use the chapter language to follow irony, understatement, particles, and indirect criticism.",
        focus: [
          "Use the chapter language to follow irony, understatement, particles, and indirect criticism.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to follow irony, understatement, particles, and indirect criticism. in a new, meaningful example.",
      },
      {
        id: "de.c1.interpret-implied-stance.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["National communication stereotypes."],
    practices: [
      {
        id: "de.c1.interpret-implied-stance.practice-1",
        index: 1,
        requirementIds: ["de.c1.interpret-implied-stance.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c1.interpret-implied-stance.practice-2",
        index: 2,
        requirementIds: ["de.c1.interpret-implied-stance.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c1.interpret-implied-stance.practice-3",
        index: 3,
        requirementIds: ["de.c1.interpret-implied-stance.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c1.interpret-implied-stance.practice-4",
        index: 4,
        requirementIds: [
          "de.c1.interpret-implied-stance.r1",
          "de.c1.interpret-implied-stance.r2",
          "de.c1.interpret-implied-stance.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.c1.build-collocational-precision",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 5,
    levelLabel: "Advanced 1",
    cefr: "C1",
    title: "Build collocational precision",
    outcome:
      "Select verbs, cases, prepositions, and compounds that fit naturally.",
    familyId: null,
    requirements: [
      {
        id: "de.c1.build-collocational-precision.r1",
        outcome:
          "Government, collocations, derivation, connotation, false friends",
        focus: [
          "Government, collocations, derivation, connotation, false friends",
        ],
        acceptableEvidence:
          "The learner understands or produces government, collocations, derivation, connotation, false friends in a new, meaningful example.",
      },
      {
        id: "de.c1.build-collocational-precision.r2",
        outcome:
          "Use the chapter language to select verbs, cases, prepositions, and compounds that fit naturally.",
        focus: [
          "Use the chapter language to select verbs, cases, prepositions, and compounds that fit naturally.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to select verbs, cases, prepositions, and compounds that fit naturally. in a new, meaningful example.",
      },
      {
        id: "de.c1.build-collocational-precision.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Rare synonym collecting."],
    practices: [
      {
        id: "de.c1.build-collocational-precision.practice-1",
        index: 1,
        requirementIds: ["de.c1.build-collocational-precision.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c1.build-collocational-precision.practice-2",
        index: 2,
        requirementIds: ["de.c1.build-collocational-precision.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c1.build-collocational-precision.practice-3",
        index: 3,
        requirementIds: ["de.c1.build-collocational-precision.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c1.build-collocational-precision.practice-4",
        index: 4,
        requirementIds: [
          "de.c1.build-collocational-precision.r1",
          "de.c1.build-collocational-precision.r2",
          "de.c1.build-collocational-precision.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.c1.read-marked-formal-syntax",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 5,
    levelLabel: "Advanced 1",
    cefr: "C1",
    title: "Read marked formal syntax",
    outcome:
      "Understand constructions common in academic, legal, and literary texts.",
    familyId: null,
    requirements: [
      {
        id: "de.c1.read-marked-formal-syntax.r1",
        outcome:
          "Extended attributes, Ersatzinfinitiv, dense passive/nominal forms mainly receptively",
        focus: [
          "Extended attributes, Ersatzinfinitiv, dense passive/nominal forms mainly receptively",
        ],
        acceptableEvidence:
          "The learner understands or produces extended attributes, ersatzinfinitiv, dense passive/nominal forms mainly receptively in a new, meaningful example.",
      },
      {
        id: "de.c1.read-marked-formal-syntax.r2",
        outcome:
          "Use the chapter language to understand constructions common in academic, legal, and literary texts.",
        focus: [
          "Use the chapter language to understand constructions common in academic, legal, and literary texts.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to understand constructions common in academic, legal, and literary texts. in a new, meaningful example.",
      },
      {
        id: "de.c1.read-marked-formal-syntax.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Reproducing them in ordinary speech."],
    practices: [
      {
        id: "de.c1.read-marked-formal-syntax.practice-1",
        index: 1,
        requirementIds: [
          "de.c1.read-marked-formal-syntax.r1",
          "de.c1.read-marked-formal-syntax.r2",
          "de.c1.read-marked-formal-syntax.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c1.read-marked-formal-syntax.practice-2",
        index: 2,
        requirementIds: [
          "de.c1.read-marked-formal-syntax.r1",
          "de.c1.read-marked-formal-syntax.r2",
          "de.c1.read-marked-formal-syntax.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.c1.precise-verbal-complements",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 5,
    levelLabel: "Advanced 1",
    cefr: "C1",
    title: "Precise verbal complements",
    outcome: "Choose the cases and constructions required by useful verbs.",
    familyId: null,
    requirements: [
      {
        id: "de.c1.precise-verbal-complements.r1",
        outcome:
          "Case and preposition government, infinitive complements, and high-frequency collocational contrasts",
        focus: [
          "Case and preposition government, infinitive complements, and high-frequency collocational contrasts",
        ],
        acceptableEvidence:
          "The learner understands or produces case and preposition government, infinitive complements, and high-frequency collocational contrasts in a new, meaningful example.",
      },
      {
        id: "de.c1.precise-verbal-complements.r2",
        outcome:
          "Use the chapter language to choose the cases and constructions required by useful verbs.",
        focus: [
          "Use the chapter language to choose the cases and constructions required by useful verbs.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to choose the cases and constructions required by useful verbs. in a new, meaningful example.",
      },
      {
        id: "de.c1.precise-verbal-complements.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Rare government patterns with no real use."],
    practices: [
      {
        id: "de.c1.precise-verbal-complements.practice-1",
        index: 1,
        requirementIds: [
          "de.c1.precise-verbal-complements.r1",
          "de.c1.precise-verbal-complements.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c1.precise-verbal-complements.practice-2",
        index: 2,
        requirementIds: ["de.c1.precise-verbal-complements.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c1.precise-verbal-complements.practice-3",
        index: 3,
        requirementIds: [
          "de.c1.precise-verbal-complements.r1",
          "de.c1.precise-verbal-complements.r2",
          "de.c1.precise-verbal-complements.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.c2.speak-with-exact-social-intent",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 6,
    levelLabel: "Advanced 2",
    cefr: "C2",
    title: "Speak with exact social intent",
    outcome:
      "Make warmth, distance, irony, firmness, and tact land as intended.",
    familyId: null,
    requirements: [
      {
        id: "de.c2.speak-with-exact-social-intent.r1",
        outcome:
          "Prosody, particles, address, modality, indirectness, register",
        focus: [
          "Prosody, particles, address, modality, indirectness, register",
        ],
        acceptableEvidence:
          "The learner understands or produces prosody, particles, address, modality, indirectness, register in a new, meaningful example.",
      },
      {
        id: "de.c2.speak-with-exact-social-intent.r2",
        outcome:
          "Use the chapter language to make warmth, distance, irony, firmness, and tact land as intended.",
        focus: [
          "Use the chapter language to make warmth, distance, irony, firmness, and tact land as intended.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to make warmth, distance, irony, firmness, and tact land as intended. in a new, meaningful example.",
      },
      {
        id: "de.c2.speak-with-exact-social-intent.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["One idealized “native” directness."],
    practices: [
      {
        id: "de.c2.speak-with-exact-social-intent.practice-1",
        index: 1,
        requirementIds: ["de.c2.speak-with-exact-social-intent.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c2.speak-with-exact-social-intent.practice-2",
        index: 2,
        requirementIds: ["de.c2.speak-with-exact-social-intent.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c2.speak-with-exact-social-intent.practice-3",
        index: 3,
        requirementIds: ["de.c2.speak-with-exact-social-intent.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c2.speak-with-exact-social-intent.practice-4",
        index: 4,
        requirementIds: [
          "de.c2.speak-with-exact-social-intent.r1",
          "de.c2.speak-with-exact-social-intent.r2",
          "de.c2.speak-with-exact-social-intent.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.c2.reframe-instantly",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 6,
    levelLabel: "Advanced 2",
    cefr: "C2",
    title: "Reframe instantly",
    outcome: "Restate an idea for different expertise and ages.",
    familyId: null,
    requirements: [
      {
        id: "de.c2.reframe-instantly.r1",
        outcome:
          "Recasting, definition, examples, compound unpacking, compression",
        focus: [
          "Recasting, definition, examples, compound unpacking, compression",
        ],
        acceptableEvidence:
          "The learner understands or produces recasting, definition, examples, compound unpacking, compression in a new, meaningful example.",
      },
      {
        id: "de.c2.reframe-instantly.r2",
        outcome:
          "Use the chapter language to restate an idea for different expertise and ages.",
        focus: [
          "Use the chapter language to restate an idea for different expertise and ages.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to restate an idea for different expertise and ages. in a new, meaningful example.",
      },
      {
        id: "de.c2.reframe-instantly.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Showing syntactic range for itself."],
    practices: [
      {
        id: "de.c2.reframe-instantly.practice-1",
        index: 1,
        requirementIds: ["de.c2.reframe-instantly.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c2.reframe-instantly.practice-2",
        index: 2,
        requirementIds: ["de.c2.reframe-instantly.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c2.reframe-instantly.practice-3",
        index: 3,
        requirementIds: ["de.c2.reframe-instantly.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c2.reframe-instantly.practice-4",
        index: 4,
        requirementIds: [
          "de.c2.reframe-instantly.r1",
          "de.c2.reframe-instantly.r2",
          "de.c2.reframe-instantly.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.c2.sustain-complex-argument",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 6,
    levelLabel: "Advanced 2",
    cefr: "C2",
    title: "Sustain complex argument",
    outcome: "Develop and revise a position under live pressure.",
    familyId: null,
    requirements: [
      {
        id: "de.c2.sustain-complex-argument.r1",
        outcome:
          "Cohesion, counterargument, source stance, interruption, synthesis",
        focus: [
          "Cohesion, counterargument, source stance, interruption, synthesis",
        ],
        acceptableEvidence:
          "The learner understands or produces cohesion, counterargument, source stance, interruption, synthesis in a new, meaningful example.",
      },
      {
        id: "de.c2.sustain-complex-argument.r2",
        outcome:
          "Use the chapter language to develop and revise a position under live pressure.",
        focus: [
          "Use the chapter language to develop and revise a position under live pressure.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to develop and revise a position under live pressure. in a new, meaningful example.",
      },
      {
        id: "de.c2.sustain-complex-argument.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Memorized debate formulas."],
    practices: [
      {
        id: "de.c2.sustain-complex-argument.practice-1",
        index: 1,
        requirementIds: ["de.c2.sustain-complex-argument.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c2.sustain-complex-argument.practice-2",
        index: 2,
        requirementIds: ["de.c2.sustain-complex-argument.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c2.sustain-complex-argument.practice-3",
        index: 3,
        requirementIds: ["de.c2.sustain-complex-argument.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c2.sustain-complex-argument.practice-4",
        index: 4,
        requirementIds: [
          "de.c2.sustain-complex-argument.r1",
          "de.c2.sustain-complex-argument.r2",
          "de.c2.sustain-complex-argument.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.c2.control-ambiguity-and-emphasis",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 6,
    levelLabel: "Advanced 2",
    cefr: "C2",
    title: "Control ambiguity and emphasis",
    outcome: "Use or remove ambiguity deliberately.",
    familyId: null,
    requirements: [
      {
        id: "de.c2.control-ambiguity-and-emphasis.r1",
        outcome:
          "Scope, word order, stress, particles, reference, ellipsis, compounds",
        focus: [
          "Scope, word order, stress, particles, reference, ellipsis, compounds",
        ],
        acceptableEvidence:
          "The learner understands or produces scope, word order, stress, particles, reference, ellipsis, compounds in a new, meaningful example.",
      },
      {
        id: "de.c2.control-ambiguity-and-emphasis.r2",
        outcome:
          "Use the chapter language to use or remove ambiguity deliberately.",
        focus: [
          "Use the chapter language to use or remove ambiguity deliberately.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to use or remove ambiguity deliberately. in a new, meaningful example.",
      },
      {
        id: "de.c2.control-ambiguity-and-emphasis.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Abstract analysis without communicative payoff."],
    practices: [
      {
        id: "de.c2.control-ambiguity-and-emphasis.practice-1",
        index: 1,
        requirementIds: [
          "de.c2.control-ambiguity-and-emphasis.r1",
          "de.c2.control-ambiguity-and-emphasis.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c2.control-ambiguity-and-emphasis.practice-2",
        index: 2,
        requirementIds: ["de.c2.control-ambiguity-and-emphasis.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c2.control-ambiguity-and-emphasis.practice-3",
        index: 3,
        requirementIds: [
          "de.c2.control-ambiguity-and-emphasis.r1",
          "de.c2.control-ambiguity-and-emphasis.r2",
          "de.c2.control-ambiguity-and-emphasis.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.c2.mediate-difficult-exchanges",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 6,
    levelLabel: "Advanced 2",
    cefr: "C2",
    title: "Mediate difficult exchanges",
    outcome: "Preserve meaning, stance, and relationships across registers.",
    familyId: null,
    requirements: [
      {
        id: "de.c2.mediate-difficult-exchanges.r1",
        outcome:
          "Neutral paraphrase, tactful repair, register matching, concise summary",
        focus: [
          "Neutral paraphrase, tactful repair, register matching, concise summary",
        ],
        acceptableEvidence:
          "The learner understands or produces neutral paraphrase, tactful repair, register matching, concise summary in a new, meaningful example.",
      },
      {
        id: "de.c2.mediate-difficult-exchanges.r2",
        outcome:
          "Use the chapter language to preserve meaning, stance, and relationships across registers.",
        focus: [
          "Use the chapter language to preserve meaning, stance, and relationships across registers.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to preserve meaning, stance, and relationships across registers. in a new, meaningful example.",
      },
      {
        id: "de.c2.mediate-difficult-exchanges.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Literal translation as mediation."],
    practices: [
      {
        id: "de.c2.mediate-difficult-exchanges.practice-1",
        index: 1,
        requirementIds: ["de.c2.mediate-difficult-exchanges.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c2.mediate-difficult-exchanges.practice-2",
        index: 2,
        requirementIds: ["de.c2.mediate-difficult-exchanges.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c2.mediate-difficult-exchanges.practice-3",
        index: 3,
        requirementIds: ["de.c2.mediate-difficult-exchanges.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c2.mediate-difficult-exchanges.practice-4",
        index: 4,
        requirementIds: [
          "de.c2.mediate-difficult-exchanges.r1",
          "de.c2.mediate-difficult-exchanges.r2",
          "de.c2.mediate-difficult-exchanges.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.c2.command-idiom-and-collocation",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 6,
    levelLabel: "Advanced 2",
    cefr: "C2",
    title: "Command idiom and collocation",
    outcome: "Use conventional phrasing with accurate social marking.",
    familyId: null,
    requirements: [
      {
        id: "de.c2.command-idiom-and-collocation.r1",
        outcome:
          "Idioms, collocations, particles, generational use, connotation",
        focus: [
          "Idioms, collocations, particles, generational use, connotation",
        ],
        acceptableEvidence:
          "The learner understands or produces idioms, collocations, particles, generational use, connotation in a new, meaningful example.",
      },
      {
        id: "de.c2.command-idiom-and-collocation.r2",
        outcome:
          "Use the chapter language to use conventional phrasing with accurate social marking.",
        focus: [
          "Use the chapter language to use conventional phrasing with accurate social marking.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to use conventional phrasing with accurate social marking. in a new, meaningful example.",
      },
      {
        id: "de.c2.command-idiom-and-collocation.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Rare idiom quotas."],
    practices: [
      {
        id: "de.c2.command-idiom-and-collocation.practice-1",
        index: 1,
        requirementIds: ["de.c2.command-idiom-and-collocation.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c2.command-idiom-and-collocation.practice-2",
        index: 2,
        requirementIds: ["de.c2.command-idiom-and-collocation.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c2.command-idiom-and-collocation.practice-3",
        index: 3,
        requirementIds: ["de.c2.command-idiom-and-collocation.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c2.command-idiom-and-collocation.practice-4",
        index: 4,
        requirementIds: [
          "de.c2.command-idiom-and-collocation.r1",
          "de.c2.command-idiom-and-collocation.r2",
          "de.c2.command-idiom-and-collocation.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.c2.follow-fast-layered-conversation",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 6,
    levelLabel: "Advanced 2",
    cefr: "C2",
    title: "Follow fast, layered conversation",
    outcome: "Track overlap, reductions, humor, and implicit reference.",
    familyId: null,
    requirements: [
      {
        id: "de.c2.follow-fast-layered-conversation.r1",
        outcome:
          "Connected speech, turn cues, inference, repair, register adaptation",
        focus: [
          "Connected speech, turn cues, inference, repair, register adaptation",
        ],
        acceptableEvidence:
          "The learner understands or produces connected speech, turn cues, inference, repair, register adaptation in a new, meaningful example.",
      },
      {
        id: "de.c2.follow-fast-layered-conversation.r2",
        outcome:
          "Use the chapter language to track overlap, reductions, humor, and implicit reference.",
        focus: [
          "Use the chapter language to track overlap, reductions, humor, and implicit reference.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to track overlap, reductions, humor, and implicit reference. in a new, meaningful example.",
      },
      {
        id: "de.c2.follow-fast-layered-conversation.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Requiring productive command of every dialect."],
    practices: [
      {
        id: "de.c2.follow-fast-layered-conversation.practice-1",
        index: 1,
        requirementIds: ["de.c2.follow-fast-layered-conversation.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c2.follow-fast-layered-conversation.practice-2",
        index: 2,
        requirementIds: ["de.c2.follow-fast-layered-conversation.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c2.follow-fast-layered-conversation.practice-3",
        index: 3,
        requirementIds: ["de.c2.follow-fast-layered-conversation.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c2.follow-fast-layered-conversation.practice-4",
        index: 4,
        requirementIds: [
          "de.c2.follow-fast-layered-conversation.r1",
          "de.c2.follow-fast-layered-conversation.r2",
          "de.c2.follow-fast-layered-conversation.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.c2.edit-yourself-in-real-time",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 6,
    levelLabel: "Advanced 2",
    cefr: "C2",
    title: "Edit yourself in real time",
    outcome:
      "Repair subtle case, order, collocation, or register mismatches smoothly.",
    familyId: null,
    requirements: [
      {
        id: "de.c2.edit-yourself-in-real-time.r1",
        outcome: "Self-monitoring and unobtrusive reformulation",
        focus: ["Self-monitoring and unobtrusive reformulation"],
        acceptableEvidence:
          "The learner understands or produces self-monitoring and unobtrusive reformulation in a new, meaningful example.",
      },
      {
        id: "de.c2.edit-yourself-in-real-time.r2",
        outcome:
          "Use the chapter language to repair subtle case, order, collocation, or register mismatches smoothly.",
        focus: [
          "Use the chapter language to repair subtle case, order, collocation, or register mismatches smoothly.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to repair subtle case, order, collocation, or register mismatches smoothly. in a new, meaningful example.",
      },
      {
        id: "de.c2.edit-yourself-in-real-time.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Interrupting harmless variation."],
    practices: [
      {
        id: "de.c2.edit-yourself-in-real-time.practice-1",
        index: 1,
        requirementIds: [
          "de.c2.edit-yourself-in-real-time.r1",
          "de.c2.edit-yourself-in-real-time.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c2.edit-yourself-in-real-time.practice-2",
        index: 2,
        requirementIds: ["de.c2.edit-yourself-in-real-time.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c2.edit-yourself-in-real-time.practice-3",
        index: 3,
        requirementIds: [
          "de.c2.edit-yourself-in-real-time.r1",
          "de.c2.edit-yourself-in-real-time.r2",
          "de.c2.edit-yourself-in-real-time.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.c2.enter-specialist-domains",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 6,
    levelLabel: "Advanced 2",
    cefr: "C2",
    title: "Enter specialist domains",
    outcome: "Use and explain field language without losing the listener.",
    familyId: null,
    requirements: [
      {
        id: "de.c2.enter-specialist-domains.r1",
        outcome:
          "Terminology, compounds, definition, qualification, genre conventions",
        focus: [
          "Terminology, compounds, definition, qualification, genre conventions",
        ],
        acceptableEvidence:
          "The learner understands or produces terminology, compounds, definition, qualification, genre conventions in a new, meaningful example.",
      },
      {
        id: "de.c2.enter-specialist-domains.r2",
        outcome:
          "Use the chapter language to use and explain field language without losing the listener.",
        focus: [
          "Use the chapter language to use and explain field language without losing the listener.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to use and explain field language without losing the listener. in a new, meaningful example.",
      },
      {
        id: "de.c2.enter-specialist-domains.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Universal specialist vocabulary."],
    practices: [
      {
        id: "de.c2.enter-specialist-domains.practice-1",
        index: 1,
        requirementIds: [
          "de.c2.enter-specialist-domains.r1",
          "de.c2.enter-specialist-domains.r3",
        ],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c2.enter-specialist-domains.practice-2",
        index: 2,
        requirementIds: ["de.c2.enter-specialist-domains.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c2.enter-specialist-domains.practice-3",
        index: 3,
        requirementIds: [
          "de.c2.enter-specialist-domains.r1",
          "de.c2.enter-specialist-domains.r2",
          "de.c2.enter-specialist-domains.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
  {
    id: "de.c2.develop-a-personal-german-voice",
    version: "2026-09-15.1",
    kind: "chapter",
    languageCode: "de",
    languageName: "German",
    levelId: 6,
    levelLabel: "Advanced 2",
    cefr: "C2",
    title: "Develop a personal German voice",
    outcome: "Make precise, context-aware choices that remain one's own.",
    familyId: null,
    requirements: [
      {
        id: "de.c2.develop-a-personal-german-voice.r1",
        outcome:
          "Stable register range, rhythm, humor, rhetorical preference, standard-language register control",
        focus: [
          "Stable register range, rhythm, humor, rhetorical preference, standard-language register control",
        ],
        acceptableEvidence:
          "The learner understands or produces stable register range, rhythm, humor, rhetorical preference, standard-language register control in a new, meaningful example.",
      },
      {
        id: "de.c2.develop-a-personal-german-voice.r2",
        outcome:
          "Use the chapter language to make precise, context-aware choices that remain one's own.",
        focus: [
          "Use the chapter language to make precise, context-aware choices that remain one's own.",
        ],
        acceptableEvidence:
          "The learner understands or produces use the chapter language to make precise, context-aware choices that remain one's own. in a new, meaningful example.",
      },
      {
        id: "de.c2.develop-a-personal-german-voice.r3",
        outcome: "Recognize and repair a common contrast in a fresh example",
        focus: ["Recognize and repair a common contrast in a fresh example"],
        acceptableEvidence:
          "The learner understands or produces recognize and repair a common contrast in a fresh example in a new, meaningful example.",
      },
    ],
    exclude: ["Passing as native as mastery."],
    practices: [
      {
        id: "de.c2.develop-a-personal-german-voice.practice-1",
        index: 1,
        requirementIds: ["de.c2.develop-a-personal-german-voice.r1"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c2.develop-a-personal-german-voice.practice-2",
        index: 2,
        requirementIds: ["de.c2.develop-a-personal-german-voice.r2"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c2.develop-a-personal-german-voice.practice-3",
        index: 3,
        requirementIds: ["de.c2.develop-a-personal-german-voice.r3"],
        transferBrief:
          "Use a new practical situation and require retrieval rather than repetition.",
      },
      {
        id: "de.c2.develop-a-personal-german-voice.practice-4",
        index: 4,
        requirementIds: [
          "de.c2.develop-a-personal-german-voice.r1",
          "de.c2.develop-a-personal-german-voice.r2",
          "de.c2.develop-a-personal-german-voice.r3",
        ],
        transferBrief:
          "Use fresh situations, vocabulary, and response directions; the final practice integrates the complete chapter.",
      },
    ],
  },
] as const satisfies readonly GuidedLearningTopicSeed[];

type RequirementAuthoring = {
  examples: Array<{ target: string; english: string }>;
  commonErrors: string[];
};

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
    const prerequisites = previousTopic?.languageCode === topic.languageCode
      ? previousTopic.requirements.slice(-2).map((requirement) => requirement.id)
      : [];
    const resolved = resolveGuidedLearningTopicEvidence({
      ...topic,
      version: "2026-09-16.1",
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
      topic.languageCode === languageCode && topic.levelId <= maximumLevel,
  );
}
