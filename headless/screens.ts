import { usePaginatedQuery } from "convex/react";
import { api } from "@backend/_generated/api";
import type { Id } from "@backend/_generated/dataModel";
import { useState } from "react";
import { useCoachConversation } from "@/domains/coaching/use-coach-conversation";
import { useZoneInvitation } from "@/domains/zone/use-zone-invitation";
import { useZoneSession } from "@/domains/zone/use-zone-session";
import { choose, press, rarely, shown, write, type Screen } from "./engine/app";

/** Each screen is the hook the app draws, with the state a person sees and the controls they are offered. */
export function screensFor(learningProfileId: Id<"learningProfiles">) {
  let chosenChat: Id<"coachSessions"> | null = null;

  function useHome(go: (screen: string) => void) {
    const invitation = useZoneInvitation(learningProfileId);
    const { results: chats } = usePaginatedQuery(api.domains.coaching.interface.listHistory, { learningProfileId }, { initialNumItems: 20 });
    const chat = (id: typeof chosenChat) => { chosenChat = id; go("chat"); };
    return shown({ zone: !invitation ? "not offered" : invitation.carryOn ? "carry on" : "start", chats: chats.length }, {
      zone: Boolean(invitation) && press(() => go("zone")),
      chat: press(() => chat(null)),
      reopen: chats.length > 0 && press(() => chat(chats[0]!.coachSession.id)),
    });
  }

  function useChat(go: (screen: string) => void) {
    const [coachSessionId, selectSession] = useState(chosenChat);
    const { messages, pending, busy, recoveredDraft, turns, submit, discardFailedTurn } = useCoachConversation({ learningProfileId, coachSessionId, selectSession });
    const failure = pending?.failure;
    return shown({
      conversation: coachSessionId,
      recoveredDraft,
      waitingForReply: Boolean(pending && !failure),
      failure: failure ?? null,
      thread: [...messages.map(({ _id, role, content }) => ({ key: String(_id), from: role, text: content })),
        ...(pending ? [{ key: "sending", from: "user", text: pending.content }] : [])],
    }, {
      say: !busy && !pending && (!coachSessionId || turns !== undefined) && write(["ciao", "vorrei un caffè", "boh"], (content) => submit({ content })),
      retry: Boolean(failure && pending) && press(() => submit(pending!, pending!)),
      discard: Boolean(failure) && press(discardFailedTurn),
      home: rarely(press(() => go("home"))),
    });
  }

  function useZone(go: (screen: string) => void) {
    const session = useZoneSession(learningProfileId);
    const { view, over, failed, choosing, reply } = session;
    const home = rarely(press(() => go("home")));
    if (!view) return shown({ stage: failed ? "failed" : "opening" }, { home, retry: failed && press(session.open) });
    const battery = view.battery && { before: view.battery.before, now: view.battery.now };
    if (over) {
      return shown({
        stage: "ending", conversation: view.sessionId, battery, says: view.farewell.title, offersToSave: view.newPhrase?.text ?? null,
      }, { home: press(() => go("home")), more: press(session.reopen) });
    }
    const spoken = choosing?.say === "tap" || choosing?.closing;
    const filling = choosing?.say === "fill" && reply;
    const writing = (choosing?.say === "type" || choosing?.say === "write") && reply;
    return shown({
      stage: "talking",
      conversation: view.sessionId,
      battery,
      asks: choosing?.say ?? null,
      saying: reply?.meaning ?? null,
      draft: session.draft,
      waitingForReply: Boolean(view.waiting),
      thread: session.rows.map(({ key, from, text, typing, draft, outcome, correction }) => ({
        key, from, text: typing ? "…" : draft ? `${draft.before}[${draft.filled ?? " "}]${draft.after}` : text,
        pending: Boolean(typing || draft), outcome, correction,
      })),
    }, {
      pick: choosing && !reply && choose(choosing.replies.map((option) => spoken ? option.text : option.meaning), (index) => session.pick(choosing.replies[index]!)),
      fill: filling && choose(filling.choices, (index) => session.fill(filling.choices[index]!)),
      type: writing && write([writing.gap?.word ?? writing.text, "boh"], session.setDraft),
      send: Boolean(writing && session.draft.trim()) && press(session.submit),
      help: Boolean(writing && !session.helped) && press(session.help),
      skip: Boolean(choosing && !choosing.closing) && rarely(press(session.skip)),
      finish: rarely(press(() => { if (session.finish() === "gone") go("home"); })),
      home,
    });
  }

  return { home: useHome, zone: useZone, chat: useChat } satisfies Record<string, Screen>;
}

export type Shown<Name extends keyof ReturnType<typeof screensFor>> = ReturnType<ReturnType<typeof screensFor>[Name]>["state"];
