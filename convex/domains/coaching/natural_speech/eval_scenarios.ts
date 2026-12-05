/**
 * Scripted learner sides for the naturalness eval. The learner turns are fixed; L2's replies are
 * generated live and fed back as history, so later turns test the voice after it has warmed up.
 * Several turns invite a minimal reply ("chi??", "cosa?", one emoji) to see whether L2 ever sends one.
 */
export type NaturalnessScenario = {
  id: string;
  language: "it" | "de" | "es" | "fr";
  learnerTurns: string[];
};

export const NATURALNESS_SCENARIOS: NaturalnessScenario[] = [
  {
    id: "after-work",
    language: "it",
    learnerTurns: [
      "ciao! finalmente finito di lavorare",
      "sì finalmente. il mio capo voleva tutto per ieri lol",
      "stasera vado a ballare salsa",
      "è un posto nuovo, un po' di ansia perché non conosco nessuno",
      "ahah forse. tu balli?",
    ],
  },
  {
    id: "gossip",
    language: "it",
    learnerTurns: [
      "indovina chi ho visto oggi al supermercato",
      "il mio ex! con la sua nuova ragazza",
      "lei era tipo... molto elegante per un supermercato ahah",
      "boh",
      "vabbè niente, cambiamo argomento",
    ],
  },
  {
    id: "odd-and-emoji",
    language: "it",
    learnerTurns: [
      "ho mangiato quattro cornetti stamattina",
      "🙃",
      "no è che ero nervosa per l'esame",
      "è andato bene credo!",
      "ok devo andare, ciao!",
    ],
  },
  {
    id: "opinion",
    language: "it",
    learnerTurns: [
      "secondo te è meglio vivere a roma o a milano?",
      "io preferisco milano, è più organizzata",
      "ma roma è troppo caotica",
      "ahah ok ok, hai vinto",
    ],
  },
  {
    id: "mixing",
    language: "it",
    learnerTurns: [
      "oggi very tired",
      "lavoro tutto il day, meeting meeting meeting",
      "sì, e domani ho un presentation importante",
      "un po' scared honestly",
    ],
  },
  {
    id: "gossip-de",
    language: "de",
    learnerTurns: [
      "rate mal, wen ich heute im Supermarkt gesehen habe",
      "meinen Ex! mit seiner neuen Freundin",
      "keine Ahnung",
      "egal, anderes Thema",
    ],
  },
  {
    id: "after-work-es",
    language: "es",
    learnerTurns: [
      "por fin terminé de trabajar",
      "mi jefe quería todo para ayer jaja",
      "esta noche voy a bailar salsa",
      "es un sitio nuevo, un poco nervioso porque no conozco a nadie",
    ],
  },
];
