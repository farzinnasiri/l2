import type { LanguageCode } from "@/domains/learning-profile/languages";

/**
 * Chrome phrases that switch into the learner's target language as their level
 * climbs, so the interface acquires the language alongside them.
 *
 * This is deliberately NOT internationalization. The UI locale stays English;
 * what changes is that selected labels appear in the language being learned.
 * The app supports four languages today (it/de/es/fr). Every phrase must cover
 * every supported language; adding a language deliberately creates type and
 * test failures until its chrome translations are supplied. Runtime still
 * falls back to English for malformed persisted inputs.
 *
 * ## Policy: what is eligible
 *
 * Apply these in order; the first match decides. Only text matching none of
 * the exclusions, at the bottom, is eligible.
 *
 * 1. Product name, brand terms, CEFR codes, the target-language name itself
 *    ("Italian", "L2", "A2/B1") — reference facts, not vocabulary.
 * 2. Primary actions (button verbs: Add, Retry, Swap, Save) — comprehension
 *    of an action must never be gated behind level.
 * 3. Native form controls — input placeholders, select options, `title`
 *    tooltips — can't attach language assistance cleanly, and legibility while
 *    typing matters most.
 * 4. Navigation/tab/filter controls used to scan and pick — bottom dock, page
 *    tabs (For You/My Imports/Reading Lab/Archive/Bookmarks), mode toggles — high-frequency
 *    wayfinding; a misread costs functionality, not just a beat. Feature
 *    names used as entry-point titles (e.g. "Reading Lab", "Roleplay") fall
 *    in this bucket too, even where they double as a card title rather than
 *    a tab — their whole job is instant recognition.
 * 5. Transient system feedback — toasts, error states — gone before passive
 *    English assistance is useful; confusion right after an action
 *    reads as something went wrong.
 * 6. Text generated from open-ended data (reading titles and topics) or an
 *    unbounded/growing source list. A manually maintained registry can't translate
 *    `${unread.title}`, and a fixed list silently rots as new variants ship
 *    in English only. Bounded, fully-authored variants such as Home greetings
 *    are eligible because coverage is enforced with their owning registry.
 * 7. Default: static structural chrome not caught above — section headers,
 *    card captions (as opposed to the card's own title, see rule 4), status
 *    badges, secondary captions/subtitles, small enumerable empty-state
 *    variants. This is the actual target zone.
 *
 * `minLevel` is the proficiency level (1-6) at which a given phrase may
 * start swapping; roughly: single obvious words ~2-3, short phrases/status
 * words ~3-4, full sentences ~4-5 (more vocabulary needed to parse them
 * unaided).
 */
export type AdaptivePhrase = {
  en: string;
  minLevel: 1 | 2 | 3 | 4 | 5 | 6;
  translations: Record<LanguageCode, string>;
};

