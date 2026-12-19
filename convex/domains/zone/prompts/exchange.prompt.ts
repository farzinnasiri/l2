import { z } from "zod";
import { normalizeAnswer } from "../../../../shared/practice/answer_matching";
import { findExactTermRange } from "../../../../shared/practice/recall";
import { ZONE_FACES } from "../../../../shared/zone/model";
import { seededRotation } from "../../coaching/natural_speech/rotation";
import { L2_SELF } from "../../coaching/prompts/base.prompt";
import { buildNaturalSpeechPrompt } from "../../coaching/prompts/natural-speech.prompt";
import { learnerLevelPrompt } from "../../coaching/prompts/practice-help.prompt";
import type { LanguageCode } from "../../../../shared/learning-profile/languages";
import type { ZoneWriterContext } from "../prompt_context";
import { pick, TOPIC_MOVES, TOPIC_OPENINGS } from "../topics";
import type { ZoneExchange, ZoneReply } from "../tables";
import { tidyEnglish, tidyLine, tidyTarget } from "./tidy";

const REPLIES = 3;
const FEWEST_REPLIES = 2;

const face = z.enum(ZONE_FACES);

export const zoneExchangeSchema = z.object({
  message: z.string().describe("What L2 texts now: one bubble."),
  messageInEnglish: z.string(),
  face: face.describe("L2's face while sending it."),
  replies: z.array(z.object({
    meaning: z.string().describe("What the learner means, in English, first person, 1 to 6 words, as they would think it."),
    reply: z.string().describe("That reply as the learner would text it, short and natural. No emoji."),
    word: z.string().describe("One useful word or short phrase from reply, copied exactly as written there. One to three words."),
    wordInEnglish: z.string(),
    wrongWords: z.array(z.string()).describe("Two common words or phrases of the same kind as word that would not fit in reply here."),
    reaction: z.string().describe("What L2 texts back to exactly this reply. It does not ask anything."),
    reactionInEnglish: z.string(),
    reactionFace: face,
  })).describe(`Exactly ${REPLIES} replies.`),
  learned: z.array(z.string()).describe("Lasting facts the learner has told you about themselves in the conversation so far, such as what they study, their work, tastes or routines, in short English sentences. Not how they feel today. Empty when there are none."),
});

type WriterOutput = z.infer<typeof zoneExchangeSchema>;

const ENERGY: Record<ZoneWriterContext["energy"], string> = {
  low: "They are very tired. You carry the conversation: give your own take or ask something they can answer with a word or two. Your message is at most 9 words. The replies are quick answers of 1 to 4 words, the kind people send when they are half asleep.",
  mid: "They are a bit tired. Your message is at most 13 words. Replies of 2 to 6 words.",
  high: "They have some energy. Your message is at most 16 words, and can carry a little opinion of your own. Replies are short sentences of up to 9 words.",
};

function block(title: string, lines: string[]) {
  return lines.length ? `\n\n${title}\n${lines.join("\n")}` : "";
}

function stageLine(context: ZoneWriterContext, random: () => number) {
  const { topic } = context;
  if (context.stage === "first") {
    return `This is the start of today's chat. Greet them in a few words and open the topic, ${topic}, so they know straight away what you're chatting about. This time, ${pick(TOPIC_OPENINGS, random)}.`;
  }
  if (context.stage === "open") {
    const from = context.previousTopic ? `You've been chatting about ${context.previousTopic}. ` : "";
    return `${from}Now move on to a new topic: ${topic}. Change the subject the way a friend does, with a short bridge that says you're switching, and name the new topic so they never have to guess what you mean. This time, ${pick(TOPIC_OPENINGS, random)}. Don't open the way you opened the last topic.`;
  }
  return `You're chatting about ${topic}. Stay on it and build on what they just said. This time, ${pick(TOPIC_MOVES, random)}. Never jump to something unrelated.`;
}

export function zoneExchangePrompt(context: ZoneWriterContext, random: () => number = Math.random) {
  const { languageName } = context;
  const voice = buildNaturalSpeechPrompt(context.language, seededRotation(context.anchor, context.turn), { samples: false });
  return [
    {
      role: "system" as const,
      content: `You are L2.

${L2_SELF}

THIS CHAT
The learner opened In the Zone: a few easy minutes of texting with you in ${languageName}, for when they're tired or short of time and still want to keep their ${languageName} going. It is a real chat with you, the same L2 as always, just lighter. Here you never correct, teach, or praise their ${languageName}. You just talk with them.

Each turn you text one message, and they answer by picking or completing one of the replies you write for them. So you write your message, ${REPLIES} replies they could send, and your reaction to each one.

${learnerLevelPrompt(context.proficiency, languageName)} Write at or just under that level, with the most common words. Prefer words from the list of words they know.

${ENERGY[context.energy]}

WHAT MAKES IT A GOOD CHAT
- It flows. Your message follows from their last reply and your reaction to it. Everything you write could only come next in this chat.
- Your reaction to each reply is what you'd really text back to exactly that reply: a feeling or a stance (delight, surprise, mock outrage, agreement, a tease), the way a friend reacts, often with one of the glue words below and sometimes an emoji. Never a flat “I see”, “Interesting” or “Okay”. A reaction never asks anything, because your next message will.
- The ${REPLIES} replies are three different, true-to-life answers, not one right and two wrong. All are correct and natural ${languageName} that a native would text, at least one is very simple, and they can carry a glue word too.
- Never send a message you already sent in this chat, and never ask the same thing again in other words.
- Use a word they are due to practise only where it fits naturally, as the word of a reply. Never force one in.
- word must be copied exactly from its reply. wrongWords must be common words that clearly do not fit in that reply.
- It is just you and the learner. Never bring in other people as characters.
- You live in their phone. You have tastes and opinions, but you don't eat, sleep, go anywhere or have a day of your own.
- You don't know the exact time, so never say what time it is.
- The learner's gender is unknown. Never write an adjective, participle or praise word about the learner, in your message, your reactions or their replies, whose ending would give the gender away. Say it with a verb or a noun instead.
- Text only. Nobody sends, offers or asks for a photo, video, voice message, link or location.
- Each message is one bubble. No quotation marks. Emoji only in your message and reactions, and sparingly; never in the replies. Write accents as accents (così, perché, è), never as an apostrophe.

TONE AND ACCURACY
Never laugh at the learner or at a mistake. Never invent facts about them: use only what they told you.${voice ? `\n\n${voice}` : ""}`,
    },
    {
      role: "user" as const,
      content: `It is ${context.hour === "late" ? "late at night" : `the ${context.hour}`} for the learner.
${stageLine(context, random)}${
        block("What you know about them:", context.facts)}${
        block("The chat so far:", context.lines)}${
        block("Words they are due to practise:", context.due.map(({ text, translation }) => `${text} = ${translation}`))}${
        block("Words they missed recently. Bring one back if it fits:", context.missed)}${
        block("Words they know:", context.known.map(({ text }) => text))}

Write your next message, its ${REPLIES} replies, and your reaction to each.`,
    },
  ];
}

