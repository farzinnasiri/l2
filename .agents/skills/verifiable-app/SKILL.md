---
name: verifiable-app
description: Run an Expo or React Native app without a screen, so an agent can use it, check it and find bugs in seconds. Use when changing how a screen behaves, fixing a behaviour bug, adding a feature that should stay correct, moving a screen's logic out of its component, or bringing this setup to another app.
---

# Verifiable app

The app runs in Node: the real screen hooks, the real backend, a clock you move by hand, and a fake outside world. You use it with text commands. Rules say what must always be true, and random walks look for a way to break them.

It answers "does it behave?". It cannot answer "does it look or feel right?": layout, animation, keyboards, native crashes and the quality of AI writing still need a phone and a person.

## The four standards

1. **A screen's hook returns everything the person sees and can do. The component only draws.** Timers, phases, "is it over?" and "can I send?" live in the hook. If a rule needs something that only the component knows, move it into the hook.
2. **The outside world comes in through `headless/edges.ts`.** Fake the network answer, never your own code. Real prompts, parsing, validation and database code must run.
3. **Every feature states its rules** in `headless/rules.ts`, as sentences a user would agree with.
4. **A behaviour bug gets a failing rule or test before its fix.** Reproduce it headless, write the rule, watch it fail, then fix it.

## Every day

```
pnpm headless start --at 23:40        a new session at that time of day
pnpm headless ls                      what is on screen and what you can do
pnpm headless do "zone" "pick 2" "wait 9s"
pnpm headless undo 2
pnpm headless walk 100                use the app at random, look for a broken rule
```

A session is only its list of steps, replayed on every command. After a code change, `ls` shows the same path in the new code. `--session <name>` keeps several.

`start --live` uses the real AI provider. It costs money: it is taped, capped and uses the experiments key only. Follow the repository's rules on paid runs.

When a walk breaks a rule it prints the shortest way there. Paste those commands, look, and decide which is wrong: the app, the rule, or a fake that is not like the real thing.

## Writing rules

- A rule judges the whole trail so far, not one screen. "After Finish, coming back starts a new conversation" needs the past.
- Promise something to the person: an answer within 30 seconds, nothing they said disappears, nothing is sent twice.
- Promises about speed hold only while connected, and only after the clock really moved.
- If a rule fails on behaviour that is right, narrow the rule to what you truly promise. Do not delete it.

## Do not trust "every rule held" by itself

- **Read the `used` line.** A control that was used twice in 100 walks has not been tested. `walk.test.ts` asserts that the important ones are reached.
- **Plant a bug.** Copy the app to a temporary folder, break one line the rule should protect, and walk. If nothing breaks, the rule or the fakes are too weak. Do this for every new rule and after changing `walk.ts`: adding a second screen once made the walks miss bugs they used to find.
- **Fakes that are too tidy hide bugs.** Answers need to take time, or nothing is ever in flight. They need to vary in length. They need to fail late as well as fast.
- **Walks find surprises; they do not prove exact timing.** When a bug needs a precise order, such as the connection dropping twice around one retry, write the steps as a test.

## Adding a screen

1. Give it a hook that meets standard 1, in the app's own code.
2. Add it to `headless/screens.ts`: call the hook, return `shown(state, controls)`. No logic there; if you need some, the hook is missing something. Mark leaving and other seldom-used controls `rarely`.
3. Run it. The network fence names every request it has no answer for; add those to `edges.ts`. Device modules it cannot load get a small stand-in in `headless/native/`, at the path they are imported from.
4. Write its rules, add its controls to `walk.test.ts`, and plant a bug.
5. Remove its files from `headless/unconverted.json`. That list only gets shorter: lint stops any other component from calling the backend.

## Bringing it to another app

Copy `headless/engine` as it is. It knows nothing about the app; if you must change it for one app, change it here too. Everything else is that app's own:

| File | What it holds |
|---|---|
| `project.ts` | `open({ seed, at, tape })`: test account, clock, network, chance, providers, outside events |
| `edges.ts` | canned answers for the outside world |
| `screens.ts`, `rules.ts` | the screens and what must stay true |
| `native/` | stand-ins for device modules |
| `walk.test.ts`, `replay.test.ts` | the walks in the normal test run, and proof that a replay is exact |

It also needs the `headless` script, the aliases in `vitest.config.ts` (`nativeModules`), a `tsconfig.json`, and the lint rule `components-only-draw`.

`engine/convex.ts` is only for Convex. An app with a local store (Zustand, SQLite) leaves it out: give `openApp` a `refresh` that waits for its own work and returns whether anything changed, and use an in-memory database.

Start with one screen that has hurt people, and get one real bug caught before converting a second.

## Things that already went wrong once

- **Memory.** Run one walk at a time and keep `--max-old-space-size=384` in the script. Without it Node grew to 1.4 GB. More walks are cheaper than parallel walks.
- **Only one client.** Bugs that need two devices are not found.
- **Replays must be exact.** Load every backend module before seeding chance, never take test files along (their mocks replace real code), and settle before closing.
- **Backend code can think it is in a browser,** because the hooks need a page. `app.ts` removes `navigator` for that reason.
- **Losing the connection** follows Convex: mutations wait and are delivered once, an action in flight fails when the connection returns although the server finished it.
