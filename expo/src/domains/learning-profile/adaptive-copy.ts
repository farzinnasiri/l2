import type { LanguageCode } from "@shared/learning-profile/languages";

export type AdaptivePhrase = {
  en: string;
  minLevel: 1 | 2 | 3 | 4 | 5 | 6;
  translations: Record<LanguageCode, string>;
};

export const ADAPTIVE_COPY = {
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
    minLevel: 3,
    translations: {
      it: "Adesso",
      de: "Aktuell",
      es: "Actual",
      fr: "Actuel",
    },
  },
  "level.readiness": {
    en: "Progress",
    minLevel: 3,
    translations: {
      it: "Progresso",
      de: "Fortschritt",
      es: "Progreso",
      fr: "Progression",
    },
  },
  "level.next": {
    en: "Next",
    minLevel: 3,
    translations: {
      it: "Prossimo",
      de: "Nächste",
      es: "Siguiente",
      fr: "Suivant",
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

  "practice.readingMadeForYou": {
    en: "Read something made for you",
    minLevel: 2,
    translations: {
      it: "Leggi un testo su misura",
      de: "Lies einen Text nur für dich",
      es: "Lee algo a tu medida",
      fr: "Lis un texte sur mesure",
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

  "library.subtitle": {
    en: "Your saved Terms",
    minLevel: 3,
    translations: {
      it: "I tuoi termini salvati",
      de: "Deine gespeicherten Begriffe",
      es: "Tus términos guardados",
      fr: "Tes termes enregistrés",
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
