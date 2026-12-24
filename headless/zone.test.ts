import { expect, it } from "vitest";
import { open } from "./project";

const KEEP_GOING = /^(ci penso io|ancora un po)/i;

async function writingTheirOwnReply() {
  for (let seed = 1; seed < 20; seed += 1) {
    const app = await open({ seed, at: "18:10" });
    let now = await app.perform("zone");
    for (let turn = 0; turn < 12; turn += 1) {
      const { pick, type } = now.controls;
      if (type) return app;
      if (pick) await app.perform(`pick ${pick.options!.findIndex((option) => KEEP_GOING.test(option)) + 1 || 1}`);
      else if (now.controls.fill) await app.perform("fill 1");
      now = app.look("typing yet?");
      if (!now.controls.type) now = await app.perform("wait 9s");
    }
    await app.close();
  }
  throw new Error("No chat offered the keyboard");
}

it("moves on within seconds when L2 is slow to answer a written reply, and never hides what they wrote", async () => {
  const app = await writingTheirOwnReply();
  await app.perform("type un po’");
  await app.perform("ai-slow");
  expect((await app.perform("send")).state).toMatchObject({ waitingForReply: true });
  await app.perform("relaunch");
  const reopened = await app.perform("zone");
  expect(JSON.stringify(reopened.state)).toContain("un po’");
  expect((await app.perform("wait 4s")).state).toMatchObject({ waitingForReply: false });
  await app.close();
});

it("carries on after someone finishes while L2 is still reading what they wrote, and then wants a bit more", async () => {
  const app = await writingTheirOwnReply();
  for (const step of ["type un po’ di pane", "send", "finish", "more"]) await app.perform(step);
  const { state } = await app.perform("wait 30s");
  await app.close();
  expect(state).toMatchObject({ asks: expect.any(String) });
  expect(JSON.stringify(state)).toContain("un po’ di pane");
});
