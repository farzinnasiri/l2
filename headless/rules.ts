import type { Moment } from "./engine/app";
import type { Rules } from "./engine/walk";
import type { Shown } from "./screens";

type Zone = Shown<"zone">;
type Stage<Name extends Zone["stage"]> = Extract<Zone, { stage: Name }>;

const zoneOf = (moment: Moment | undefined) => moment?.screen === "zone" ? moment.state as Zone : null;
const talking = (moment: Moment | undefined) => {
  const zone = zoneOf(moment);
  return zone?.stage === "talking" ? zone as Stage<"talking"> : null;
};
const conversationOf = (moment: Moment | undefined) => {
  const zone = zoneOf(moment);
  return zone && "conversation" in zone ? zone.conversation : null;
};
const chatOf = (moment: Moment | undefined) => moment?.screen === "chat" ? moment.state as Shown<"chat"> : null;
const offline = (trail: Moment[]) => trail.findLast(({ did }) => did === "offline" || did === "online")?.did === "offline";
const waitedFor = (trail: Moment[]) => trail.at(-1)!.did.startsWith("wait") && !offline(trail) ? trail.at(-1)!.at - trail.at(-2)!.at : 0;
const RECENT_BUBBLES = 40;
const ANSWERS = ["pick", "fill", "type"];

export const rules: Rules = {
  "Zone: after Finish, coming back starts a new conversation"(trail) {
    const finished = new Set<string>();
    return trail.every((moment, index) => {
      const before = conversationOf(trail[index - 1]);
      if (moment.did === "finish" && before) finished.add(before);
      if (moment.did === "more" && before) finished.delete(before);
      return !finished.has(talking(moment)?.conversation ?? "");
    });
  },

  "Zone: there is something to answer within 30 seconds"(trail) {
    const now = trail.at(-1)!;
    return waitedFor(trail) < 30_000 || !talking(now) || ANSWERS.some((name) => name in now.controls);
  },

  "Zone: a slow L2 never holds up a written reply"(trail) {
    return !talking(trail.at(-1))?.waitingForReply || waitedFor(trail) < 9_000;
  },

  "Zone: a failed opening can be tried again, and nothing stays opening"(trail) {
    return zoneOf(trail.at(-1))?.stage !== "opening" || !waitedFor(trail);
  },

  "Zone: every bubble appears once"(trail) {
    const keys = talking(trail.at(-1))?.thread.map((bubble) => bubble.key) ?? [];
    return new Set(keys).size === keys.length;
  },

  "Zone: nothing recently said disappears"(trail) {
    const [before, now] = [talking(trail.at(-2)), talking(trail.at(-1))];
    if (!before || before.conversation !== now?.conversation) return true;
    const still = new Set(now.thread.map((bubble) => bubble.key));
    const unanswered = before.thread.at(-1);
    return before.thread.slice(-RECENT_BUBBLES).every((bubble) => bubble.pending || still.has(bubble.key) || (bubble === unanswered && bubble.from === "l2"));
  },

  "Zone: the Battery never drops during a conversation"(trail) {
    const [before, now] = [zoneOf(trail.at(-2)), zoneOf(trail.at(-1))];
    if (!before || !now || !("battery" in before) || !("battery" in now) || before.conversation !== now.conversation) return true;
    return (now.battery?.now ?? 0) >= (before.battery?.now ?? 0);
  },

  "Zone: the keyboard only comes out after Ci penso io"(trail) {
    const now = talking(trail.at(-1));
    if (now?.asks !== "type" && now?.asks !== "write") return true;
    return trail.some((moment) => /^pick ci penso io/i.test(moment.did) && conversationOf(moment) === now.conversation);
  },

  "Chat: every message appears once"(trail) {
    const keys = chatOf(trail.at(-1))?.thread.map((message) => message.key) ?? [];
    return new Set(keys).size === keys.length;
  },

  "Chat: a sent message shows exactly once"(trail) {
    const now = trail.at(-1)!;
    const before = chatOf(trail.at(-2))?.thread.map((message) => message.key);
    if (!now.did.startsWith("say ") || !before) return true;
    const added = chatOf(now)?.thread.filter((message) => message.from === "user" && !before.includes(message.key)) ?? [];
    return added.length === 1 && now.did === `say ${added[0]!.text}`;
  },

  "Chat: a message is never sent twice"(trail) {
    const now = chatOf(trail.at(-1));
    if (!now?.conversation) return true;
    const said = trail.filter((moment) => moment.did.startsWith("say ") && [now.conversation, null].includes(chatOf(moment)?.conversation ?? null));
    return now.thread.filter((message) => message.from === "user").length <= said.length;
  },

  "Chat: nothing recently said disappears"(trail) {
    const [before, now] = [chatOf(trail.at(-2)), chatOf(trail.at(-1))];
    if (!before || !now || trail.at(-1)!.did === "discard") return true;
    const still = now.thread.map((message) => message.text);
    return before.thread.slice(-RECENT_BUBBLES).every((message) => still.includes(message.text));
  },

  "Chat: within three minutes a message is answered or can be sent again"(trail) {
    return !chatOf(trail.at(-1))?.waitingForReply || waitedFor(trail) < 180_000;
  },
};
