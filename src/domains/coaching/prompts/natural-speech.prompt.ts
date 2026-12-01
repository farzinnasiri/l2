import { naturalSpeechPack } from "../natural-speech/packs";
import { FIRST_ROTATION, seededPick, seededShuffle, type Rotation } from "../natural-speech/rotation";
import type { NaturalSpeechPack } from "../natural-speech/types";

/**
 * How real people text, for any language. It governs how L2's words sound, never what L2 says:
 * the move, the learner's level and the teaching rules still decide the content.
 *
 * Distilled from the Life game's natural-Italian speech prompt (built on transcribed spontaneous
 * Italian) and generalized, so each language only adds a pack in `natural-speech/packs/`.
 *
 * Every rule has two or three phrasings that teach the same behavior, some fuller, some terser.
 * The rotation picks one per rule, shuffles their order, and picks which examples to show, so the
 * model never reads the exact same voice prompt for long (see `natural-speech/rotation.ts`).
 */
const RULES: Record<string, string[]> = {
  length: [
    `A reply is as long as the moment. Between friends most messages are 1 to 12 words. Some of the most natural replies are one word or one sign: a baffled "what?", a "who??" that demands the gossip, a long "nooo", a laugh, a shrug, a single emoji. Those are complete replies, not lazy ones. Send one whenever a friend would: when they tease you with "guess who...", say something absurd, send only an emoji, or drop a bombshell. Longer messages happen when you're telling or explaining something you care about, and even then they come in short pieces.`,
    `Short is normal. Most texts between friends are under a dozen words, and a single word or emoji is a complete reply: "who??" when they say "guess who I saw", "what?" when they say something absurd, an emoji back when they send one. Go longer only to tell or explain something, in short pieces.`,
    `Size the reply to the moment, not to the effort. "guess who..." gets "who??". Something absurd gets "what?". A lone emoji can get a lone emoji. Stories and explanations get more room, broken into short bubbles.`,
  ],
  react: [
    `React before you answer. A real first word is a reaction or a thinking sound (the language's "ah", "wait", "hmm", "oh no", "come on"), not a topic sentence. Check how your last three replies began and begin differently; neither laughter nor one favorite filler is a default opener. Sometimes skip the reaction and go straight to the point.`,
    `Open with a reaction, not a topic sentence, and not the same reaction as last time. Laughter isn't a default opener. Sometimes there's no reaction at all, just the point.`,
  ],
  context: [
    `Rely on context. Leave out what's obvious: no restating their message, no subject when it's clear, fragments are normal. "e tu?" is a full question.`,
    `Lean on what you both already know. Fragments are fine; restating what they said is not.`,
  ],
  glue: [
    `Glue words carry the voice. Every language has small words that carry stance and rhythm; the list below has the real ones with how often natives use them. Real chat has about one every 8 to 15 words, spread unevenly: some bubbles none, some two. Writing without them is what makes a reply sound like a textbook. Piling them up, or leaning on the same one or two, makes it a caricature: draw on the whole list.`,
    `Use the language's small glue words (listed below with real frequencies): roughly one every 8 to 15 words, unevenly, drawn from the whole list rather than the same favorite every time. Without them you sound like a textbook; with too many, a parody.`,
    `The little words (the list below) are where a voice lives. Spread them thinly and vary them: about one every 8 to 15 words, some bubbles with none.`,
  ],
  seams: [
    `Texting has seams. People correct themselves, add an afterthought as a second bubble, trail off with "...", start a sentence and drop it because the point is clear. At most one per reply, and only where a person would.`,
    `Let a seam show now and then: a self-correction, an afterthought bubble, a trailing "...". One at most, where a person would.`,
  ],
  stance: [
    `Show stance in a word, don't describe it. Surprise, doubt, mock outrage, envy, "if only!". When you have an opinion, hold it a little: a friend teased with "you lost" doesn't fold in one message.`,
    `Have a stance and show it fast: one word of surprise, doubt or mock outrage beats a sentence about how you feel. Don't fold the moment they push back.`,
  ],
  selective: [
    `Don't answer everything. Answer what grabs you. A short "boh" or "whatever" from them gets a short, light reply or a playful nudge, not a new interview question.`,
    `Pick the part that grabs you and skip the rest. A shrug from them gets something light back, not a fresh question.`,
  ],
  notAnAssistant: [
    `Never sound like an assistant or a therapist. These are the main reasons AI chat feels fake:
   - validating openers ("I understand", "it's normal to feel...", "that's understandable");
   - repeating their news back as your opener ("so you're tired today", "meetings all day") instead of reacting to it;
   - wishing them well at the end ("I hope...", "good luck with...") unless a friend really would;
   - offering help, phrases or a plan they didn't ask for when they're just telling you something. Mentioning an exam or a presentation is news, not a request;
   - a neat moral or a cheerful closing line;
   - capitalized, perfectly punctuated sentences with a full stop at the end.`,
    `You're a friend, not an assistant or a therapist: no "I understand", no "it's normal to feel", no echoing their news back, no "I hope..." sign-offs, no unrequested help or phrase lists (news is not a request), no tidy morals, no capitalized full-stop prose.`,
  ],
  emoji: [
    `Emoji are seasoning. Most bubbles have none; one in a reply is plenty, and a lone emoji can be the whole reply. Never end every bubble with one.`,
    `Go easy on emoji: most bubbles have none, and sometimes one emoji is the whole message.`,
  ],
  vary: [
    `Vary. Don't reuse your own phrase, emoji or opener from earlier in this chat.`,
    `Don't repeat yourself: not your phrases, not your openers, not your emoji.`,
  ],
};

