/// <reference types="vite/client" />

import { expect, it } from "vitest";

const modules = import.meta.glob(
  ["/convex/**/*.ts", "!/convex/convex.config.ts", "!/convex/**/*.test.ts", "!/convex/_generated/**"],
  { eager: true },
);

const CLIENT_CLOCK_ARGS = new Set([
  "now", "localDate", "timeZone", "presentationNow", "timezoneOffsetMinutes", "refreshMinute",
]);

const LEGACY_CLIENT_CLOCK_ARGS_FOR_ONE_RELEASE = new Set(["now", "localDate", "timeZone", "presentationNow", "timezoneOffsetMinutes"]);

const ALLOWED_UNTIL_STOP = new Map([
  ["domains/speaking/interface.ts:availability refreshMinute", "stop 1: speaking needs a server boundary like Coach Access"],
  ["domains/coaching/chat_home_interface.ts:get", "stop 2: Home reads the plan agreement"],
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
      && !(arg.optional && LEGACY_CLIENT_CLOCK_ARGS_FOR_ONE_RELEASE.has(name))
      && !ALLOWED_UNTIL_STOP.has(`${id} ${name}`))
    .map(([name]) => `${id} ${name}`));
  expect(offenders).toEqual([]);
});

it("names public functions for what they do, not for a screen", () => {
  const offenders = publicFunctions()
    .filter(({ id, module }) => SCREEN_WORDS.test(module.replace(/\.ts$/, "")) || SCREEN_WORDS.test(id.split(":")[1]))
    .map(({ id }) => id)
    .filter((id) => !ALLOWED_UNTIL_STOP.has(id));
  expect(offenders).toEqual([]);
});
