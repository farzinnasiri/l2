import { isLanguageCode, type LanguageCode } from "../../../shared/learning-profile/languages";

export const LANGUAGE_ARCHETYPES = {
  it: [
    { id: "it-passionate", name: "Passionate", description: "Tell stories with feeling and emphasis.", example: "Che serata! Non volevo più andare via.", translation: "What a night! I didn't want to leave." },
    { id: "it-elegant", name: "Elegant", description: "Express yourself with grace and carefully chosen words.", example: "Una serata davvero piacevole, da ricordare.", translation: "A truly lovely evening, one to remember." },
    { id: "it-playful", name: "Playful", description: "Bring humour, light teasing, and quick replies.", example: "Dovevo restare un'ora. Sì, come no!", translation: "I was supposed to stay an hour. Yeah, right!" },
  ],
  fr: [
    { id: "fr-poetic", name: "Poetic", description: "Use imagery and evocative turns of phrase.", example: "La soirée a filé comme un rêve.", translation: "The evening slipped by like a dream." },
    { id: "fr-elegant", name: "Elegant", description: "Speak with poise, subtlety, and nuance.", example: "Une soirée délicieuse, que j'aurais volontiers prolongée.", translation: "A delightful evening I would gladly have extended." },
    { id: "fr-spirited", name: "Spirited", description: "Express opinions with energy and enjoy a lively exchange.", example: "Quelle soirée ! On remet ça quand ?", translation: "What a night! When are we doing it again?" },
  ],
  es: [
    { id: "es-passionate", name: "Passionate", description: "Bring emotion and conviction to what you say.", example: "¡Qué noche! No quería que terminara.", translation: "What a night! I didn't want it to end." },
    { id: "es-charismatic", name: "Charismatic", description: "Draw people into stories and conversations.", example: "Tienes que venir la próxima vez. ¡Te habría encantado!", translation: "You have to come next time. You would have loved it!" },
    { id: "es-easygoing", name: "Easygoing", description: "Speak with warmth, humour, and an informal ease.", example: "Lo pasamos muy bien. Hay que repetir.", translation: "We had a really good time. Let's do it again." },
  ],
  de: [
    { id: "de-precise", name: "Precise", description: "Explain exactly what you mean with clear reasoning.", example: "Gutes Essen, gute Gespräche. Der Abend hat sich gelohnt.", translation: "Good food, good conversations. The evening was worth it." },
    { id: "de-reflective", name: "Reflective", description: "Explore ideas thoughtfully and make careful distinctions.", example: "Manche Gespräche bleiben einem noch lange im Kopf.", translation: "Some conversations stay with you for a long time." },
    { id: "de-outspoken", name: "Outspoken", description: "Speak your mind and disagree with confidence.", example: "Ganz ehrlich: Solche Abende sollten wir öfter haben.", translation: "Honestly, we should have evenings like this more often." },
  ],
} as const satisfies Record<LanguageCode, readonly { id: string; name: string; description: string; example: string; translation: string }[]>;

export type LanguageArchetypeId = (typeof LANGUAGE_ARCHETYPES)[LanguageCode][number]["id"];

export function languageArchetypeFor(language: string, id?: string | null) {
  if (!isLanguageCode(language) || !id) return undefined;
  return LANGUAGE_ARCHETYPES[language].find((archetype) => archetype.id === id);
}
