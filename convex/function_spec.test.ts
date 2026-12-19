/// <reference types="vite/client" />

import { expect, it } from "vitest";

const modules = import.meta.glob(
  ["/convex/**/*.ts", "!/convex/convex.config.ts", "!/convex/**/*.test.ts", "!/convex/_generated/**"],
  { eager: true },
);

const CLIENT_CLOCK_ARGS = new Set([
  "now", "localDate", "timeZone", "presentationNow", "timezoneOffsetMinutes", "refreshMinute",
]);

const SCREEN_WORDS = new Set(["home", "screen", "tab", "page", "island", "feed", "inbox"]);

function words(name: string) {
  return name.replace(/\.ts$/, "").split(/[_/.]|(?=[A-Z])/).map((word) => word.toLowerCase());
}

type Validator = { type: string; value?: unknown };
type Field = { fieldType: Validator; optional: boolean };

function argPaths(validator: Validator, prefix = ""): { path: string; name: string; optional: boolean }[] {
  if (validator.type === "object") {
    return Object.entries(validator.value as Record<string, Field>).flatMap(([name, field]) => [
      { path: prefix + name, name, optional: field.optional },
      ...argPaths(field.fieldType, `${prefix}${name}.`),
    ]);
  }
  if (validator.type === "union") return (validator.value as Validator[]).flatMap((member) => argPaths(member, prefix));
  if (validator.type === "array") return argPaths(validator.value as Validator, prefix);
  return [];
}

type Registered = {
  isPublic?: boolean;
  isQuery?: boolean;
  isMutation?: boolean;
  isAction?: boolean;
  exportArgs?: () => string;
};

function publicFunctions() {
  const functions: { id: string; module: string; name: string; args: ReturnType<typeof argPaths> }[] = [];
  for (const [path, exports] of Object.entries(modules)) {
    const module = path.replace("/convex/", "");
    for (const [name, value] of Object.entries(exports as Record<string, unknown>)) {
      const registered = value as Registered | undefined;
      if (typeof value !== "function" || !registered?.isPublic || !registered.exportArgs) continue;
      functions.push({ id: `${module}:${name}`, module, name, args: argPaths(JSON.parse(registered.exportArgs()) as Validator) });
    }
  }
  return functions;
}

it("finds the public API", () => {
  expect(publicFunctions().length).toBeGreaterThan(100);
});

it("takes no caller clock", () => {
  const offenders = publicFunctions().flatMap(({ id, args }) => args
    .filter(({ name }) => CLIENT_CLOCK_ARGS.has(name))
    .map(({ path }) => `${id} ${path}`));
  expect(offenders).toEqual([]);
});

it("names public functions for what they do, not for a screen", () => {
  const offenders = publicFunctions()
    .filter(({ module, name }) => [...words(module), ...words(name)].some((word) => SCREEN_WORDS.has(word)))
    .map(({ id }) => id);
  expect(offenders).toEqual([]);
});
