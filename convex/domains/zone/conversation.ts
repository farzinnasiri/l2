import { findExactTermRange } from "../../../shared/practice/recall";
import { shuffleDeterministically } from "../../../shared/practice/deterministic_shuffle";
import { ZONE_SAYS, type ZoneOutcome, type ZoneReplyView, type ZoneSay, type ZoneTurnView } from "../../../shared/zone/model";
import type { ZoneExchange, ZoneFlow, ZoneReply } from "./tables";

export const ZONE_FLOW = {
  answersBeforeCredit: 3,
  firstCredit: 0.75,
  creditPerAnswer: 0.25,
  creditCeiling: 2,
  moreAnswers: 4,
  rightsBeforeHarder: 2,
} as const;

const SAY_FROM_ENERGY = [0.3, 0.55, 0.8] as const;
const QUICK_MS: Record<ZoneSay, number> = { tap: 6_000, fill: 9_000, type: 20_000, write: 45_000 };
const ENERGY_AFTER: Record<ZoneOutcome, { quick: number; slow: number }> = {
  right: { quick: 0.12, slow: 0.03 },
  close: { quick: 0, slow: -0.03 },
  miss: { quick: -0.12, slow: -0.12 },
  skip: { quick: -0.15, slow: -0.15 },
};

export function creditsFor(answered: number) {
  if (answered < ZONE_FLOW.answersBeforeCredit) return 0;
  return Math.min(ZONE_FLOW.creditCeiling, ZONE_FLOW.firstCredit + (answered - ZONE_FLOW.answersBeforeCredit) * ZONE_FLOW.creditPerAnswer);
}

const clamp = (value: number) => Math.round(Math.max(0, Math.min(1, value)) * 100) / 100;

export function nextEnergy(energy: number, outcome: ZoneOutcome, say: ZoneSay, tookMs: number) {
  const change = ENERGY_AFTER[outcome];
  return clamp(energy + (tookMs <= QUICK_MS[say] ? change.quick : change.slow));
}

function sayAllowed(say: ZoneSay, flow: Pick<ZoneFlow, "typing" | "writing">) {
  if (say === "write") return flow.typing && flow.writing;
  if (say === "type") return flow.typing;
  return true;
}

function sayAtEnergy(energy: number) {
  return ZONE_SAYS[SAY_FROM_ENERGY.filter((threshold) => energy >= threshold).length]!;
}

export function startingSay(energy: number, flow: Pick<ZoneFlow, "typing" | "writing">): ZoneSay {
  const wanted = ZONE_SAYS.indexOf(sayAtEnergy(energy));
  return ZONE_SAYS.slice(0, Math.min(wanted, 1) + 1).findLast((say) => sayAllowed(say, flow)) ?? "tap";
}

export function nextSay(flow: Pick<ZoneFlow, "say" | "energy" | "rightInRow" | "typing" | "writing">): ZoneSay {
  const now = ZONE_SAYS.indexOf(flow.say);
  const wanted = ZONE_SAYS.indexOf(sayAtEnergy(flow.energy));
  const step = wanted > now && flow.rightInRow >= ZONE_FLOW.rightsBeforeHarder ? 1 : wanted < now ? -1 : 0;
  const say = ZONE_SAYS[now + step]!;
  return sayAllowed(say, flow) ? say : ZONE_SAYS.slice(0, now + step).findLast((easier) => sayAllowed(easier, flow)) ?? "tap";
}

export function advance(flow: ZoneFlow, outcome: ZoneOutcome, now: number): ZoneFlow {
  const energy = nextEnergy(flow.energy, outcome, flow.say, now - flow.turnStartedAt);
  const rightInRow = outcome === "right" ? flow.rightInRow + 1 : 0;
  const moved = { ...flow, energy, rightInRow };
  const say = nextSay(moved);
  return {
    ...moved,
    say,
    rightInRow: say !== flow.say ? 0 : rightInRow,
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

export function turnView(exchange: ZoneExchange, flow: ZoneFlow): ZoneTurnView {
  const key = `${flow.turn}:${exchange.key}`;
  const say = exchange.kind === "closing" ? "tap" : flow.say;
  const replies = exchange.replies.map((reply) => replyView(reply, say, `${key}:${reply.key}`));
  return {
    key,
    turn: flow.turn,
    line: exchange.line,
    say,
    closing: exchange.kind === "closing",
    replies: exchange.kind === "closing" ? replies : shuffleDeterministically(replies, key),
  };
}
