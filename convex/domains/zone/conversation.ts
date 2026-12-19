import { findExactTermRange } from "../../../shared/practice/recall";
import { shuffleDeterministically } from "../../../shared/practice/deterministic_shuffle";
import type { ZoneOutcome, ZoneReplyView, ZoneSay, ZoneTurnView } from "../../../shared/zone/model";
import type { ZoneExchange, ZoneFlow, ZoneReply } from "./tables";

export const ZONE_FLOW = {
  answersBeforeCredit: 3,
  firstCredit: 0.75,
  creditPerAnswer: 0.25,
  creditCeiling: 2,
  moreAnswers: 4,
} as const;

const QUICK_MS = 6_000;
const SLOW_MS = 15_000;
const STRETCH_FAR = 0.7;

export function creditsFor(answered: number) {
  if (answered < ZONE_FLOW.answersBeforeCredit) return 0;
  return Math.min(ZONE_FLOW.creditCeiling, ZONE_FLOW.firstCredit + (answered - ZONE_FLOW.answersBeforeCredit) * ZONE_FLOW.creditPerAnswer);
}

const clamp = (value: number) => Math.round(Math.max(0, Math.min(1, value)) * 100) / 100;

/** How much the learner is asked to do: a tap unless they chose the keyboard. Speed never moves it. */
export function sayFor(exchange: Pick<ZoneExchange, "kind" | "beat">, flow: Pick<ZoneFlow, "effort" | "judge">): ZoneSay {
  if (exchange.kind !== "written") return "tap";
  const recall = exchange.beat === "recall";
  if (flow.effort === "tap") return recall ? "fill" : "tap";
  return recall || !flow.judge ? "type" : "write";
}

/** How far the language can stretch them. Quick, unaided answers raise it; misses, help and skips lower it. */
export function nextStretch(stretch: number, say: ZoneSay, outcome: ZoneOutcome, tookMs: number) {
  if (outcome === "skip") return clamp(stretch - 0.05);
  if (outcome === "miss") return clamp(stretch - 0.1);
  if (outcome === "close") return clamp(stretch - 0.03);
  const recalled = say !== "tap";
  if (tookMs <= QUICK_MS) return clamp(stretch + (recalled ? 0.08 : 0.03));
  return clamp(stretch + (tookMs > SLOW_MS ? -0.02 : recalled ? 0.04 : 0));
}

export const stretchedFar = (stretch: number) => stretch >= STRETCH_FAR;

export function advance(flow: ZoneFlow, say: ZoneSay, outcome: ZoneOutcome, now: number): ZoneFlow {
  const leftKeyboard = outcome === "skip" && (say === "type" || say === "write");
  return {
    ...flow,
    stretch: nextStretch(flow.stretch, say, outcome, now - flow.turnStartedAt),
    effort: leftKeyboard ? "tap" : flow.effort,
    turn: flow.turn + 1,
    answered: flow.answered + (outcome === "skip" ? 0 : 1),
    turnStartedAt: now,
  };
}

export function closingDue(flow: Pick<ZoneFlow, "answered" | "restAt">) {
  return flow.answered >= flow.restAt;
}

export function keepGoing(flow: ZoneFlow, now: number): ZoneFlow {
  return { ...flow, turn: flow.turn + 1, restAt: flow.answered + ZONE_FLOW.moreAnswers, turnStartedAt: now };
}

const BLANK = "＿＿＿";

function gapFor(reply: ZoneReply, say: ZoneSay) {
  if (say === "tap" || !reply.word) return null;
  if (say === "fill" && reply.wrongWords.length < 2) return null;
  const range = findExactTermRange(reply.text, reply.word.text);
  if (!range) return null;
  const word = reply.text.slice(range.start, range.end);
  const cue = say === "fill" ? BLANK : `${word.charAt(0)}${word.slice(1).split(/\s+/).map(() => BLANK).join(" ")}`;
  return { before: reply.text.slice(0, range.start), word, after: reply.text.slice(range.end), cue };
}

function replyView(reply: ZoneReply, say: ZoneSay, seed: string): ZoneReplyView {
  const gap = gapFor(reply, say);
  return {
    key: reply.key,
    meaning: reply.meaning,
    text: reply.text,
    gap,
    choices: gap && say === "fill" ? shuffleDeterministically([gap.word, ...reply.wrongWords.slice(0, 2)], seed) : [],
    reaction: reply.reaction,
  };
}

export function turnView(exchange: ZoneExchange, flow: ZoneFlow, photo: string | null = null): ZoneTurnView {
  const key = `${flow.turn}:${exchange.key}`;
  const say = sayFor(exchange, flow);
  const replies = exchange.replies.map((reply) => replyView(reply, say, `${key}:${reply.key}`));
  const focus = exchange.beat === "recall" && replies.length === 1 && replies[0]!.gap !== null;
  return {
    key,
    turn: flow.turn,
    line: exchange.line,
    say,
    closing: exchange.kind === "closing",
    focus,
    cue: focus && !stretchedFar(flow.stretch) ? exchange.replies[0]!.meaning : null,
    photo,
    replies: exchange.kind === "closing" ? replies : shuffleDeterministically(replies, key),
  };
}
