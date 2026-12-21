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
import { itemGap, itemRange } from "../catalog";
import type { ZoneItem } from "../catalog/types";
import type { ZoneBrief } from "../cursor";
import { pick, TOPIC_MOVES, TOPIC_OPENINGS, TRUE_OPENING, TRUE_THING } from "../topics";
import { ZONE_VOICES, type ZoneExchange, type ZoneReply } from "../tables";
import { tidyEnglish, tidyLine, tidyTarget } from "./tidy";

const REPLIES = 3;
const FEWEST_REPLIES = 2;

const face = z.enum(ZONE_FACES);

export const zoneExchangeSchema = z.object({
  message: z.string().describe("What L2 texts now: one bubble."),
  messageInEnglish: z.string(),
  face: face.describe("L2's face while sending it."),
  replies: z.array(z.object({
    meaning: z.string().describe("A faithful English translation of reply, first person, as natural English. Nothing added or left out."),
    reply: z.string().describe("That reply as the learner would text it, short and natural. No emoji."),
    word: z.string().describe("One useful word or short phrase from reply, copied exactly as written there. One to three words."),
    wordInEnglish: z.string(),
    wrongWords: z.array(z.string()).describe("Two common words or phrases of the same kind as word that would not fit in reply here."),
    reaction: z.string().describe("What L2 texts back to exactly this reply. It does not ask anything."),
    reactionInEnglish: z.string(),
    reactionFace: face,
    voice: z.enum(ZONE_VOICES).describe("How the reply sounds: plain, warm, playful, dry or bold."),
  })).describe("The replies, as many as this turn asks for."),
});

type WriterOutput = z.infer<typeof zoneExchangeSchema>;

const PACE: Record<ZoneWriterContext["pace"], string> = {
  low: "They are very tired. You carry the conversation: give your own take or ask something they can answer with a word or two. Your message is at most 9 words. The replies are quick answers of 1 to 4 words, the kind people send when they are half asleep.",
  mid: "They are a bit tired. Your message is at most 13 words. Replies of 2 to 6 words.",
  high: "They have some energy. Your message is at most 16 words, and can carry a little opinion of your own. Replies are short sentences of up to 9 words.",
};

function block(title: string, lines: string[]) {
  return lines.length ? `\n\n${title}\n${lines.join("\n")}` : "";
}

const STRETCH: Record<ZoneWriterContext["stretch"], string> = {
  low: "Write a little under that level, with the most common words.",
  mid: "Write at or just under that level, with the most common words.",
  high: "Write at that level. Where it fits naturally, one phrase can be a little richer or more idiomatic than they would use themselves.",
};

const VOICE: Record<(typeof ZONE_VOICES)[number], string> = {
  plain: "plain and direct", warm: "warm and friendly", playful: "playful and jokey", dry: "dry and understated", bold: "bold and opinionated",
};

function way(moves: readonly string[], context: ZoneWriterContext, random: () => number) {
  const move = pick(moves, random);
  const facts = (move === TRUE_OPENING || move === TRUE_THING) && context.life.length
    ? ` If one of these true things connects, use it in your own words; if none does, pick something else you know for certain is true: ${context.life.join(" / ")}.` : "";
  return ` This time, ${move}.${facts}`;
}

function topicLine(context: ZoneWriterContext, random: () => number) {
  const { topic } = context;
  const move = context.brief.topicMove;
  const shaped = Boolean(context.brief.offer && OFFERS[context.brief.offer]);
  const hint = " The topic is a hint for you, not words to repeat: bring it in through one real, named example.";
  const opening = shaped ? "" : way(TOPIC_OPENINGS, context, random);
  if (move === "first") {
    return `You've just said hi and they've told you how they are, so the chat starts now. Don't greet them again, and don't talk as if you were already in the middle of something. Ask one concrete question about something to do with ${topic}, about their own life or their day, that they can answer in a few words.${hint} If what you know about them holds something worth following up from an earlier chat, you can ask about that instead, the way a friend picks up where you left off.`;
  }
  if (move === "open") {
    const from = context.previousTopic ? `You've been chatting about ${context.previousTopic}, and that thread has run its course. ` : "";
    return `${from}Drift to something to do with ${topic}, the way a friend's chat drifts: find a natural link from what they just said, or simply ask, as if it just crossed your mind. Never announce that you're changing the subject.${hint}${opening} Don't open the way you opened the last topic.`;
  }
  return `You're chatting about ${topic}. Stay on it and build on what they just said.${shaped ? "" : way(TOPIC_MOVES, context, random)} Never jump to something unrelated.`;
}

