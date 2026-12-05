/// <reference types="vite/client" />

import { expect, it } from "vitest";

const modules = import.meta.glob(
  ["/convex/**/*.ts", "!/convex/convex.config.ts", "!/convex/**/*.test.ts", "!/convex/_generated/**"],
  { eager: true },
);

const CLIENT_CLOCK_ARGS = new Set([
  "now", "localDate", "timeZone", "presentationNow", "timezoneOffsetMinutes", "refreshMinute",
]);

const LEGACY_CLIENT_CLOCK_ARGS_FOR_ONE_RELEASE = new Set(Object.entries({
  "domains/assessment/actions_interface.ts:startExamination": ["timeZone"],
  "domains/coach_access/availability_interface.ts:getStatus": ["presentationNow"],
  "domains/coaching/actions_interface.ts:sendTurn": ["surface.localDate", "surface.timeZone", "surface.now", "homeContext.localDate", "homeContext.timeZone"],
  "domains/coaching/chat_home_interface.ts:get": ["localDate", "timeZone", "timezoneOffsetMinutes", "now"],
  "domains/coaching/interface.ts:applyCardAction": ["timeZone"],
  "domains/identity/interface.ts:ensureCurrentUser": ["timezoneOffsetMinutes"],
  "domains/learner_state/mood_interface.ts:getForToday": ["localDate", "timeZone"],
  "domains/learner_state/mood_interface.ts:respond": ["localDate", "timeZone"],
  "domains/learning_plan/challenges_interface.ts:listChallenges": ["localDate", "timeZone"],
  "domains/learning_plan/challenges_interface.ts:getLockIn": ["localDate", "timeZone"],
  "domains/learning_plan/challenges_interface.ts:start": ["localDate", "timeZone"],
  "domains/learning_plan/challenges_interface.ts:extend": ["localDate", "timeZone"],
  "domains/learning_plan/challenges_interface.ts:stop": ["localDate", "timeZone"],
  "domains/learning_plan/challenges_interface.ts:keepGoingToday": ["localDate", "timeZone"],
  "domains/learning_plan/challenges_interface.ts:setFinaleDone": ["localDate", "timeZone"],
  "domains/learning_plan/exposure_interface.ts:log": ["localDate", "timeZone"],
  "domains/learning_plan/interface.ts:getOverview": ["localDate", "timeZone"],
  "domains/learning_plan/interface.ts:ensureToday": ["localDate", "timeZone"],
  "domains/life_episode/actions_interface.ts:talkTurn": ["localDate", "timeZone"],
  "domains/life_episode/interface.ts:loadState": ["localDate", "timeZone"],
  "domains/life_episode/interface.ts:initGame": ["localDate", "timeZone"],
  "domains/life_episode/interface.ts:syncCheckpoint": ["localDate", "timeZone"],
  "domains/practice/interface.ts:startSession": ["localDate", "timeZone"],
  "domains/reading/interface.ts:navigationStatus": ["localDate"],
  "domains/vocabulary/everyday_journey.ts:get": ["localDate", "timeZone"],
  "domains/vocabulary/everyday_journey.ts:activate": ["localDate", "timeZone"],
}).flatMap(([id, paths]) => paths.map((path) => `${id} ${path}`)));

const ALLOWED_UNTIL_STOP = new Map([
  ["domains/speaking/interface.ts:availability refreshMinute", "stop 1: speaking needs a server boundary like Coach Access"],
  ["domains/coaching/chat_home_interface.ts:get", "stop 2: Home reads the plan agreement"],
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

it("takes no caller clock, except the optional legacy args installed apps still send", () => {
  const offenders = publicFunctions().flatMap(({ id, args }) => args
    .filter(({ path, name, optional }) => CLIENT_CLOCK_ARGS.has(name)
      && !(optional && LEGACY_CLIENT_CLOCK_ARGS_FOR_ONE_RELEASE.has(`${id} ${path}`))
      && !ALLOWED_UNTIL_STOP.has(`${id} ${path}`))
    .map(({ path }) => `${id} ${path}`));
  expect(offenders).toEqual([]);
});

it("names public functions for what they do, not for a screen", () => {
  const offenders = publicFunctions()
    .filter(({ module, name }) => [...words(module), ...words(name)].some((word) => SCREEN_WORDS.has(word)))
    .map(({ id }) => id)
    .filter((id) => !ALLOWED_UNTIL_STOP.has(id));
  expect(offenders).toEqual([]);
});
