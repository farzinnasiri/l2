import type { PronunciationRequest } from "./assessor";

type Language = PronunciationRequest["language"];
export type TextRange = { from: number; to: number };
export type Syllable = TextRange & { vowel: TextRange };
export type Word = TextRange & { syllables: Syllable[] };
type Letter = TextRange & { raw: string; base: string };

const vowel = /^[aeiouü]$/;
const stressed = /[\u0300\u0301]/;
const italianOnset = /^(?:[bcdfgptv][lr]|[cg][hn]|gl|[qg]u|s[^aeiou])$/;
const spanishOnset = /^(?:[bcdfgpt][lr]|ch|ll|rr|[qg]u)$/;

function isVowel(letters: Letter[], index: number, language: Language) {
  const { base, raw } = letters[index];
  if (!vowel.test(base)) return false;
  const previous = letters[index - 1]?.base;
  const next = letters[index + 1]?.base ?? "";
  if (base === "u" && !raw.includes("\u0308")) {
    if (previous === "q" && vowel.test(next)) return false;
    if (previous === "g" && (language === "it" ? vowel.test(next) : /^[ei]$/.test(next))) return false;
  }
  return !(language === "it" && base === "i" && !stressed.test(raw)
    && (previous === "c" || previous === "g" || previous === "l" && letters[index - 2]?.base === "g")
    && /^[aou]$/.test(next));
}

function joinsVowels(left: Letter, right: Letter, language: Language) {
  const weak = (letter: Letter) => /^[iu]$/.test(letter.base) && !stressed.test(letter.raw);
  return language === "es"
    ? (weak(left) || weak(right)) && !([left, right].some(letter => /^[iu]$/.test(letter.base) && stressed.test(letter.raw)))
    : weak(left) && (!weak(right) || left.base !== right.base) || weak(right) && !stressed.test(left.raw);
}

function onsetStart(letters: Letter[], start: number, end: number, language: Language) {
  if (end - start < 2) return start;
  const cluster = letters.slice(start, end).map(letter => letter.base).join("");
  if (language === "it" && cluster.startsWith("s") && !cluster.startsWith("ss")) return start;
  for (let length = Math.min(3, cluster.length); length >= 2; length--) {
    const suffix = cluster.slice(-length);
    if (language === "it") {
      if (/^(?:[cgl]i|[cg]hi|gli|sci|sch)$/.test(suffix)
        || suffix === "gn" || suffix === "sc" && /^[ei]$/.test(letters[end].base)
        || italianOnset.test(suffix)) return end - length;
    } else if (spanishOnset.test(suffix)) return end - length;
  }
  return end - 1;
}

function syllabifyWord(text: string, from: number, language: Language): Syllable[] {
  const letters = Array.from(text.matchAll(/\p{L}\p{M}*/gu), ({ 0: value, index }) => {
    const raw = value.toLowerCase().normalize("NFD");
    return { raw, base: raw[0], from: from + index, to: from + index + value.length };
  });
  const nuclei: { start: number; end: number }[] = [];
  for (let index = 0; index < letters.length; index++) {
    if (!isVowel(letters, index, language)) continue;
    const previous = nuclei.at(-1);
    if (previous?.end === index - 1 && joinsVowels(letters[index - 1], letters[index], language)) {
      previous.end = index;
    } else {
      nuclei.push({ start: index, end: index });
    }
  }
  let syllableStart = from;
  return nuclei.map(({ start, end }, index) => {
    const next = nuclei[index + 1];
    const to = next ? letters[onsetStart(letters, end + 1, next.start, language)].from : from + text.length;
    const syllable = { from: syllableStart, to, vowel: { from: letters[start].from, to: letters[end].to } };
    syllableStart = to;
    return syllable;
  });
}

export function pronunciationWords(text: string, language: Language): Word[] {
  return Array.from(text.matchAll(/[\p{L}\p{M}\p{N}]+/gu), ({ 0: word, index }) => ({
    from: index,
    to: index + word.length,
    syllables: language === "it" || language === "es" ? syllabifyWord(word, index, language) : [],
  }));
}