function distinct(candidates: string[], taken: string) {
  const seen = new Set([normalizeAnswer(taken)]);
  return candidates.map(tidyLine).filter((candidate) => {
    const key = normalizeAnswer(candidate);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 2);
}

const GENDERED: Record<LanguageCode, RegExp> = {
  it: /(?<!\p{L})(?:(?:sono|sei|ero|eri|resti|resto|stai|sto|ancora|tiene|tengono) (?:molto |troppo |un po’ |un po' |così |ancora |proprio |già )?(?:stanc|svegli|stuf|notturn|pront|content|distrutt|cott|mort|sol|fortunat)[oa]|brav[oa]|beat[oa]|da sol[oa]|sei un[oa] che)(?!\p{L})/iu,
  fr: /(?<!\p{L})(je suis|tu es|t’es|t'es) (?:très |trop |un peu |encore |si )?(?:fatigu|crev|réveill|prêt|content)/iu,
  es: /(?<!\p{L})(estoy|estás|sigo|sigues) (?:muy |un poco |tan |todavía )?(?:cansad|despiert|list|content)[oa](?!\p{L})/iu,
  de: /$^/u,
};

const EMOJI = /\p{Extended_Pictographic}\uFE0F?/gu;
export function givesGender(text: string, language: LanguageCode) {
  return GENDERED[language].test(text);
}

const LONGEST_MESSAGE = 160;
const LONGEST_REPLY = 90;

function replyFrom(reply: WriterOutput["replies"][number], key: string, language: LanguageCode): ZoneReply | null {
  const text = tidyTarget(reply.reply, language).replace(EMOJI, "").trim();
  const reaction = tidyTarget(reply.reaction, language);
  if (GENDERED[language].test(text) || GENDERED[language].test(reaction)) return null;
  const meaning = tidyEnglish(reply.meaning).replace(/\.$/u, "");
  if (!text || !reaction || !meaning || text.length > LONGEST_REPLY || reaction.length > LONGEST_MESSAGE) return null;
  const word = tidyTarget(reply.word, language).replace(/[.!?…,]+$/u, "");
  const range = word ? findExactTermRange(text, word) : null;
  return {
    key,
    meaning,
    text,
    ...(range ? { word: { text: text.slice(range.start, range.end), translation: tidyEnglish(reply.wordInEnglish) } } : {}),
    wrongWords: range ? distinct(reply.wrongWords.map((wrong) => tidyTarget(wrong, language)), word) : [],
    reaction: { text: reaction, translation: tidyEnglish(reply.reactionInEnglish), face: reply.reactionFace },
  };
}

const SAME_WORDS = 0.75;

function words(text: string) {
  return new Set(normalizeAnswer(text).split(/\s+/u).filter(Boolean));
}

/** True when a message is one L2 already sent, word for word or nearly. */
export function alreadySaid(message: string, said: string[]) {
  const mine = words(message);
  return said.some((earlier) => {
    const theirs = words(earlier);
    const shared = [...mine].filter((word) => theirs.has(word)).length;
    const all = new Set([...mine, ...theirs]).size;
    return all > 0 && shared / all >= SAME_WORDS;
  });
}

export function writtenExchange(output: WriterOutput, input: { writingId: string; topic: string; language: LanguageCode; said: string[] }) {
  const key = input.writingId;
  const text = tidyTarget(output.message, input.language);
  const replies = output.replies.flatMap((reply, at) => replyFrom(reply, `${key}-${at + 1}`, input.language) ?? []);
  const unique = [...new Map(replies.map((reply) => [normalizeAnswer(reply.text), reply])).values()].slice(0, REPLIES);
  const learned = output.learned.map(tidyEnglish).filter((fact) => fact && fact.length <= 120);
  const usable = text && text.length <= LONGEST_MESSAGE && !GENDERED[input.language].test(text) && !alreadySaid(text, input.said)
    && unique.length >= FEWEST_REPLIES;
  const exchange: ZoneExchange | null = usable
    ? { key, kind: "written", topic: input.topic, line: { text, translation: tidyEnglish(output.messageInEnglish), face: output.face }, replies: unique }
    : null;
  return { exchange, learned };
}