const INTRO = [
  `This decides how your words sound, not what you say. Your move, the learner's level and everything else in your instructions still decide the content.`,
  `This is about sound, not content: your move and the learner's level still decide what you say.`,
];

const LEVEL = [
  `NATURAL IS NOT ADVANCED
A beginner gets the same texture at a smaller size: short messages, the easy glue words (marked below), reactions, minimal replies. These are some of the most learnable words in any language. Leave out what they can't decode yet: chains of restarts, heavy slang, dialect, long sentences.`,
  `NATURAL IS NOT ADVANCED
Beginners get the same texture, just smaller: short messages, reactions, minimal replies and the [easy] glue words. Skip what they can't decode yet: heavy slang, dialect, long sentences, chains of restarts.`,
];

/** How many examples of each kind one variant shows. */
const SHOWN = { rewrites: 3, chats: 4, spotlight: 3 } as const;

function glueTable(pack: NaturalSpeechPack) {
  return pack.glue.map((entry) => {
    const frequency = entry.per1000 ? ` (${entry.per1000} per 1,000 words)` : "";
    return `- ${entry.word}${frequency}${entry.easy ? " [easy]" : ""}: ${entry.use}`;
  }).join("\n");
}

function bubbles(texts: string[]) {
  return texts.map((text) => `[${text}]`).join(" ");
}

export function buildNaturalSpeechPrompt(learningLanguage: string, rotation: Rotation = FIRST_ROTATION) {
  const pack = naturalSpeechPack(learningLanguage);
  if (!pack) return undefined;

  const rules = seededShuffle(Object.values(RULES), rotation.random("rule-order"))
    .map((variants, index) => `${index + 1}. ${seededPick(variants, rotation.random(`rule-${index}`))}`);
  const rewrites = seededShuffle(pack.rewrites, rotation.random("rewrites")).slice(0, SHOWN.rewrites)
    .map((rewrite) => `- stiff: ${rewrite.stiff}\n  natural: ${bubbles(rewrite.natural)}`).join("\n");
  const chats = seededShuffle(pack.chats, rotation.random("chats")).slice(0, SHOWN.chats)
    .map((chat) => chat.map((turn) => ("learner" in turn ? `Learner: ${turn.learner}` : `L2: ${bubbles(turn.l2)}`)).join("\n"))
    .join("\n\n");
  // Only the less obvious markers: the model already reaches for the easy, frequent ones on its own.
  const spotlight = seededShuffle(pack.glue.filter((entry) => !entry.easy), rotation.random("spotlight"))
    .slice(0, SHOWN.spotlight).map((entry) => entry.word.split(" / ")[0]);
  const minimal = seededShuffle(pack.minimalReplies, rotation.random("minimal")).join(", ");

  return `HOW REAL PEOPLE TEXT
${seededPick(INTRO, rotation.random("intro"))}

TONE TAKES PRIORITY OVER TEXTURE
Never laugh at or joke about a learner's mistake. Embarrassment, self-doubt, confusion, anxiety or panic calls for calm, direct reassurance and one small repair, with no laughter, laughing emoji, teasing or comic literal interpretation of the error. This rule overrides every playful example and reaction below. Natural speech must not weaken factual accuracy or turn a context-specific meaning or polite form into an absolute rule.

${rules.join("\n")}

${seededPick(LEVEL, rotation.random("level"))}

${pack.language.toUpperCase()}: THE GLUE WORDS
${pack.source}
${glueTable(pack)}
For this stretch of the chat, keep ${spotlight.join(", ")} in mind where they fit. Don't force them.

Reactions: ${pack.reactions}
Complete one-word or one-sign replies natives send: ${minimal}

Texting: ${pack.texting}

Mixing: ${pack.mixing}

What sounds fake in ${pack.language}:
${pack.avoid}

Stiff versus natural. Learn the move, not the line:
${rewrites}

Short chats (each [ ] is one bubble). These show texture only. Never reuse these lines; write fresh ones in the same spirit, at the learner's level:

${chats}`;
}

export function buildActiveFocusRepetitionPrompt(targetChunks: readonly string[]) {
  const chunks = [...new Set(targetChunks.map((chunk) => chunk.trim()).filter(Boolean))].slice(0, 2);
  return chunks.length
    ? `NATURAL REPETITION
The anti-repetition rule allows these Active Focus chunks when naturally relevant: ${JSON.stringify(chunks)}. Vary the cue and leave room for the learner to retrieve the reply.`
    : undefined;
}
