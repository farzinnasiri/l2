import { interestById } from "../../../shared/learning-profile/interest_catalog";
import type { LanguageCode } from "../../../shared/learning-profile/languages";

export type HomeChatSuggestionIntent = "prepare" | "explore" | "practice";

export type HomeChatSuggestion = {
  intent: HomeChatSuggestionIntent;
  message: string;
};

const HOME_CHAT_SUGGESTION_CATALOG: readonly HomeChatSuggestion[] = [
  { intent: "prepare", message: "Help me shop at a local market." },
  { intent: "prepare", message: "Give me the phrases I need at a pharmacy." },
  { intent: "prepare", message: "Help me order naturally at a café." },
  { intent: "prepare", message: "Prepare me for checking into a hotel." },
  { intent: "prepare", message: "Help me handle a delayed train." },
  { intent: "prepare", message: "Give me useful language for joining a gym." },
  { intent: "prepare", message: "Prepare me for making a doctor's appointment." },
  { intent: "prepare", message: "Help me explain the haircut I want." },
  { intent: "prepare", message: "Teach me what to say when meeting my neighbors." },
  { intent: "prepare", message: "Prepare me for returning something to a shop." },
  { intent: "prepare", message: "Help me ask for directions and understand the answer." },
  { intent: "prepare", message: "Give me phrases for chatting at a party." },
  { intent: "prepare", message: "Help me invite someone to dance." },
  { intent: "prepare", message: "Prepare me for renting an apartment." },
  { intent: "prepare", message: "Help me make a restaurant reservation by phone." },
  { intent: "prepare", message: "Give me the language I need at the post office." },
  { intent: "prepare", message: "Prepare me for a conversation with a taxi driver." },
  { intent: "prepare", message: "Help me introduce myself at a local meetup." },
  { intent: "explore", message: "Let's talk about a place I would love to visit." },
  { intent: "explore", message: "Ask me about something I changed my mind about." },
  { intent: "explore", message: "Let's discuss a tradition from where I live." },
  { intent: "explore", message: "Start a conversation about a film worth watching." },
  { intent: "explore", message: "Let's talk about food that reminds me of home." },
  { intent: "explore", message: "Ask me about a skill I would like to learn." },
  { intent: "explore", message: "Let's discuss how technology changes daily life." },
  { intent: "explore", message: "Start a friendly debate about city life." },
  { intent: "explore", message: "Let's talk about a book that stayed with me." },
  { intent: "explore", message: "Ask me about the best trip I have taken." },
  { intent: "explore", message: "Let's discuss a piece of news I have been following." },
  { intent: "explore", message: "Start a conversation about music I keep returning to." },
  { intent: "explore", message: "Let's talk about a habit that improved my life." },
  { intent: "explore", message: "Ask me what makes a place feel like home." },
  { intent: "explore", message: "Let's discuss something people often misunderstand." },
  { intent: "explore", message: "Start a conversation about my ideal weekend." },
  { intent: "explore", message: "Let's talk about a person I admire." },
  { intent: "explore", message: "Ask me about a goal I am working toward." },
  { intent: "practice", message: "Give me a short speaking warm-up." },
  { intent: "practice", message: "Let's practise keeping a conversation going." },
  { intent: "practice", message: "Challenge me to tell a story in five sentences." },
  { intent: "practice", message: "Help me sound more natural in everyday small talk." },
  { intent: "practice", message: "Let's role-play meeting someone for the first time." },
  { intent: "practice", message: "Give me a situation where I have to ask follow-up questions." },
  { intent: "practice", message: "Help me practise disagreeing politely." },
  { intent: "practice", message: "Let's work on explaining an idea when I forget a word." },
  { intent: "practice", message: "Give me a quick listening-and-response challenge." },
  { intent: "practice", message: "Let's practise talking about my day without translating first." },
  { intent: "practice", message: "Help me turn short answers into a real conversation." },
  { intent: "practice", message: "Let's practise asking for clarification naturally." },
  { intent: "practice", message: "Give me a simple opinion question and push me a little." },
  { intent: "practice", message: "Let's practise telling someone what happened yesterday." },
  { intent: "practice", message: "Help me use some of my saved words in conversation." },
  { intent: "practice", message: "Let's do a two-minute conversation with no English." },
  { intent: "practice", message: "Test how well I can describe something without naming it." },
  { intent: "practice", message: "Help me notice one pattern that would make me sound clearer." },
];

const STARTING_FROM_ZERO_SUGGESTIONS: readonly HomeChatSuggestion[] = [
  { intent: "prepare", message: "Teach me a first greeting I can use today." },
  { intent: "prepare", message: "Help me ask for a coffee, one phrase at a time." },
  { intent: "prepare", message: "Show me how to introduce myself." },
  { intent: "prepare", message: "Teach me a simple way to say thank you." },
  { intent: "explore", message: "Show me one useful word for everyday life." },
  { intent: "explore", message: "Teach me a word for something around me." },
  { intent: "explore", message: "Start with one short phrase and explain its meaning." },
  { intent: "explore", message: "Help me understand a simple greeting." },
  { intent: "practice", message: "Help me try my first short reply." },
  { intent: "practice", message: "Show me a phrase, then help me use it." },
  { intent: "practice", message: "Let's practise saying my name." },
  { intent: "practice", message: "Teach me how to say I don't understand." },
];

