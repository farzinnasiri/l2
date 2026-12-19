import { withoutMarkup } from "../../../platform/ai/plain_text";
import type { LanguageCode } from "../../../../shared/learning-profile/languages";

const WRAPPED = /^(?:“([^“”]*)”|"([^"]*)"|«([^«»]*)»)$/u;

export function tidyLine(text: string) {
  const plain = withoutMarkup(text).trim();
  const inner = WRAPPED.exec(plain)?.slice(1).find((group) => group !== undefined);
  return (inner ?? plain).trim();
}

export function tidyEnglish(text: string) {
  return tidyLine(text).replace(/(\p{L})'/gu, "$1’");
}

export function tidyAsk(text: string) {
  return tidyEnglish(text).replace(/\.$/u, "");
}

const GRAVE: Record<string, string> = { a: "à", e: "è", i: "ì", o: "ò", u: "ù", A: "À", E: "È", I: "Ì", O: "Ò", U: "Ù" };
const KEEPS_APOSTROPHE = /^(po|mo|di|da|fa|sta|va|to)$/iu;

function italianAccents(text: string) {
  return text.replace(/(\p{L}*)([aeiouAEIOU])['’](?=[\s.,!?;:…)]|$)/gu, (whole, stem: string, vowel: string) => {
    if (KEEPS_APOSTROPHE.test(stem + vowel)) return whole;
    if (/ch$/iu.test(stem) && /e/iu.test(vowel)) return `${stem}${vowel === "e" ? "é" : "É"}`;
    return `${stem}${GRAVE[vowel]}`;
  });
}

export function tidyTarget(text: string, language: LanguageCode) {
  const line = tidyLine(text);
  return (language === "it" ? italianAccents(line) : line).replace(/(\p{L})'/gu, "$1’");
}
