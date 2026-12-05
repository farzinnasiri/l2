/// <reference types="vite/client" />

import { expect, it } from "vitest";

/**
 * The public API is the product's contract with every client. The server owns
 * time, so no public function takes the caller's clock, and functions are named
 * for what they do, not for the screen that calls them.
 */
const modules = import.meta.glob(
  ["/convex/**/*.ts", "!/convex/convex.config.ts", "!/convex/**/*.test.ts", "!/convex/_generated/**"],
  { eager: true },
);

const CLIENT_CLOCK_ARGS = new Set([
  "now", "localDate", "timeZone", "presentationNow", "timezoneOffsetMinutes", "refreshMinute",
]);

/** Installed apps still send these; each is optional and ignored. Remove after one release. */
const LEGACY_CLIENT_CLOCK_ARGS = new Set(["now", "localDate", "timeZone", "presentationNow", "timezoneOffsetMinutes"]);

/** Known exceptions, each with the stop that removes it. */
const ALLOWED = new Map([
  // Stop 1: speaking budget counts seconds; it gets a server boundary like Coach Access.
  ["domains/speaking/interface.ts:availability refreshMinute", "speaking refresh"],
  // Stop 2: Home reads the plan agreement instead of a screen summary.
  ["domains/coaching/chat_home_interface.ts:get", "screen-named"],
]);

const SCREEN_WORDS = /(^|[_/])(home|screen|tab|page|island|feed|inbox)([_/.]|$)/i;

type Registered = {
  isPublic?: boolean;
  isQuery?: boolean;
  isMutation?: boolean;
  isAction?: boolean;
  exportArgs?: () => string;
};

function publicFunctions() {
  const functions: { id: string; module: string; args: Record<string, { optional?: boolean }> }[] = [];
  for (const [path, exports] of Object.entries(modules)) {
    const module = path.replace("/convex/", "");
    for (const [name, value] of Object.entries(exports as Record<string, unknown>)) {
      const registered = value as Registered | undefined;
      if (typeof value !== "function" || !registered?.isPublic || !registered.exportArgs) continue;
      const args = JSON.parse(registered.exportArgs()) as { type: string; value?: Record<string, { optional?: boolean }> };
      functions.push({ id: `${module}:${name}`, module, args: args.type === "object" ? args.value ?? {} : {} });
    }
  }
  return functions;
}

it("finds the public API", () => {
  expect(publicFunctions().length).toBeGreaterThan(100);
});

it("takes no caller clock, except optional legacy args installed apps still send", () => {
  const offenders = publicFunctions().flatMap(({ id, args }) => Object.entries(args)
    .filter(([name, arg]) => CLIENT_CLOCK_ARGS.has(name)
      && !(arg.optional && LEGACY_CLIENT_CLOCK_ARGS.has(name))
      && !ALLOWED.has(`${id} ${name}`))
    .map(([name]) => `${id} ${name}`));
  expect(offenders).toEqual([]);
});

it("names public functions for what they do, not for a screen", () => {
  const offenders = publicFunctions()
    .filter(({ id, module }) => SCREEN_WORDS.test(module.replace(/\.ts$/, "")) || SCREEN_WORDS.test(id.split(":")[1]))
    .map(({ id }) => id)
    .filter((id) => !ALLOWED.has(id));
  expect(offenders).toEqual([]);
});