export const ADAPTIVE_COPY = {
  // --- Home: today's activities ---
  "plan.anytime": {
    en: "Anytime",
    minLevel: 2,
    translations: {
      it: "Quando vuoi",
      de: "Jederzeit",
      es: "Cuando quieras",
      fr: "Quand tu veux",
    },
  },
  "plan.today": {
    en: "Today's Activities",
    minLevel: 3,
    translations: {
      it: "Le attività di oggi",
      de: "Die Aktivitäten von heute",
      es: "Las actividades de hoy",
      fr: "Les activités du jour",
    },
  },
  "plan.optional": {
    en: "Optional",
    minLevel: 3,
    translations: {
      it: "Facoltativo",
      de: "Optional",
      es: "Opcional",
      fr: "Facultatif",
    },
  },

  // --- Home: language level ---
  "level.title": {
    en: "Language Level",
    minLevel: 3,
    translations: {
      it: "Livello linguistico",
      de: "Sprachniveau",
      es: "Nivel de idioma",
      fr: "Niveau de langue",
    },
  },
  "level.current": {
    en: "Current",
    minLevel: 2,
    translations: {
      it: "Adesso",
      de: "Aktuell",
      es: "Actual",
      fr: "Actuel",
    },
  },
  "level.checkpoint": {
    en: "Checkpoint",
    minLevel: 3,
    translations: {
      it: "Traguardo",
      de: "Etappenziel",
      es: "Meta",
      fr: "Étape",
    },
  },
  "level.exam": {
    en: "Exam",
    minLevel: 2,
    translations: {
      it: "Esame",
      de: "Prüfung",
      es: "Examen",
      fr: "Examen",
    },
  },
  "level.next": {
    en: "Next achievement",
    minLevel: 4,
    translations: {
      it: "Prossimo traguardo",
      de: "Nächstes Ziel",
      es: "Próximo logro",
      fr: "Prochain objectif",
    },
  },
  "level.assessmentLocked": {
    en: "Assessment locked",
    minLevel: 4,
    translations: {
      it: "Valutazione bloccata",
      de: "Prüfung gesperrt",
      es: "Evaluación bloqueada",
      fr: "Évaluation verrouillée",
    },
  },
  "level.assessmentReady": {
    en: "Assessment ready",
    minLevel: 4,
    translations: {
      it: "Valutazione pronta",
      de: "Prüfung bereit",
      es: "Evaluación lista",
      fr: "Évaluation prête",
    },
  },
  "level.complete": {
    en: "Level complete",
    minLevel: 4,
    translations: {
      it: "Livello completato",
      de: "Level abgeschlossen",
      es: "Nivel completado",
      fr: "Niveau terminé",
    },
  },
  "level.met": {
    en: "Met",
    minLevel: 3,
    translations: {
      it: "Raggiunto",
      de: "Erreicht",
      es: "Cumplido",
      fr: "Atteint",
    },
  },
  "level.open": {
    en: "Open",
    minLevel: 3,
    translations: {
      it: "Aperto",
      de: "Offen",
      es: "Abierto",
      fr: "Ouvert",
    },
  },

  // --- Home: consistency panel ---
  "consistency.title": {
    en: "Consistency",
    minLevel: 4,
    translations: {
      it: "Costanza",
      de: "Beständigkeit",
      es: "Constancia",
      fr: "Régularité",
    },
  },
  "consistency.battery": {
    en: "battery",
    minLevel: 2,
    translations: {
      it: "batteria",
      de: "Batterie",
      es: "batería",
      fr: "batterie",
    },
  },
  "consistency.historyTitle": {
    en: "16 weeks of consistency",
    minLevel: 4,
    translations: {
      it: "16 settimane di costanza",
      de: "16 Wochen Beständigkeit",
      es: "16 semanas de constancia",
      fr: "16 semaines de régularité",
    },
  },
  "consistency.historyCaption": {
    en: "Each square reflects meaningful reading, capture, or retrieval activity.",
    minLevel: 5,
    translations: {
      it: "Ogni quadrato riflette un'attività significativa di lettura, cattura o ripasso.",
      de: "Jedes Quadrat steht für eine bedeutsame Lese-, Erfassungs- oder Abrufaktivität.",
      es: "Cada cuadro refleja una actividad significativa de lectura, captura o repaso.",
      fr: "Chaque carré reflète une activité significative de lecture, de capture ou de révision.",
    },
  },

  // --- Home: learning focus ---
  "focus.title": {
    en: "Learning focus",
    minLevel: 3,
    translations: {
      it: "Focus di apprendimento",
      de: "Lernfokus",
      es: "Foco de aprendizaje",
      fr: "Axe d'apprentissage",
    },
  },
  "focus.needsAttention": {
    en: "Needs attention",
    minLevel: 4,
    translations: {
      it: "Richiede attenzione",
      de: "Braucht Aufmerksamkeit",
      es: "Necesita atención",
      fr: "Nécessite de l'attention",
    },
  },
  "focus.recurring": {
    en: "Recurring",
    minLevel: 3,
    translations: {
      it: "Ricorrente",
      de: "Wiederkehrend",
      es: "Recurrente",
      fr: "Récurrent",
    },
  },
  "focus.inFocus": {
    en: "In focus",
    minLevel: 3,
    translations: {
      it: "In evidenza",
      de: "Im Fokus",
      es: "En foco",
      fr: "En observation",
    },
  },
  "focus.emptyTitle": {
    en: "Nothing recurring yet.",
    minLevel: 4,
    translations: {
      it: "Ancora nessuna ricorrenza.",
      de: "Noch nichts Wiederkehrendes.",
      es: "Aún no hay nada recurrente.",
      fr: "Rien de récurrent pour l'instant.",
    },
  },

  // --- Home: inbox ---
  "home.inboxTitle": {
    en: "Inbox",
    minLevel: 2,
    translations: {
      it: "Posta in arrivo",
      de: "Posteingang",
      es: "Bandeja de entrada",
      fr: "Boîte de réception",
    },
  },
  "home.inboxCaughtUp": {
    en: "You're all caught up.",
    minLevel: 3,
    translations: {
      it: "Sei aggiornato con tutto.",
      de: "Du bist auf dem neuesten Stand.",
      es: "Estás al día con todo.",
      fr: "Tu es à jour.",
    },
  },

  // --- Practice hub (card captions only — titles are feature names, see
  // policy rule 4, and never adapt) ---
  "practice.writeReading": {
    en: "Write a reading",
    minLevel: 2,
    translations: {
      it: "Scrivi una lettura",
      de: "Schreib einen Text",
      es: "Escribe una lectura",
      fr: "Écris une lecture",
    },
  },
  "practice.actOutScene": {
    en: "Act out a scene",
    minLevel: 3,
    translations: {
      it: "Metti in scena una situazione",
      de: "Spiel eine Szene",
      es: "Representa una escena",
      fr: "Joue une scène",
    },
  },
  "practice.buildSkill": {
    en: "Build one useful skill",
    minLevel: 3,
    translations: {
      it: "Costruisci un'abilità utile",
      de: "Baue eine nützliche Fähigkeit auf",
      es: "Desarrolla una habilidad útil",
      fr: "Développe une compétence utile",
    },
  },
  "practice.useWords": {
    en: "Use your words",
    minLevel: 2,
    translations: {
      it: "Usa le tue parole",
      de: "Nutze deine Wörter",
      es: "Usa tus palabras",
      fr: "Utilise tes mots",
    },
  },
  "practice.chooseReviewStyle": {
    en: "Choose the review style for this session",
    minLevel: 4,
    translations: {
      it: "Scegli lo stile di ripasso per questa sessione",
      de: "Wähle den Wiederholungsstil für diese Sitzung",
      es: "Elige el estilo de repaso para esta sesión",
      fr: "Choisis le style de révision pour cette session",
    },
  },
  "practice.preparingSession": {
    en: "Preparing your session...",
    minLevel: 2,
    translations: {
      it: "Preparazione della sessione…",
      de: "Sitzung wird vorbereitet…",
      es: "Preparando tu sesión…",
      fr: "Préparation de la session…",
    },
  },
  "practice.noTermsReady": {
    en: "No terms ready",
    minLevel: 3,
    translations: {
      it: "Nessun termine pronto",
      de: "Keine Begriffe bereit",
      es: "Ningún término listo",
      fr: "Aucun terme prêt",
    },
  },
  "practice.libraryEmpty": {
    en: "Library is empty",
    minLevel: 3,
    translations: {
      it: "La libreria è vuota",
      de: "Die Bibliothek ist leer",
      es: "La biblioteca está vacía",
      fr: "La bibliothèque est vide",
    },
  },

  // --- Feed / Read ---
  "feed.subtitle": {
    en: "Your personalized, imported, and Reading Lab readings",
    minLevel: 4,
    translations: {
      it: "Le tue letture personalizzate, importate e di Reading Lab",
      de: "Deine personalisierten, importierten und Reading-Lab-Lektüren",
      es: "Tus lecturas personalizadas, importadas y de Reading Lab",
      fr: "Tes lectures personnalisées, importées et de Reading Lab",
    },
  },
  "feed.emptyTodayTitle": {
    en: "No readings yet",
    minLevel: 3,
    translations: {
      it: "Ancora nessuna lettura",
      de: "Noch keine Lektüren",
      es: "Aún no hay lecturas",
      fr: "Pas encore de lecture",
    },
  },
  "feed.emptyTodayBody": {
    en: "New reading assignments will appear here when they are available.",
    minLevel: 5,
    translations: {
      it: "Le nuove letture assegnate appariranno qui quando saranno disponibili.",
      de: "Neue zugewiesene Lektüren erscheinen hier, sobald sie verfügbar sind.",
      es: "Las nuevas lecturas asignadas aparecerán aquí cuando estén disponibles.",
      fr: "Les nouvelles lectures proposées apparaîtront ici dès qu'elles seront disponibles.",
    },
  },
  "feed.emptyImportsTitle": {
    en: "No imported readings",
    minLevel: 3,
    translations: {
      it: "Nessuna lettura importata",
      de: "Keine importierten Lektüren",
      es: "Sin lecturas importadas",
      fr: "Aucune lecture importée",
    },
  },
  "feed.emptyImportsBody": {
    en: "Add photos, paste text, or choose a PDF to create your first reading.",
    minLevel: 5,
    translations: {
      it: "Aggiungi foto, incolla del testo o scegli un PDF per creare la tua prima lettura.",
      de: "Füge Fotos hinzu, füge Text ein oder wähle ein PDF, um deine erste Lektüre zu erstellen.",
      es: "Añade fotos, pega texto o elige un PDF para crear tu primera lectura.",
      fr: "Ajoute des photos, colle du texte ou choisis un PDF pour créer ta première lecture.",
    },
  },
  "feed.emptyReadingLabTitle": {
    en: "No Reading Lab readings",
    minLevel: 3,
    translations: {
      it: "Nessuna lettura di Reading Lab",
      de: "Keine Reading-Lab-Lektüren",
      es: "No hay lecturas de Reading Lab",
      fr: "Aucune lecture de Reading Lab",
    },
  },
  "feed.emptyReadingLabBody": {
    en: "Create a personalized reading in Reading Lab and it will appear here.",
    minLevel: 5,
    translations: {
      it: "Crea una lettura personalizzata in Reading Lab e apparirà qui.",
      de: "Erstelle eine personalisierte Lektüre in Reading Lab. Sie erscheint dann hier.",
      es: "Crea una lectura personalizada en Reading Lab y aparecerá aquí.",
      fr: "Crée une lecture personnalisée dans Reading Lab et elle apparaîtra ici.",
    },
  },
  "feed.emptyArchiveTitle": {
    en: "No archived readings",
    minLevel: 3,
    translations: {
      it: "Nessuna lettura archiviata",
      de: "Keine archivierten Lektüren",
      es: "Sin lecturas archivadas",
      fr: "Aucune lecture archivée",
    },
  },
  "feed.emptyArchiveBody": {
    en: "Completed content will appear here.",
    minLevel: 4,
    translations: {
      it: "I contenuti completati appariranno qui.",
      de: "Abgeschlossene Inhalte erscheinen hier.",
      es: "El contenido completado aparecerá aquí.",
      fr: "Le contenu terminé apparaîtra ici.",
    },
  },
  "feed.emptyBookmarksTitle": {
    en: "No bookmarks",
    minLevel: 3,
    translations: {
      it: "Nessun segnalibro",
      de: "Keine Lesezeichen",
      es: "Sin marcadores",
      fr: "Aucun signet",
    },
  },
  "feed.emptyBookmarksBody": {
    en: "Bookmark readings you want to revisit later.",
    minLevel: 4,
    translations: {
      it: "Salva le letture che vuoi rivedere più tardi.",
      de: "Speichere Lektüren, die du später noch einmal ansehen möchtest.",
      es: "Guarda las lecturas que quieras volver a ver más tarde.",
      fr: "Enregistre les lectures que tu veux revoir plus tard.",
    },
  },

  // --- Library / Phrase bank ---
  "library.subtitle": {
    en: "Phrase bank",
    minLevel: 3,
    translations: {
      it: "Banca delle frasi",
      de: "Phrasenbank",
      es: "Banco de frases",
      fr: "Banque de phrases",
    },
  },
  "library.emptyFavoritesTitle": {
    en: "No favorites yet",
    minLevel: 3,
    translations: {
      it: "Ancora nessun preferito",
      de: "Noch keine Favoriten",
      es: "Aún no hay favoritos",
      fr: "Pas encore de favoris",
    },
  },
  "library.emptyTermsTitle": {
    en: "No terms found",
    minLevel: 3,
    translations: {
      it: "Nessun termine trovato",
      de: "Keine Begriffe gefunden",
      es: "No se encontraron términos",
      fr: "Aucun terme trouvé",
    },
  },
  "library.emptyFavoritesBody": {
    en: "Swipe right on a term to add it to favorites.",
    minLevel: 5,
    translations: {
      it: "Scorri un termine verso destra per aggiungerlo ai preferiti.",
      de: "Wische einen Begriff nach rechts, um ihn zu den Favoriten hinzuzufügen.",
      es: "Desliza un término hacia la derecha para añadirlo a favoritos.",
      fr: "Fais glisser un terme vers la droite pour l'ajouter aux favoris.",
    },
  },

  // --- Chat / roleplay review ---
  "chat.conversationPace": {
    en: "Conversation pace",
    minLevel: 4,
    translations: {
      it: "Ritmo della conversazione",
      de: "Gesprächstempo",
      es: "Ritmo de la conversación",
      fr: "Rythme de la conversation",
    },
  },
  "chat.fromConversation": {
    en: "From the conversation",
    minLevel: 3,
    translations: {
      it: "Dalla conversazione",
      de: "Aus dem Gespräch",
      es: "De la conversación",
      fr: "De la conversation",
    },
  },
  "chat.nextActions": {
    en: "Next actions",
    minLevel: 3,
    translations: {
      it: "Prossime azioni",
      de: "Nächste Schritte",
      es: "Próximas acciones",
      fr: "Prochaines actions",
    },
  },

} satisfies Record<string, AdaptivePhrase>;