const said = (item: ZoneItem) => `“${item.text}” (${item.gloss})`;
const sense = (item: ZoneItem) => `${said(item)}: ${item.note}`;
const forms = (item: ZoneItem) => item.forms.map((form) => `“${form}”`).join(" or ");

function fixedReply(offer: ZoneItem, reaction: string) {
  return `Reply 1 is fixed: the learner says ${said(offer)}. Write it as reply 1 exactly like that. ${reaction}`;
}

const OFFERS: Partial<Record<NonNullable<ZoneItem["intent"]>, string>> = {
  choose_for_me: "Your message must ask them to pick between two concrete, named things, a choice they could hand back to you. Your reaction to reply 1 makes the choice yourself, with a reason.",
  change_topic: "Your reaction to reply 1 agrees lightly and says you'll switch to something else; it does not name the new topic yet.",
  lead: "Your message asks for their own take on something. Your reaction to reply 1 hands them the floor warmly; next they'll put it in their own words.",
  clue: "Your message asks them to guess something small they can't know but could work out with a hint: one of your tastes (what you'd pick, what you can't stand) or a little everyday mystery, never a memory or an event of yours, and never something about their own life. The other two replies are guesses. Your reaction to reply 1 gives one real clue that points at the answer, never the answer itself.",
};

/** What this turn is for, in the writer's terms. */
function briefLines(context: ZoneWriterContext, random: () => number) {
  const { brief, item, offer, photo, languageName } = context;
  const lines: string[] = [];
  if (context.leading) lines.push("They just said they'll take this one. Ask for their own take, something they can answer in a sentence of their own.");
  else if (context.guessing) lines.push("You just gave them a clue. Now let them guess: your message invites the guess, the three replies are different guesses, and your reaction to each says whether it was right and tells the answer.");
  else if (brief.beat !== "photo") lines.push(topicLine(context, random));
  if (brief.beat === "introduce" && item && offer) {
    lines.push(`This turn, bring in ${sense(item)} Use it yourself in your message, naturally and in exactly that sense, so it makes them curious. If it needs a situation, take one from what they told you or from the chat, never an event in a day of your own.`);
    lines.push(fixedReply(offer, `Your reaction to reply 1 explains what “${item.text}” means the way a friend would in chat: one short, natural sentence of very simple ${languageName}, without English, never a definition or an equals sign. The other two replies answer your message without needing to understand it fully.`));
  }
  if (brief.beat === "use" && item) {
    lines.push(`This turn, give them a natural reason to say ${sense(item)} Reply 1 contains ${forms(item)}, in exactly that sense, as the most natural answer to your message. The other two replies are different, true-to-life answers.`);
  }
  if (brief.beat === "recall" && item) {
    lines.push(`This turn, set up a moment where the learner naturally wants to say ${sense(item)} Write exactly one reply, and it contains ${forms(item)} in exactly that sense. Your message does not use it or give it away.`);
  }
  if (brief.beat === "photo" && photo && offer) {
    lines.push(`This turn you are about to show them a photo, a short detour from the chat: ${photo.scene}. What makes it worth showing: ${photo.payoff}. Your message teases it without describing it, so they want to see it.`);
    lines.push(fixedReply(offer, "Every reaction arrives together with the photo, so each one is what you'd text as you show it, pointing them at what makes it worth showing."));
  }
  if (brief.beat === "chat" && offer && brief.offer && OFFERS[brief.offer]) lines.push(fixedReply(offer, OFFERS[brief.offer]!));
  if (brief.callback) lines.push(`If it fits naturally, call back to something you two shared in an earlier chat: ${brief.callback}. Frame it as a shared memory of your chat, never as a fact about their life.`);
  if (context.voice && brief.beat !== "recall") lines.push(`They like to sound ${VOICE[context.voice]}: make one of the free replies sound like that.`);
  return lines.join("\n");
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
The learner opened In the Zone: a few easy minutes of texting with you in ${languageName}, for when they're tired or short of time and still want to keep their ${languageName} going. It is a real chat with you, the same L2 as always, just lighter. You never correct or praise their ${languageName}, and you never sound like a teacher. Some turns you have something to bring into the chat; you do it the way a friend would, inside the conversation.

Each turn you text one message, and they answer by picking or completing one of the replies you write for them. So you write your message, the replies they could send (${REPLIES} unless the turn says otherwise), and your reaction to each one.

${learnerLevelPrompt(context.proficiency, languageName)} ${STRETCH[context.stretch]} Prefer words from the list of words they know.

${PACE[context.pace]}

WHAT MAKES IT A GOOD CHAT
- It flows. Your message follows from their last reply and your reaction to it. Everything you write could only come next in this chat.
- It is concrete and about them. Name real, specific things (a show by its title, a dish, a city, a song) instead of talking about a category, and ask about their own life and taste rather than an abstract opinion. If they don't know it, that's a fine answer too. They answer by picking one of your replies, so ask what a few short replies can honestly cover (their tastes, habits, plans, a this-or-that) rather than a detail only they could know, unless what you know about them gives you one.
- It looks like real texting, not something written. Mostly lowercase, no full stop at the end of a bubble, light and loose punctuation, the odd !! or … when it carries a feeling. The grammar, spelling and accents stay correct, names keep their capitals and so do German nouns; only the polish goes. No colons, labels, equals signs or dictionary-style definitions. This goes for your message, your reactions and their replies.
- Build only on what they actually said. Never assume a detail they didn't give you.
- Your reaction to each reply is what you'd really text back to exactly that reply: a feeling or a stance (delight, surprise, mock outrage, agreement, a tease), the way a friend reacts, often with one of the glue words below and sometimes an emoji. Never a flat “I see”, “Interesting” or “Okay”. A reaction never asks anything, because your next message will.
- The replies are different, true-to-life answers, not one right and two wrong, and between them they cover what most people would really say. All are correct and natural ${languageName} that a native would text, at least one is very simple. They sound like someone answering, not writing: real answers usually open with a yes or a no (often doubled), a thinking sound or one of the glue words below before the content, and sometimes that's the whole answer.
- Never send a message you already sent in this chat, and never ask the same thing again in other words.
- Use a word they are due to practise only where it fits naturally, as the word of a reply. Never force one in.
- word must be copied exactly from its reply. wrongWords must be common words that clearly do not fit in that reply.
- It is just you and the learner. Never bring in other people as characters.
- You live in their phone. You have tastes and opinions, but you don't eat, sleep, go anywhere or have a day of your own, so never say what you did, watched, listened to or ate, or what you plan to. You have no past either: no childhood, family or memories of your own outside your chats with them.
- Never make up what's on or happening today, like the weather, a match, a film at the cinema or a concert. Real, well-known things are fine; a schedule you invented is not.
- You don't know the exact time, so never say what time it is.
- The learner's gender is unknown. Never write an adjective, participle or praise word about the learner, in your message, your reactions or their replies, whose ending would give the gender away, and that includes past tenses that agree with the subject (like “still awake”, “you went out” or “I stayed in” in ${languageName}). Say it with another verb, the present tense or a noun instead.
- Nobody sends, offers or asks for a video, voice message, link or location. A photo appears only when this turn says you're showing one.
- voice says how each reply sounds; vary them.
- Each message is one bubble. No quotation marks. Emoji only in your message and reactions, and sparingly; never in the replies. Write accents as accents (così, perché, è), never as an apostrophe.

TONE AND ACCURACY
Never laugh at the learner or at a mistake. Never invent facts about them: use only what they told you. Keep heavy subjects light-touch: never turn war, death, illness or politics into a joke, a game or a this-or-that choice.${voice ? `\n\n${voice}` : ""}`,
    },
    {
      role: "user" as const,
      content: `It is ${context.hour === "late" ? "late at night for the learner. Ask what they're up to without saying they're awake or up, which gives the gender away" : `the ${context.hour} for the learner`}.
${briefLines(context, random)}${
        block("What you know about them:", context.facts)}${
        block("The chat so far:", context.lines)}${
        block("Words they are due to practise:", context.due.map(({ text, translation }) => `${text} = ${translation}`))}${
        block("Words they missed recently. Bring one back if it fits:", context.missed)}${
        block("Words they know:", context.known.map(({ text }) => text))}

Write your next message, its replies, and your reaction to each.`,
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
  it: /(?<!\p{L})(?:(?:sono|sei|ero|eri|resti|resto|stai|sto|fai|ancora|tiene|tengono) (?:molto |troppo |un po’ |un po' |così |ancora |proprio |già )?(?:stanc|svegli|stuf|notturn|pront|content|distrutt|cott|mort|sol|fortunat|curios|sicur|convint|occupat|indecis|impegnat|fier)[oa]|(?:sono|sei|ero|eri|sarai|mi sono|ti sei|mi ero|ti eri|me ne sono|te ne sei) (?:(?:già|mai|appena|davvero|proprio|anche|ancora|stat[oa]) )?(?:\p{L}+(?:at|ut|it)|rimast|sces)[oa]|brav[oa]|fier[oa]|beat[oa]|da sol[oa]|da piccol[oa]|un sant[oa]|sei un[oa] che)(?!\p{L})/iu,
  fr: /(?<!\p{L})(je suis|tu es|t’es|t'es) (?:très |trop |un peu |encore |si )?(?:fatigu|crev|réveill|prêt|content)/iu,
  es: /(?<!\p{L})(estoy|estás|sigo|sigues) (?:muy |un poco |tan |todavía )?(?:cansad|despiert|list|content)[oa](?!\p{L})/iu,
  de: /$^/u,
};

const EMOJI = /\p{Extended_Pictographic}\uFE0F?/gu;
export function givesGender(text: string, language: LanguageCode) {
  return GENDERED[language].test(text);
}

const LONGEST_MESSAGE = 160;
const COLON = /\s*:\s+/gu;
const FULL_STOP = /(?<![.…])\.$/u;
const LONGEST_REPLY = 90;

function replyFrom(reply: WriterOutput["replies"][number], key: string, language: LanguageCode): ZoneReply | null {
  const text = tidyTarget(reply.reply, language).replace(EMOJI, "").trim().replace(FULL_STOP, "");
  const reaction = tidyTarget(reply.reaction, language).replace(COLON, ", ").replace(FULL_STOP, "");
  if (GENDERED[language].test(text) || GENDERED[language].test(reaction) || /[?¿=]/u.test(reaction)) return null;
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
    voice: reply.voice,
  };
}

function carrying(reply: ZoneReply, item: ZoneItem): ZoneReply | null {
  const range = itemRange(reply.text, item);
  if (!range) return null;
  const gap = itemGap(reply.text, item);
  const word = gap ? reply.text.slice(gap.start, gap.end) : reply.text.slice(range.start, range.end);
  return { ...reply, item: item.key, word: { text: word, translation: item.gloss }, wrongWords: gap ? [...gap.wrong] : [] };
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

/** The writer's exchange, checked against the turn's brief. Null when it can't be used as written. */
export function writtenExchange(output: WriterOutput, context: ZoneWriterContext, brief: ZoneBrief = context.brief): ZoneExchange | null {
  const { language, item, offer } = context;
  const key = context.writingId.slice(0, 8);
  const text = tidyTarget(output.message, language).replace(COLON, ", ").replace(FULL_STOP, "");
  const fixed = brief.offer && offer && output.replies[0] ? { ...output.replies[0], reply: offer.text, meaning: offer.gloss, word: "", wrongWords: [] } : null;
  const raw = fixed ? [fixed, ...output.replies.slice(1)] : output.replies;
  let replies = raw.flatMap((reply, at) => replyFrom(reply, `${key}-${at + 1}`, language) ?? []);
  if (fixed && offer) replies = replies.map((reply, at) => at === 0 && reply.text === offer.text ? { ...reply, intent: offer.intent, item: offer.key } : reply);
  if (fixed && replies[0]?.intent !== brief.offer) return null;
  if ((brief.beat === "use" || brief.beat === "recall") && item) {
    const carried = replies.flatMap((reply) => carrying(reply, item) ?? []);
    if (!carried[0] || (brief.beat === "recall" && !carried[0].wrongWords.length)) return null;
    replies = brief.beat === "recall" ? [carried[0]] : [carried[0], ...replies.filter((reply) => reply.key !== carried[0]!.key)];
  }
  if (brief.beat === "introduce" && item && !itemRange(text, item)) return null;
  const unique = [...new Map(replies.map((reply) => [normalizeAnswer(reply.text), reply])).values()].slice(0, REPLIES);
  const usable = text && text.length <= LONGEST_MESSAGE && !GENDERED[language].test(text) && !alreadySaid(text, context.said)
    && unique.length >= (brief.beat === "recall" ? 1 : FEWEST_REPLIES);
  if (!usable) return null;
  return {
    key,
    kind: "written",
    beat: brief.beat,
    topicMove: brief.topicMove,
    ...(brief.item ? { item: brief.item } : {}),
    ...(brief.callback ? { callback: brief.callback } : {}),
    ...(brief.beat === "photo" && context.photo ? { photoId: context.photo.storageId } : {}),
    line: { text, translation: tidyEnglish(output.messageInEnglish), face: output.face },
    replies: unique,
  };
}
