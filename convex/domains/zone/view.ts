import type { Doc, Id } from "../../_generated/dataModel";
import type { QueryCtx } from "../../_generated/server";
import { localMinuteAt } from "../../platform/time/local_calendar";
import type { ZoneMessage } from "../../../shared/zone/model";
import { DAILY_CREDIT_CEILING, languageBatteryLevel } from "../learner_state/battery";
import { learnerTimeZone } from "../learning_profile/clock";
import { zoneItem } from "./catalog";
import { creditsFor, turnView } from "./conversation";
import { farewellAt } from "./farewell";
import { currentExchange, upcomingLine } from "./sessions";

type Session = Doc<"zoneSessions">;

function withToday(session: Session, credits: number | null) {
  const battery = session.battery!;
  const past = battery.dailyCredits.slice(0, -1);
  const today = credits === null ? 0 : Math.min(DAILY_CREDIT_CEILING, (battery.dailyCredits.at(-1) ?? 0) + credits);
  return languageBatteryLevel([...past, today], credits === null ? 0 : battery.lifeMinutes);
}

function batteryView(session: Session) {
  if (!session.battery) return null;
  return {
    morning: withToday(session, null),
    before: withToday(session, 0),
    now: withToday(session, creditsFor(session.flow.answered)),
    fullToday: (session.battery.dailyCredits.at(-1) ?? 0) >= DAILY_CREDIT_CEILING,
  };
}

/** The phrase to offer for saving at the end: what Zone taught this session, otherwise a word that needed work. */
export function newPhrase(messages: (ZoneMessage & { item?: string })[], language: Doc<"learningProfiles">["language"]) {
  const taught = messages.findLast((message) => message.from === "you" && zoneItem(language, message.item));
  const item = zoneItem(language, taught?.item);
  if (taught && item) {
    return { text: item.text, translation: item.gloss, example: { text: taught.correction ?? taught.text, translation: taught.translation ?? "" } };
  }
  const unsaved = messages.filter((message) => message.from === "you" && message.word && !message.word.saved && !message.levelUp);
  const message = unsaved.findLast((candidate) => candidate.outcome === "miss" || candidate.outcome === "close") ?? unsaved.at(-1);
  if (!message?.word) return null;
  return {
    text: message.word.text,
    translation: message.word.translation,
    example: { text: message.correction ?? message.text, translation: message.translation ?? "" },
  };
}

export function practised(messages: ZoneMessage[]) {
  const words = new Map<string, { text: string; translation: string; outcome: ZoneMessage["outcome"]; level: number | null; saved: boolean; levelUp: ZoneMessage["levelUp"] | null }>();
  for (const message of messages) {
    if (message.from !== "you" || !message.word) continue;
    const key = message.word.text.toLocaleLowerCase();
    const before = words.get(key);
    words.set(key, {
      text: message.word.text,
      translation: message.word.translation,
      outcome: message.outcome,
      level: message.word.level ?? null,
      saved: message.word.saved,
      levelUp: message.levelUp ?? before?.levelUp ?? null,
    });
  }
  return [...words.values()];
}

async function photoUrls(ctx: Pick<QueryCtx, "storage">, ids: (Id<"_storage"> | undefined)[]) {
  const unique = [...new Set(ids.filter((id): id is Id<"_storage"> => Boolean(id)))];
  const urls = await Promise.all(unique.map(async (id) => [id, await ctx.storage.getUrl(id)] as const));
  return new Map(urls);
}

export async function sessionView(ctx: Pick<QueryCtx, "storage">, session: Session, profile: Doc<"learningProfiles">) {
  const exchange = currentExchange(session, profile);
  const urls = await photoUrls(ctx, [exchange?.photoId, ...session.messages.map((message) => message.photoId)]);
  const messages = session.messages.map(({ photoId, ...message }) => {
    const photo = photoId ? urls.get(photoId) : null;
    return photo ? { ...message, photo } : message;
  });
  const levels = new Map(session.messages.flatMap((message) => message.levelUp ? [[message.levelUp.term, message.levelUp]] : []));
  return {
    sessionId: session._id,
    status: session.status,
    turn: session.flow.turn,
    messages,
    now: exchange && !session.waiting ? turnView(exchange, session.flow, (exchange.photoId && urls.get(exchange.photoId)) || null) : null,
    upcoming: session.waiting ? null : upcomingLine(session, profile),
    waiting: session.waiting ? { key: session.waiting.key, text: session.waiting.text, at: session.waiting.at } : null,
    answered: session.flow.answered,
    battery: batteryView(session),
    levelUps: [...levels.values()],
    newPhrase: newPhrase(session.messages, profile.language),
    practised: practised(session.messages),
    replies: {
      right: session.messages.filter((message) => message.from === "you" && message.outcome === "right").length,
      fixed: session.messages.filter((message) => message.from === "you" && (message.outcome === "close" || message.outcome === "miss")).length,
    },
    farewell: farewellAt(localMinuteAt(session.updatedAt, learnerTimeZone(profile)), profile.language),
  };
}
