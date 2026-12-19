import type { Doc } from "../../_generated/dataModel";
import type { QueryCtx } from "../../_generated/server";
import { localMinuteAt } from "../../platform/time/local_calendar";
import { LANGUAGES } from "../../../shared/learning-profile/languages";
import { assignedAccessPlanKey } from "../access/plans";
import { learnerTimeZone } from "../learning_profile/clock";
import { readMemory } from "./sessions";
import { libraryWords } from "./library_words";
import { hourOf, topicStage } from "./topics";

const DUE_WORDS = 4;
const KNOWN_WORDS = 30;
const RECENT_LINES = 16;
const LOW_ENERGY = 0.35;
const HIGH_ENERGY = 0.65;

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
      proficiency: profile.proficiency ?? 1,
      accessPlanKey: await assignedAccessPlanKey(ctx, profile.userId),
    },
  };
}

function spoken(session: Session) {
  return session.messages.slice(-RECENT_LINES).map((message) => `${message.from === "l2" ? "L2" : "Learner"}: ${message.text}`);
}

export function energyBand(energy: number) {
  return energy < LOW_ENERGY ? "low" : energy < HIGH_ENERGY ? "mid" : "high";
}

export async function writerContext(ctx: QueryCtx, session: Session) {
  const context = await learner(ctx, session);
  if (!context) return null;
  const { profile, basics } = context;
  const first = session.messages.length === 0 && session.ahead.length === 0;
  const [memory, words] = await Promise.all([
    readMemory(ctx, profile._id),
    libraryWords(ctx, { learningProfileId: profile._id, due: DUE_WORDS, known: KNOWN_WORDS, avoid: new Set(session.settledTerms), now: session.updatedAt }),
  ]);
  return {
    ...basics,
    hour: hourOf(localMinuteAt(session.updatedAt, learnerTimeZone(profile))),
    energy: energyBand(session.flow.energy),
    first,
    ...topicStage(session.topics, session.flow.written, first),
    anchor: String(session._id),
    turn: session.flow.turn,
    facts: memory?.facts ?? [],
    lines: spoken(session),
    said: [...session.messages.filter((message) => message.from === "l2").map((message) => message.text), ...session.ahead.map((exchange) => exchange.line.text)],
    due: words.due,
    known: words.known,
    missed: session.missedWords,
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
    tired: session.flow.energy < LOW_ENERGY,
    next: session.ahead[1]?.line.text ?? null,
  };
}

export type ZoneWriterContext = NonNullable<Awaited<ReturnType<typeof writerContext>>>;
export type ZoneReplyContext = NonNullable<Awaited<ReturnType<typeof replyContext>>>;
