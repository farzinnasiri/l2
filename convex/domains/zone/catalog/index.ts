import type { LanguageCode } from "../../../../shared/learning-profile/languages";
import { findExactTermRange } from "../../../../shared/practice/recall";
import { intentItems } from "./intents";
import { ITALIAN_ITEMS } from "./it";
import type { ZoneIntent, ZoneItem } from "./types";

const TAUGHT: Record<LanguageCode, ZoneItem[]> = { it: ITALIAN_ITEMS, de: [], es: [], fr: [] };
const CATALOG = Object.fromEntries((Object.keys(TAUGHT) as LanguageCode[]).map((language) => {
  const items = [...TAUGHT[language], ...intentItems(language)];
  return [language, new Map(items.map((item) => [item.key, item]))];
})) as Record<LanguageCode, Map<string, ZoneItem>>;

export function zoneItem(language: LanguageCode, key: string | undefined) {
  return key ? CATALOG[language].get(key) ?? null : null;
}

/** The items Zone teaches on purpose in this language, intents left out. */
export function taughtItems(language: LanguageCode) {
  return TAUGHT[language];
}

export function intentItem(language: LanguageCode, intent: ZoneIntent) {
  return CATALOG[language].get(`intent-${intent}`)!;
}

/** Where the item sits in a sentence, if it is there in one of its forms. */
export function itemRange(text: string, item: ZoneItem) {
  for (const form of item.forms) {
    const range = findExactTermRange(text, form);
    if (range) return range;
  }
  return null;
}

/** The gap to cut for this item in a sentence: inside the item, on a word with exact wrong choices. */
export function itemGap(text: string, item: ZoneItem) {
  const range = itemRange(text, item);
  if (!range) return null;
  const inside = text.slice(range.start, range.end);
  for (const cloze of item.cloze) {
    const at = findExactTermRange(inside, cloze.word);
    if (at) return { start: range.start + at.start, end: range.start + at.end, wrong: cloze.wrong };
  }
  return null;
}
