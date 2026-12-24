import { Refused, type HeadlessApp, type Moment } from "./app";
import { seeded } from "./outside";

/** Something that must always be true, judged on everything that has happened so far. */
export type Rule = (trail: Moment[]) => boolean;
export type Rules = Record<string, Rule>;
export type Open = (options: { seed: number; at: string }) => Promise<HeadlessApp>;
export type Broken = { rule: string; seed: number; at: string; steps: string[]; trail: Moment[] };

const ALWAYS: Rules = {
  "Nothing throws and nothing reaches for the network unplanned": (trail) => !trail.at(-1)?.errors.length,
};
const SHORT_WAITS = ["300ms", "3s", "9s"];
const LONG_WAITS = ["30s", "2m", "7m", "2h"];

const oneOf = <T>(items: readonly T[], random: () => number) => items[Math.floor(random() * items.length)]!;

/** Counts what has been tried. Half the choices go to whatever was tried least, so rare controls and rare answers get their turn. */
function curiosity(random: () => number, tried: Map<string, number>) {
  return (choices: string[]) => {
    const times = (choice: string) => tried.get(choice) ?? 0;
    const least = Math.min(...choices.map(times));
    const choice = oneOf(random() < 0.5 ? choices.filter((other) => times(other) === least) : choices, random);
    tried.set(choice, times(choice) + 1);
    return choice;
  };
}

function nextStep({ did, controls }: Moment, happenings: string[], random: () => number, choose: (choices: string[]) => string) {
  const chance = random();
  if (chance < 0.08 && happenings.length) return choose(happenings);
  if (chance < 0.12) return `wait ${oneOf(LONG_WAITS, random)}`;
  const names = Object.keys(controls);
  const usual = names.filter((name) => !controls[name]!.rare);
  const rare = names.filter((name) => controls[name]!.rare);
  const offered = rare.length && chance < 0.16 ? rare : usual;
  if (!offered.length) return did === "wait 9s" && happenings.length ? choose(happenings) : "wait 9s";
  if (chance > 0.85) return `wait ${oneOf(SHORT_WAITS, random)}`;
  const name = choose(offered);
  const { options, samples } = controls[name]!;
  return options ? `${name} ${options.indexOf(choose(options)) + 1}` : samples ? `${name} ${choose(samples)}` : name;
}

/** Plays the steps that are still possible and stops at the first broken rule. */
async function play(open: Open, rules: Rules, start: { seed: number; at: string }, length: number, stepAt: (index: number, app: HeadlessApp, now: Moment) => string): Promise<Broken | null> {
  const app = await open(start);
  const steps: string[] = [];
  const trail = [app.look("open")];
  const broken = () => Object.entries({ ...ALWAYS, ...rules }).find(([, holds]) => !holds(trail))?.[0];
  try {
    for (let index = 0; index < length && !broken(); index += 1) {
      const step = stepAt(index, app, trail.at(-1)!);
      try {
        trail.push(await app.perform(step));
        steps.push(step);
      } catch (error) {
        if (!(error instanceof Refused)) throw error;
      }
    }
    const rule = broken();
    return rule ? { rule, seed: start.seed, at: start.at, steps, trail } : null;
  } finally {
    await app.close();
  }
}

/** Drops every step the failure does not need, so what is left is the bug. */
async function shortest(open: Open, rules: Rules, found: Broken) {
  let best = found;
  for (let index = found.steps.length - 1; index >= 0; index -= 1) {
    if (index >= best.steps.length) continue;
    const fewer = best.steps.toSpliced(index, 1);
    const again = await play(open, { [best.rule]: rules[best.rule] ?? ALWAYS[best.rule]! }, best, fewer.length, (at) => fewer[at]!);
    if (again?.rule === best.rule) best = again;
  }
  return best;
}

type Start = { seed: number; at: string; steps: string[] };

const roughly = (value: unknown) => typeof value === "boolean" || value === null ? value
  : Array.isArray(value) ? Math.floor(Math.log2(value.length + 1)) : typeof value;

/** What makes one moment different from another: what is offered, what is on or off, and roughly how much there is. */
const situation = ({ screen, state, controls }: Moment) =>
  JSON.stringify([screen, Object.keys(controls).sort(), Object.values(state).map(roughly)]);

/** Uses the app at random, `walks` times. Half the walks set off from a situation an earlier one reached, so rare ones are not left to luck. Returns the shortest way it found to break a rule, and how often it used each control: a rule only means something if the walks got there. */
export async function walk({ open, rules, walks, length = 60, from = 1 }: { open: Open; rules: Rules; walks: number; length?: number; from?: number }) {
  const used: Record<string, number> = {};
  const reached = new Map<string, Start>();
  const tried = new Map<string, number>();
  for (let seed = from; seed < from + walks; seed += 1) {
    const random = seeded(seed * 7_919);
    const choose = curiosity(random, tried);
    const calm = random() < 0.5;
    const fresh = { seed, at: `${String(Math.floor(random() * 24)).padStart(2, "0")}:10`, steps: [] };
    const start: Start = reached.size && random() < 0.5 ? oneOf([...reached.values()], random) : fresh;
    const steps: string[] = [];
    const found = await play(open, rules, start, start.steps.length + length, (index, app, now) => {
      const known = reached.get(situation(now));
      if (!known || known.steps.length > steps.length) reached.set(situation(now), { ...start, steps: [...steps] });
      const step = start.steps[index]
        ?? (index === start.steps.length && random() < 0.5 ? choose(app.events) : nextStep(now, calm ? [] : [...app.events, "relaunch"], random, choose));
      steps.push(step);
      if (index >= start.steps.length) {
        const name = step.split(" ")[0]!;
        used[name] = (used[name] ?? 0) + 1;
      }
      return step;
    });
    if (found) return { broken: await shortest(open, rules, found), used };
  }
  return { broken: null, used };
}

export function describeBroken({ rule, seed, at, steps, trail }: Broken) {
  return [
    `Broken: ${rule}`,
    ...trail.map((moment) => `  ${moment.did}${moment.errors.map((error) => `\n    ${error}`).join("")}`),
    "See it:",
    `  pnpm headless start --seed ${seed} --at ${at}`,
    `  pnpm headless do ${steps.map((step) => JSON.stringify(step)).join(" ")}`,
  ].join("\n");
}
