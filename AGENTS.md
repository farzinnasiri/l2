# AGENTS.md

People do not want to learn a language. They want the life it keeps them outside
of. Optimise for taking part in that life, even if it means less time in the app.

L2 is an Expo app (iOS, Android, web at myl2.app) on Convex and Clerk. `convex/`
decides, `expo/` presents, `shared/` holds values both need.

## Every task

- Write the fewest lines that do the job. Reuse before adding. Do not restore
  pruned code or tests.
- Every capability is a backend operation. Clients never decide, compute
  deadlines or supply the time. A domain owns its tables.
- No code comments. Put the reason in a function or test name.
- A changed public function keeps working for installed apps for one release.
- Commit only when asked, straight to `main`. No branches or pull requests.
- Never add an auth bypass for testing.
- Add a test only where it catches a real failure, at the cheapest boundary.

## Live data and money

- There is no production backend. The development deployment
  `impressive-jay-592` serves myl2.app and the iOS builds and holds real users'
  data. Deploy with `pnpm exec convex dev --once`. Never `convex deploy` unless
  explicitly authorised.
- Run `convex export` into `backups/` before a data migration.
- Paid experiments use only `OPENROUTER_EXPERIMENTS_API_KEY` (from the shell or
  `.env.experiments.local`). Stop if it is missing; never use the app's key.

## UI

- The phone follows native iOS conventions: system sheets, grouped lists, SF
  Symbols. The desktop web design stays as it is.
- The owner tests UX on their phone. Do not run simulator or agent UX testing.

## Read when it applies

| Changing | Read |
|---|---|
| Anything in `convex/` | `convex/_generated/ai/guidelines.md` |
| UI, motion, sound | `DESIGN.md`, `docs/architecture/expo-ui-contract.md` |
| A name: types, APIs, copy | `UBIQUITOUS_LANGUAGE.md` |
| Product or feature design | `.agents/skills/design-language-learning-products/SKILL.md` |
| How L2 behaves or speaks | `docs/product/l2-character.md`, `docs/product/l2-intelligence.md` |
| How a screen behaves, or fixing a behaviour bug | `.agents/skills/verifiable-app/SKILL.md` |
| Prompts | `docs/ai-prompts.md` |
| Structure, the L2 loop | `docs/refactor/plan.md` (engineering standards) |

Put new experimental behaviour behind `convex/platform/features.ts`, make its
outcomes observable and trace its LLM calls. Appearance colours are authored in
`expo/src/theme/appearance-tokens.css`, then `pnpm --dir expo appearance:generate`.

## Running and checking

- `make dev` serves `https://l2.localhost`. Never hard-code a port.
- Test accounts: `.local/test-accounts.json` in the main checkout. Never put
  credentials in tracked files.
- `pnpm headless` uses the app without a screen. Run one walk at a time.
- `make check` and `make lint`; `make build` if the web bundle can change. Add no
  new lint warnings.
