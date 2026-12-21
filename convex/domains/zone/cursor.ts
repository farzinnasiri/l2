import type { ZoneIntent } from "./catalog/types";
import type { ZoneAgenda, ZoneBeat, ZoneFlow } from "./tables";
import type { ZoneHour } from "./topics";

const EXCHANGES_PER_TOPIC = 4;
const CHATS_BETWEEN_LESSONS = 1;
const RECALL_AFTER = 2;

export type ZoneBrief = {
  beat: ZoneBeat;
  topicMove: "first" | "open" | "continue";
  item?: string;
  offer?: ZoneIntent;
  callback?: string;
};

type State = Pick<ZoneFlow, "written" | "answered" | "effort" | "calm" | "onTopic" | "lastTeach" | "pending" | "offered">;

function topicMove(flow: State, first: boolean): ZoneBrief["topicMove"] {
  if (first) return "first";
  return flow.pending === "change_topic" || flow.onTopic >= EXCHANGES_PER_TOPIC ? "open" : "continue";
}

function lesson(flow: State, agenda: ZoneAgenda): Pick<ZoneBrief, "beat" | "item"> | null {
  if (flow.written - flow.lastTeach <= CHATS_BETWEEN_LESSONS) return null;
  for (const slot of agenda.slots) {
    const step = slot.steps[slot.done];
    if (!step || (step === "recall" && flow.written - slot.at < RECALL_AFTER)) continue;
    return { beat: step, item: slot.key };
  }
  return null;
}

function chatOffer(flow: State, move: ZoneBrief["topicMove"], hour: ZoneHour, random: () => number): ZoneIntent | undefined {
  if (move === "open" && random() < 0.4) return "choose_for_me";
  if (move === "continue" && flow.onTopic >= 2 && random() < 0.25) return "change_topic";
  if (!flow.calm && flow.effort === "tap" && hour !== "late" && flow.answered >= 3 && !flow.offered.includes("lead") && random() < 0.35) return "lead";
  return move === "open" && random() < 0.3 ? "clue" : undefined;
}

/** What the next exchange is for. Code decides; the writer only writes it. */
export function nextBrief(input: { flow: State; agenda: ZoneAgenda; first: boolean; hour: ZoneHour; random: () => number }): ZoneBrief {
  const { flow, agenda, random } = input;
  const move = topicMove(flow, input.first);
  if (input.first || flow.pending === "lead" || flow.pending === "clue") return { beat: "chat", topicMove: move };
  if (move !== "open") {
    const taught = lesson(flow, agenda);
    if (taught) return { ...taught, topicMove: move, ...(taught.beat === "introduce" ? { offer: "explain" as const } : {}) };
    if (agenda.photo && !agenda.photo.shown && flow.written >= 2 && random() < 0.5) return { beat: "photo", topicMove: move, offer: "show" };
  }
  const callback = agenda.callback && move === "continue" && flow.written >= 3 && random() < 0.3 ? agenda.callback : undefined;
  const offer = chatOffer(flow, move, input.hour, random);
  return { beat: "chat", topicMove: move, ...(offer ? { offer } : {}), ...(callback ? { callback } : {}) };
}
