import { z } from "zod";
import { structuredOutput, webSearchTextOutput } from "./service";
import { clampPhrasePackCount, type PhrasePack } from "../../../src/domains/vocabulary/phrase-pack";
import { normalizeTermLabel } from "../../../src/domains/vocabulary/labels";
import type { LanguageCode } from "../../../src/domains/learning-profile/languages";
import { LANGUAGES } from "../../../src/domains/learning-profile/languages";
import { phrasePackPrompt, phrasePackSearchPrompt } from "../../../src/domains/vocabulary/prompts/phrase-pack.prompt";

const SEARCH_COUNTRY: Record<LanguageCode, { country: string; timezone: string }> = {
  it: { country: "IT", timezone: "Europe/Rome" },
  de: { country: "DE", timezone: "Europe/Berlin" },
  es: { country: "ES", timezone: "Europe/Madrid" },
  fr: { country: "FR", timezone: "Europe/Paris" },
};

const phrasePackSchema = z.object({
  place: z.string().min(1),
  label: z.string().min(1).max(24),
  phrases: z.array(z.object({
    term: z.string().min(1),
    translation: z.string().min(1),
    kind: z.enum(["word", "chunk", "sentence"]),
  })).min(4).max(16),
});

export async function generatePhrasePack(input: {
  place: string;
  count: number;
  label?: string;
  language: LanguageCode;
  cefr: string;
  accessPlanKey?: string;
  excludeTerms?: string[];
}): Promise<PhrasePack> {
  const count = clampPhrasePackCount(input.count);
  const languageName = LANGUAGES[input.language].label;
  const location = SEARCH_COUNTRY[input.language];
  const promptInput = { ...input, count, language: languageName };
  let research = "";
  try {
    research = await webSearchTextOutput(
      phrasePackSearchPrompt(promptInput),
      {
        name: "phrase_pack_search",
        model: "phrasePack",
        maxTokens: 1_200,
        accessPlanKey: input.accessPlanKey,
        country: location.country,
        timezone: location.timezone,
      },
    );
  } catch (error) {
    console.error("Phrase pack search failed, continuing without live notes", error);
  }

  const pack = await structuredOutput(phrasePackSchema, phrasePackPrompt(promptInput, research), {
    name: "phrase_pack",
    model: "phrasePack",
    temperature: 0.4,
    maxTokens: 1_200,
    accessPlanKey: input.accessPlanKey,
  });

  return {
    place: pack.place.trim(),
    label: normalizeTermLabel(input.label ?? "") ?? normalizeTermLabel(pack.label) ?? input.label ?? input.place.trim().slice(0, 24),
    phrases: pack.phrases.filter((item, index, items) => !(input.excludeTerms ?? []).some((term) => term.trim().toLowerCase() === item.term.trim().toLowerCase()) && items.findIndex((other) => other.term.trim().toLowerCase() === item.term.trim().toLowerCase()) === index).slice(0, count).map((item) => ({
      term: item.term.trim(),
      translation: item.translation.trim(),
      kind: item.kind,
    })),
  };
}
