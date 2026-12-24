import { ConvexProvider } from "convex/react";
import { createElement } from "react";
import { convexTest } from "convex-test";
import { convexTestModules, seedTestAccount } from "../convex/platform/testing/account.fixture";
import schema from "../convex/schema";
import { outside, setAiHealth } from "./edges";
import { openApp } from "./engine/app";
import { holdClock } from "./engine/clock";
import { liveConvex, watchedModules } from "./engine/convex";
import { fenceNetwork, seedChance, type Tape } from "./engine/outside";
import { eraseDevice } from "./native/expo-sqlite/kv-store";
import { changeAppState } from "./native/react-native";
import { screensFor } from "./screens";

export { rules } from "./rules";

const TIME_ZONE = "Europe/Rome";
const ROME_IN_JULY = "+02:00";

/** L2 with a signed-in Italian learner on Home, the real backend in memory and a held clock. */
export async function open({ seed, at, tape }: { seed: number; at: string; tape?: Tape }) {
  process.env.TZ = TIME_ZONE;
  process.env.OPENROUTER_API_KEY = tape ? experimentsKey() : "headless";
  const { modules, writes } = await watchedModules(convexTestModules);
  const clock = holdClock(Date.parse(`2026-07-16T${at}:00${ROME_IN_JULY}`));
  const network = fenceNetwork(outside(tape));
  const freeChance = seedChance(seed);
  eraseDevice();
  const t = convexTest(schema, modules);
  const { learner, learningProfileId } = await seedTestAccount(t, { now: clock.now(), profilePatch: { budgetTimeZone: TIME_ZONE } });
  const convex = liveConvex(learner, { finishScheduled: () => t.finishInProgressScheduledFunctions(), writes });
  return await openApp({
    screens: screensFor(learningProfileId),
    start: "home",
    clock,
    events: {
      background: () => changeAppState("background"),
      foreground: () => changeAppState("active"),
      offline: convex.loseConnection,
      online: convex.regainConnection,
      "connection-drops": () => { convex.loseConnection(); convex.regainConnection(); },
      "ai-down": () => setAiHealth("down"),
      "ai-slow": () => setAiHealth("slow"),
      "ai-well": () => setAiHealth("well"),
    },
    around: (children) => createElement(ConvexProvider, { client: convex.client, children }),
    refresh: convex.refresh,
    blocked: network.blocked,
    close() {
      clock.release();
      network.release();
      freeChance();
    },
  });
}

function experimentsKey() {
  const key = process.env.OPENROUTER_EXPERIMENTS_API_KEY;
  if (!key) throw new Error("--live needs OPENROUTER_EXPERIMENTS_API_KEY (the shell or .env.experiments.local). It never uses the app's key.");
  return key;
}
