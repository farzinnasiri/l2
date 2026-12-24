import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { Refused, type HeadlessApp, type Moment } from "./app";
import type { Tape } from "./outside";
import { describeBroken, walk, type Rules } from "./walk";

type Session = { seed: number; at: string; steps: string[]; live: boolean; tape: Tape };
export type HeadlessProject = {
  open: (options: { seed: number; at: string; tape?: Tape }) => Promise<HeadlessApp>;
  rules: Rules;
};

const HELP = `Use the app without a screen.

  start [--at 23:40] [--seed 1] [--live]   a new session; --live uses the real AI, taped and capped
  ls                                       what is on screen and what you can do
  do "<step>" ["<step>" ...]               act; any mix of controls, events, "wait 9s" and "relaunch"
  undo [steps]                             take the last steps back
  walk [times] [--from 1]                  use the app at random and look for a broken rule

A session is only its steps, replayed on every command, so after a code change "ls" shows the same path in the new code.
--session <name> keeps several apart.`;

const clockTime = (at: number) => new Date(at).toLocaleTimeString("en-GB", { hour12: false });

function lines(name: string, value: unknown): string[] {
  if (Array.isArray(value)) return [`${name}:`, ...value.map((item) => `  ${typeof item === "string" ? item : JSON.stringify(item)}`)];
  return [`${name}: ${typeof value === "string" ? value : JSON.stringify(value)}`];
}

function screenText(moment: Moment, events: string[]) {
  return [
    `${clockTime(moment.at)}  ${moment.screen}`,
    ...Object.entries(moment.state).flatMap(([name, value]) => lines(name, value)),
    "",
    "you can:",
    ...Object.entries(moment.controls).flatMap(([name, { options, samples }]) => options?.map((option, index) => `  ${name} ${index + 1}   ${option}`)
      ?? [`  ${name}${samples ? " <text>" : ""}`]),
    `  also: wait 9s, relaunch, ${events.join(", ")}`,
  ].join("\n");
}

/** Replays the session and returns the steps that were possible, so a refused step keeps everything before it. */
async function replay(project: HeadlessProject, session: Session, from: number) {
  const app = await project.open({ seed: session.seed, at: session.at, ...(session.live ? { tape: session.tape } : {}) });
  const done: string[] = [];
  try {
    let moment = app.look("open");
    for (const [index, step] of session.steps.entries()) {
      try {
        moment = await app.perform(step);
      } catch (error) {
        if (!(error instanceof Refused)) throw error;
        process.exitCode = 1;
        console.log(`REFUSED ${step}: ${error.message}${index < from ? "\nThis step worked before. The code has changed what is possible here." : ""}`);
        break;
      }
      done.push(step);
      if (index >= from) console.log(`${clockTime(moment.at)}  > ${moment.did}`);
      for (const error of moment.errors) console.log(`  ERROR ${error}`);
      if (index >= from) for (const log of moment.logs) console.log(`  log: ${log}`);
    }
    console.log(`\n${screenText(moment, app.events)}`);
    return done;
  } finally {
    await app.close();
  }
}

export async function run(project: HeadlessProject, args: string[]) {
  const { positionals: [command = "help", ...rest], values } = parseArgs({
    args, allowPositionals: true,
    options: {
      at: { type: "string", default: "19:30" }, seed: { type: "string", default: "1" }, live: { type: "boolean", default: false },
      session: { type: "string", default: "main" }, from: { type: "string", default: "1" },
    },
  });
  const file = path.resolve("node_modules/.cache/headless", `${values.session}.json`);
  const saved = (): Session => {
    try { return JSON.parse(readFileSync(file, "utf8")) as Session; } catch { throw new Error('No session yet. Begin with "start".'); }
  };
  const play = async (session: Session, from: number) => {
    const steps = await replay(project, session, from);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify(steps.length < from ? session : { ...session, steps }));
    if (session.live) console.log(`\nAI spend this session: $${Object.values(session.tape).reduce((total, call) => total + call.usd, 0).toFixed(4)}`);
  };

  if (command === "start") return await play({ seed: Number(values.seed), at: values.at, steps: [], live: values.live, tape: {} }, 0);
  if (command === "ls") {
    const session = saved();
    return await play(session, session.steps.length);
  }
  if (command === "do") {
    const session = saved();
    return await play({ ...session, steps: [...session.steps, ...rest] }, session.steps.length);
  }
  if (command === "undo") {
    const session = saved();
    const steps = session.steps.slice(0, -Number(rest[0] ?? 1));
    return await play({ ...session, steps }, steps.length);
  }
  if (command === "walk") {
    const walks = Number(rest[0] ?? 100);
    const { broken, used } = await walk({ ...project, walks, from: Number(values.from) });
    console.log(broken ? describeBroken(broken) : `${walks} walks, every rule held`);
    console.log(`used: ${Object.entries(used).sort(([, a], [, b]) => b - a).map(([name, times]) => `${name} ${times}`).join(", ")}`);
    process.exitCode = broken ? 1 : 0;
    return;
  }
  console.log(HELP);
}
