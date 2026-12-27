import type { Doc } from "../../_generated/dataModel";
import type { QueryCtx } from "../../_generated/server";
import { localMinuteAt } from "../../platform/time/local_calendar";
import { LANGUAGES } from "../../../shared/learning-profile/languages";
import { assignedAccessPlanKey } from "../access/plans";
import { learnerTimeZone } from "../learning_profile/clock";
import { intentItem, zoneItem } from "./catalog";
import { stretchedFar } from "./conversation";
import { nextBrief } from "./cursor";
import { missedWords, recentTraces } from "./journey";
import { libraryWords } from "./library_words";
import { seeded } from "./openers";
import { photoPremise } from "./photos";
import { readMemory } from "./sessions";
import { everydayLife } from "./catalog/life";
import { hourOf, shuffled, topicAt } from "./topics";
import { learnerFacts } from "../learning_profile/learner";

const DUE_WORDS = 4;
const KNOWN_WORDS = 30;
const RECENT_LINES = 16;
const RECENT_TRACES = 60;
const MISSED_WORDS = 6;
const STRETCH_LOW = 0.35;
const VOICE_FROM = 3;
const LIFE_FACTS = 3;

type Session = Doc<"zoneSessions">;

async function learner(ctx: QueryCtx, session: Session) {
  const profile = await ctx.db.get(session.learningProfileId);
  if (!profile) return null;
  return {
    profile,
    basics: {
      learningProfileId: profile._id,
      userId: profile.userId,
      language: profile.language,
      languageName: LANGUAGES[profile.language].label,
      level: learnerFacts(profile).level,
      accessPlanKey: await assignedAccessPlanKey(ctx, profile.userId),
    },
  };
}

function spoken(session: Session) {
  return session.messages.slice(-RECENT_LINES).map((message) => `${message.from === "l2" ? "L2" : "Learner"}: ${message.text}`);
}

function stretchBand(stretch: number) {
  return stretch < STRETCH_LOW ? "low" as const : stretchedFar(stretch) ? "high" as const : "mid" as const;
}

export async function writerContext(ctx: QueryCtx, session: Session, writingId: string) {
  const context = await learner(ctx, session);
  if (!context) return null;
  const { profile, basics } = context;
  const { flow, agenda } = session;
  const first = flow.written === 0;
  const hour = hourOf(localMinuteAt(session.updatedAt, learnerTimeZone(profile)));
  const brief = nextBrief({ flow, agenda, first, hour, random: seeded(`${session._id}:${writingId}`) });
  const topic = brief.topicMove === "open" ? flow.topic + 1 : flow.topic;
  const [memory, words, traces] = await Promise.all([
    readMemory(ctx, profile._id),
    libraryWords(ctx, { learningProfileId: profile._id, due: DUE_WORDS, known: KNOWN_WORDS, avoid: new Set(session.settledTerms), now: session.updatedAt }),
    recentTraces(ctx, profile._id, RECENT_TRACES),
  ]);
  const voice = [...(memory?.style ?? [])].sort((left, right) => right.count - left.count)[0];
  return {
    ...basics,
    writingId,
    hour,
    first,
    brief,
    topic: topicAt(session.topics, topic),
    previousTopic: brief.topicMove === "open" && topic > 0 ? topicAt(session.topics, flow.topic) : null,
    item: zoneItem(profile.language, brief.item),
    offer: brief.offer ? intentItem(profile.language, brief.offer) : null,
    photo: brief.beat === "photo" && agenda.photo ? { ...photoPremise(agenda.photo.premise)!, storageId: agenda.photo.storageId } : null,
    voice: voice && voice.count >= VOICE_FROM ? voice.voice : null,
    stretch: stretchBand(flow.stretch),
    pace: flow.calm ? "low" as const : flow.effort === "keys" ? "high" as const : "mid" as const,
    leading: flow.pending === "lead",
    guessing: flow.pending === "clue",
    anchor: String(session._id),
    turn: flow.turn,
    facts: memory?.facts ?? [],
    lines: spoken(session),
    said: [...session.messages.filter((message) => message.from === "l2").map((message) => message.text), ...session.ahead.map((exchange) => exchange.line.text)],
    due: words.due,
    known: words.known,
    missed: missedWords(traces).slice(0, MISSED_WORDS),
    life: shuffled(everydayLife(profile.language), seeded(`${writingId}:life`)).slice(0, LIFE_FACTS),
  };
}

export async function replyContext(ctx: QueryCtx, session: Session, waiting: NonNullable<Session["waiting"]>) {
  const context = await learner(ctx, session);
  const exchange = session.ahead[0];
  const reply = exchange?.replies.find((candidate) => candidate.key === waiting.reply);
  if (!context || !exchange || !reply) return null;
  return {
    ...context.basics,
    said: waiting.text,
    turn: session.flow.turn,
    anchor: String(session._id),
    key: waiting.key,
    line: exchange.line.text,
    meaning: reply.meaning,
    suggestion: reply.text,
    word: reply.word?.text ?? null,
    lines: spoken(session),
    tired: session.flow.calm,
    next: session.ahead[1]?.line.text ?? null,
  };
}

export type ZoneWriterContext = NonNullable<Awaited<ReturnType<typeof writerContext>>>;
export type ZoneReplyContext = NonNullable<Awaited<ReturnType<typeof replyContext>>>;
