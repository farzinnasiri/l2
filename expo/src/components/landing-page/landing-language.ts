import { isLanguageCode, type LanguageCode } from "@shared/learning-profile/languages";
import { localValue } from "@/platform/storage/local-value";
import type { L2Expression } from "@shared/sensory/model";

export const LANDING_LANGUAGE_STORAGE_KEY = "l2-landing-language";
export const LANDING_LANGUAGE_TTL_MS = 1000 * 60 * 60 * 24 * 30;

export type LandingLanguagePreference = {
  language: LanguageCode;
  expiresAt: number;
};

export type LandingLanguageProfile = {
  code: LanguageCode;
  pre: string;
  phrase: string;
  post: string;
  gloss: string;
  context: string;
  quip: string;
  expression: L2Expression;
  invitation: string;
  culturalNotes: readonly [string, string, string];
  accessory: "scarf" | "glasses" | "carnation" | "mustache";
  glyphs: readonly [string, string, string, string, string, string, string, string];
};

export const LANDING_LANGUAGE_PROFILES: readonly LandingLanguageProfile[] = [
  {
    code: "it",
    pre: "Non so se ",
    phrase: "ce la faccio",
    post: " in tempo.",
    gloss: "I can manage it · I'll make it in time",
    context: "“Non so se ce la faccio in tempo.” → “I don't know if I'll make it in time.”",
    quip: "Italiano. Bello, no?",
    expression: "happy",
    invitation: "For the café, the table, and everything said with your hands.",
    culturalNotes: ["espresso al banco", "cinema after dark", "Sunday at the table"],
    accessory: "scarf",
    glyphs: ["à", "è", "gli", "ò", "ù", "che", "ì", "?"],
  },
  {
    code: "de",
    pre: "Ich weiß nicht, ob ich es rechtzeitig ",
    phrase: "schaffe",
    post: ".",
    gloss: "I'll manage it · I'll make it in time",
    context: "“Ich weiß nicht, ob ich es rechtzeitig schaffe.” → “I don't know if I'll make it in time.”",
    quip: "Deutsch. Sehr präzise.",
    expression: "thinking",
    invitation: "For ideas built carefully and conversations that say exactly what they mean.",
    culturalNotes: ["Bauhaus lines", "late trains, good books", "the perfect compound word"],
    accessory: "glasses",
    glyphs: ["Ä", "ö", "ü", "ß", "sch", "ch", "ie", "?"],
  },
  {
    code: "es",
    pre: "No sé si ",
    phrase: "llego",
    post: " a tiempo.",
    gloss: "I'll make it · I arrive in time",
    context: "“No sé si llego a tiempo.” → “I don't know if I'll make it in time.”",
    quip: "Español. Suena bien.",
    expression: "excited",
    invitation: "For long dinners, quick jokes, and a language that travels widely.",
    culturalNotes: ["plaza at dusk", "voices over dinner", "music through an open window"],
    accessory: "carnation",
    glyphs: ["¿", "ñ", "á", "í", "¡", "ll", "rr", "?"],
  },
  {
    code: "fr",
    pre: "Je ne sais pas si ",
    phrase: "j'y arriverai",
    post: " à temps.",
    gloss: "I'll manage it · I'll get there",
    context: "“Je ne sais pas si j'y arriverai à temps.” → “I don't know if I'll manage it in time.”",
    quip: "Français. Très chic.",
    expression: "playful",
    invitation: "For the conversation, the cinema, and noticing how a sentence is shaped.",
    culturalNotes: ["café notebook", "cinéma de quartier", "one more course"],
    accessory: "mustache",
    glyphs: ["ç", "é", "ê", "œ", "ï", "ou", "ai", "?"],
  },
];

export function parseLandingLanguagePreference(
  value: string | null,
  now = Date.now(),
): LanguageCode | null {
  if (!value) return null;

  try {
    const preference = JSON.parse(value) as Partial<LandingLanguagePreference>;
    if (
      typeof preference.language !== "string" ||
      !isLanguageCode(preference.language) ||
      typeof preference.expiresAt !== "number" ||
      preference.expiresAt <= now
    ) {
      return null;
    }
    return preference.language;
  } catch {
    return null;
  }
}

export function chosenLandingLanguage() {
  try { return parseLandingLanguagePreference(localValue.get(LANDING_LANGUAGE_STORAGE_KEY)); } catch { return null; }
}

export function chooseLandingLanguage(language: LanguageCode) {
  try { localValue.set(LANDING_LANGUAGE_STORAGE_KEY, serializeLandingLanguagePreference(language)); } catch { /* Setup asks again. */ }
}

export function serializeLandingLanguagePreference(
  language: LanguageCode,
  now = Date.now(),
): string {
  return JSON.stringify({
    language,
    expiresAt: now + LANDING_LANGUAGE_TTL_MS,
  } satisfies LandingLanguagePreference);
}
