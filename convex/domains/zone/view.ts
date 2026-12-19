import type { Doc } from "../../_generated/dataModel";
import { localMinuteAt } from "../../platform/time/local_calendar";
import type { ZoneMessage } from "../../../shared/zone/model";
import { DAILY_CREDIT_CEILING, languageBatteryLevel } from "../learner_state/battery";
import { learnerTimeZone } from "../learning_profile/clock";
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

export function newPhrase(messages: ZoneMessage[]) {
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

export function sessionView(session: Session, profile: Doc<"learningProfiles">) {
  const exchange = currentExchange(session, profile);
  const levels = new Map(session.messages.flatMap((message) => message.levelUp ? [[message.levelUp.term, message.levelUp]] : []));
  return {
    sessionId: session._id,
    status: session.status,
    turn: session.flow.turn,
    messages: session.messages,
    now: exchange && !session.waiting ? turnView(exchange, session.flow) : null,
    upcoming: session.waiting ? null : upcomingLine(session, profile),
    waiting: session.waiting ? { key: session.waiting.key, text: session.waiting.text, at: session.waiting.at } : null,
    answered: session.flow.answered,
    battery: batteryView(session),
    levelUps: [...levels.values()],
    newPhrase: newPhrase(session.messages),
    practised: practised(session.messages),
    replies: {
      right: session.messages.filter((message) => message.from === "you" && message.outcome === "right").length,
      fixed: session.messages.filter((message) => message.from === "you" && (message.outcome === "close" || message.outcome === "miss")).length,
    },
    farewell: farewellAt(localMinuteAt(session.updatedAt, learnerTimeZone(profile)), profile.language),
  };
}
