/// <reference types="vite/client" />

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, internal } from "../../_generated/api";
import type { Id } from "../../_generated/dataModel";
import * as aiService from "../../platform/ai/service";
import * as generalConversation from "../../platform/ai/general_conversation";
import type { PushMessage } from "../../platform/push/expo";
import { learningPlanAccount } from "../learning_plan/plan_account.fixture";

const phone = "ExponentPushToken[learner-phone]";

describe("messages from L2 on the phone", () => {
  let pushed: PushMessage[];
  let goneDevice = false;

  beforeEach(() => {
    vi.useFakeTimers();
    pushed = [];
    goneDevice = false;
    vi.spyOn(aiService, "structuredOutput").mockResolvedValue({ message: "Ieri ci è sfuggito. Dieci minuti stasera?" });
    vi.spyOn(generalConversation, "runGeneralConversationTurn").mockResolvedValue({ content: "Perfetto, ti aspetto alle nove." });
    vi.stubGlobal("fetch", vi.fn(async (_url: string, init: { body: string }) => {
      const messages = JSON.parse(init.body) as PushMessage[];
      pushed.push(...messages);
      return new Response(JSON.stringify({
        data: messages.map(() => goneDevice
          ? { status: "error", message: "gone", details: { error: "DeviceNotRegistered" } }
          : { status: "ok", id: "ticket" }),
      }), { status: 200 });
    }));
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("sends a check-in the learner can answer from the notification, and L2's answer comes back the same way", async () => {
    const { t, learner, learningProfileId } = await learningPlanAccount();
    const at = (iso: string) => vi.setSystemTime(new Date(iso));
    const settle = () => t.finishAllScheduledFunctions(vi.runAllTimers);
    await learner.mutation(api.domains.notifications.interface.registerDevice, { token: phone, platform: "ios" });

    at("2027-05-03T08:00:00Z");
    await learner.mutation(api.domains.learning_plan.challenges_interface.start, { learningProfileId, challengeKey: "it_bar_restaurant" });
    at("2027-05-05T18:30:00Z");
    await t.mutation(internal.domains.coaching.check_ins_interface.sweep, {});
    await settle();

    expect(pushed).toMatchObject([{ to: phone, title: "L2", body: "Ieri ci è sfuggito. Dieci minuti stasera?", categoryId: "l2_message", data: { kind: "check_in" } }]);
    const { notificationId, replyKey, coachSessionId } = pushed[0]!.data as { notificationId: Id<"notifications">; replyKey: string; coachSessionId: Id<"coachSessions"> };

    expect(await t.mutation(api.domains.notifications.interface.reply, { notificationId, replyKey: "guessed", text: "Sì" })).toBe("not_found");
    expect(await t.mutation(api.domains.notifications.interface.reply, { notificationId, replyKey, text: "Sì, alle nove" })).toBe("sent");
    await settle();

    const turns = await learner.query(api.domains.coaching.interface.listTurns, { coachSessionId });
    expect(turns.map(({ role, content }) => [role, content])).toEqual([
      ["assistant", "Ieri ci è sfuggito. Dieci minuti stasera?"],
      ["user", "Sì, alle nove"],
      ["assistant", "Perfetto, ti aspetto alle nove."],
    ]);
    expect(pushed[1]).toMatchObject({ body: "Perfetto, ti aspetto alle nove.", categoryId: "l2_message", data: { kind: "l2_reply", coachSessionId } });
    expect(await learner.query(api.domains.coaching.check_ins_interface.getToday, { learningProfileId })).toBeNull();
    expect(await t.mutation(api.domains.notifications.interface.reply, { notificationId, replyKey, text: "Ancora" })).toBe("already_replied");

    goneDevice = true;
    const answer = pushed[1]!.data as { notificationId: Id<"notifications">; replyKey: string };
    await t.mutation(api.domains.notifications.interface.reply, { notificationId: answer.notificationId, replyKey: answer.replyKey, text: "A dopo" });
    await settle();
    const device = await t.run(async (ctx) => (await ctx.db.query("pushDevices").collect())[0]);
    expect(device?.disabledAt).toBeDefined();
  });
});