const PERSONAL_INTEREST_TEMPLATES = [
  (interest: string) => `Let's have a real conversation about ${interest}.`,
  (interest: string) => `Teach me useful language for talking about ${interest}.`,
  (interest: string) => `Ask me an interesting question about ${interest}.`,
  (interest: string) => `Help me explain my opinions about ${interest}.`,
  (interest: string) => `Let's explore ${interest} through a short conversation.`,
] as const;

const CONVERSATION_OPENERS: Record<LanguageCode, readonly string[]> = {
  it: ["Ciao L2, parliamo della mia giornata.", "Come va?", "Non so cosa dire. Inizia tu.", "Facciamo una piccola conversazione."],
  de: ["Hey L2, lass uns über meinen Tag reden.", "Wie geht's?", "Ich weiß nicht, was ich sagen soll. Fang du an.", "Lass uns ein kleines Gespräch versuchen."],
  es: ["Hola L2, hablemos de mi día.", "¿Qué tal?", "No sé qué decir. Empieza tú.", "Hagamos una conversación corta."],
  fr: ["Salut L2, parlons de ma journée.", "Ça va ?", "Je ne sais pas quoi dire. À toi de commencer.", "On essaie une petite conversation."],
};

const COMPOSER_HINTS: Record<LanguageCode, readonly string[]> = {
  it: ["Chat with L2…", "Come va?", "Tell L2 about your day…", "Parliamo un po'…"],
  de: ["Chat with L2…", "Wie geht's?", "Tell L2 about your day…", "Lass uns reden…"],
  es: ["Chat with L2…", "¿Qué tal?", "Tell L2 about your day…", "Hablemos un rato…"],
  fr: ["Chat with L2…", "Ça va ?", "Tell L2 about your day…", "On discute un peu…"],
};

export function homeComposerHints(language: LanguageCode): readonly string[] {
  return COMPOSER_HINTS[language];
}

export const PHRASE_PACK_SAVE_SUGGESTIONS = [
  "Save all the phrases, without practicing yet.",
  "Let's practice these without saving.",
  "Save all the phrases and let's practice.",
];

function pick<T>(values: readonly T[], random: () => number): T {
  return values[Math.floor(random() * values.length)] ?? values[0];
}

export function selectHomeChatSuggestions(
  interests: readonly string[] = [],
  options: { language: LanguageCode; proficiencyLevel?: number; random?: () => number; excludedMessages?: readonly string[] },
): HomeChatSuggestion[] {
  const random = options.random ?? Math.random;
  const excluded = new Set(options.excludedMessages ?? []);
  const startingFromZero = options.proficiencyLevel === 0;
  const catalog = startingFromZero ? STARTING_FROM_ZERO_SUGGESTIONS : HOME_CHAT_SUGGESTION_CATALOG;
  const available = (intent: HomeChatSuggestionIntent) => {
    const candidates = catalog.filter(
      (suggestion) => suggestion.intent === intent && !excluded.has(suggestion.message),
    );
    return candidates.length
      ? candidates
      : catalog.filter((suggestion) => suggestion.intent === intent);
  };

  const personalCandidates = interests
    .map(interestById)
    .filter((interest): interest is NonNullable<typeof interest> => Boolean(interest))
    .flatMap((interest) => (startingFromZero
      ? [(topic: string) => `Teach me one useful word for talking about ${topic}.`]
      : PERSONAL_INTEREST_TEMPLATES).map((template) => ({
      intent: "explore" as const,
      message: template(interest.label.toLowerCase()),
    })));
  const conversationCandidates = (startingFromZero ? [] : CONVERSATION_OPENERS[options.language]).map((message) => ({
    intent: "explore" as const,
    message,
  }));
  const exploreCandidates = [
    ...personalCandidates,
    ...conversationCandidates,
    ...(!personalCandidates.length ? available("explore") : []),
  ];
  const unseenExploreCandidates = exploreCandidates.filter(
    (suggestion) => !excluded.has(suggestion.message),
  );
  const explore = pick(unseenExploreCandidates.length ? unseenExploreCandidates : exploreCandidates, random);

  return [
    pick(available("prepare"), random),
    explore,
    pick(available("practice"), random),
  ];
}

export function latestChatSuggestions(messages: ReadonlyArray<{
  role: "user" | "ai";
  isLoading?: boolean;
  isError?: boolean;
  suggestions?: string[];
  ui?: { kind: string };
}>) {
  const latest = messages.at(-1);
  if (!latest || latest.role !== "ai" || latest.isLoading || latest.isError
    || latest.ui?.kind === "phrase_pack_gathering") return [];
  return latest.suggestions ?? [];
}
