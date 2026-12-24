import "./page.mjs";
import { format } from "node:util";
import { createElement, useEffect, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { breathe, duration, type HeldClock } from "./clock";

export type Control = { run: (said: string) => unknown; options?: string[]; samples?: string[]; rare?: boolean };
export type Showing = { state: object; controls: Record<string, Control> };
export type Screen = (go: (screen: string) => void) => Showing;

export const press = (run: () => unknown): Control => ({ run });
/** A control people seldom use, such as leaving, so random walks stay long enough to get somewhere. */
export const rarely = (control: Control): Control => ({ ...control, rare: true });
export const write = (samples: string[], run: (text: string) => unknown): Control => ({ run, samples });
export function choose(options: string[], run: (index: number) => unknown): Control {
  return {
    options,
    run(said) {
      const index = options.includes(said) ? options.indexOf(said) : Number.parseInt(said, 10) - 1;
      if (!options[index]) throw new Refused(`"${said}" is not one of: ${options.map((option, at) => `${at + 1} ${option}`).join(", ")}`);
      return run(index);
    },
  };
}

/** What a screen shows and offers right now. A control that is not offered is left undefined. */
export const shown = <const State extends object>(state: State, controls: Record<string, Control | undefined | null | false>) => ({
  state,
  controls: Object.fromEntries(Object.entries(controls).filter((entry): entry is [string, Control] => Boolean(entry[1]))),
});

/** What happened and what the person sees right after. A trail of these is what rules judge. */
export type Moment = { did: string; at: number; screen: string; state: object; controls: Record<string, Control>; errors: string[]; logs: string[] };

export class Refused extends Error {}

type Setup = {
  screens: Record<string, Screen>;
  start: string;
  clock: HeldClock;
  /** Things that happen to the app from outside, such as losing the network. */
  events: Record<string, () => unknown>;
  around: (children: ReactNode) => ReactNode;
  /** Brings the outside world up to date. Returns whether anything changed. */
  refresh: () => Promise<boolean>;
  blocked: string[];
  close: () => void;
};

const soTheBackendDoesNotThinkItRunsInABrowser = () => Reflect.deleteProperty(globalThis, "navigator");
const QUIET_BREATHS = 3;
const NEVER_SETTLES = 1_000;

function Place({ screens, start, onShow }: Pick<Setup, "screens" | "start"> & { onShow: (screen: string, showing: Showing) => void }) {
  const [screen, go] = useState(start);
  return createElement(Shown, { key: screen, useScreen: screens[screen]!, screen, go, onShow });
}

function Shown({ useScreen, screen, go, onShow }: {
  useScreen: Screen; screen: string; go: (screen: string) => void; onShow: (screen: string, showing: Showing) => void;
}) {
  const showing = useScreen(go);
  useEffect(() => { onShow(screen, showing); });
  return null;
}

/** Runs real screen hooks with nothing drawn, and lets you look at them and act on them. */
export async function openApp(setup: Setup) {
  const { clock, events } = setup;
  soTheBackendDoesNotThinkItRunsInABrowser();
  const errors: string[] = [];
  const logs: string[] = [];
  let current: { screen: string; showing: Showing } | null = null;

  const failed = (error: unknown) => { errors.push(error instanceof Error ? error.message : String(error)); };
  process.on("unhandledRejection", failed);
  const { error: consoleError, warn: consoleWarn } = console;
  console.error = console.warn = (...said) => { logs.push(format(...said)); };

  let root = mount();

  function mount() {
    const created = createRoot(document.createElement("div"), { onUncaughtError: (error) => failed(error) });
    const onShow = (screen: string, showing: Showing) => { current = { screen, showing }; };
    created.render(setup.around(createElement(Place, { screens: setup.screens, start: setup.start, onShow })));
    return created;
  }

  async function settle() {
    for (let quiet = 0, breaths = 0; quiet < QUIET_BREATHS; breaths += 1) {
      if (breaths > NEVER_SETTLES) throw new Error("The app never settles: something updates on every pass");
      await breathe();
      const before = current;
      const changed = await setup.refresh();
      quiet = changed || current !== before ? 0 : quiet + 1;
    }
  }

  function look(did: string): Moment {
    if (!current) throw new Error(`Nothing is on screen. ${errors.join("; ")}`);
    return { did, at: clock.now(), screen: current.screen, ...current.showing, errors: [...errors.splice(0), ...setup.blocked.splice(0)], logs: logs.splice(0) };
  }

  /** One step: a control on screen, an outside event, `wait 9s`, or `relaunch`. */
  async function perform(step: string): Promise<Moment> {
    const [name = "", said = ""] = step.trim().split(/ (.*)/s);
    const control = current?.showing.controls[name];
    let did = step;
    if (name === "wait") await clock.advance(duration(said), settle);
    else if (name === "relaunch") {
      root.unmount();
      root = mount();
    } else if (events[name]) events[name]();
    else if (control) {
      const option = control.options?.[Number.parseInt(said, 10) - 1];
      if (option && !control.options?.includes(said)) did = `${name} ${option}`;
      try {
        const result = control.run(said);
        if (result instanceof Promise) result.catch(failed);
      } catch (error) {
        if (error instanceof Refused) throw error;
        failed(error);
      }
    } else {
      throw new Refused(`"${name}" is not possible here. You can: ${[...Object.keys(current?.showing.controls ?? {}), ...Object.keys(events), "wait", "relaunch"].join(", ")}`);
    }
    await settle();
    return look(did);
  }

  await settle();
  return {
    events: Object.keys(events),
    look,
    perform,
    async close() {
      root.unmount();
      await settle();
      process.off("unhandledRejection", failed);
      Object.assign(console, { error: consoleError, warn: consoleWarn });
      setup.close();
    },
  };
}

export type HeadlessApp = Awaited<ReturnType<typeof openApp>>;