export type AdaptiveCopyId = keyof typeof ADAPTIVE_COPY;

/**
 * Count-bearing labels ("2 active days"), kept separate from `ADAPTIVE_COPY`
 * because they need a one/other form per language instead of a single string.
 */
export type AdaptivePluralPhrase = {
  en: { one: string; other: string };
  minLevel: 1 | 2 | 3 | 4 | 5 | 6;
  translations: Record<LanguageCode, { one: string; other: string }>;
};

export const ADAPTIVE_PLURAL_COPY = {
  "consistency.activeDays": {
    en: { one: "active day", other: "active days" },
    minLevel: 4,
    translations: {
      it: { one: "giorno attivo", other: "giorni attivi" },
      de: { one: "aktiver Tag", other: "aktive Tage" },
      es: { one: "día activo", other: "días activos" },
      fr: { one: "jour actif", other: "jours actifs" },
    },
  },
} satisfies Record<string, AdaptivePluralPhrase>;

export type AdaptivePluralCopyId = keyof typeof ADAPTIVE_PLURAL_COPY;

export function selectPluralPhrase(
  phrase: AdaptivePluralPhrase,
  count: number,
  language: LanguageCode,
  proficiencyLevel: number,
): ResolvedPhrase {
  const form = count === 1 ? "one" : "other";
  const english = phrase.en[form];
  const translation = phrase.translations[language]?.[form];
  if (!translation || proficiencyLevel < phrase.minLevel) {
    return { text: english, english, languageTag: null };
  }
  return { text: translation, english, languageTag: language };
}

export function resolveAdaptivePluralPhrase(
  id: AdaptivePluralCopyId,
  count: number,
  language: LanguageCode,
  proficiencyLevel: number,
): ResolvedPhrase {
  return selectPluralPhrase(ADAPTIVE_PLURAL_COPY[id], count, language, proficiencyLevel);
}

export type ResolvedPhrase = {
  text: string;
  english: string;
  /** Set when the text is in the target language, for the `lang` attribute. */
  languageTag: LanguageCode | null;
};

export function selectPhrase(
  phrase: Omit<AdaptivePhrase, "translations"> & {
    translations: Partial<Record<LanguageCode, string>>;
  },
  language: LanguageCode,
  proficiencyLevel: number,
): ResolvedPhrase {
  const translation = phrase.translations[language];
  if (!translation || proficiencyLevel < phrase.minLevel) {
    return { text: phrase.en, english: phrase.en, languageTag: null };
  }
  return { text: translation, english: phrase.en, languageTag: language };
}

export function resolveAdaptivePhrase(
  id: AdaptiveCopyId,
  language: LanguageCode,
  proficiencyLevel: number,
): ResolvedPhrase {
  return selectPhrase(ADAPTIVE_COPY[id], language, proficiencyLevel);
}
