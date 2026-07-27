# AGENTS.md

This file is for coding agents. Keep it compact. The code is the source of truth.

## Project Shape

L2 is a Next.js App Router language-learning app backed by Convex and Clerk.
The main product surfaces are:

- term library and SRS review
- daily reading delivery
- practice sessions
- AI coaching sessions
- onboarding, settings, TTS, and transcription

Use the paired-domain architecture before inventing new boundaries:

- `src/app/` - thin App Router composition entrypoints
- `src/domains/` - frontend domain model, application logic, and domain UI
- `convex/domains/` - backend domain policy, persistence, and orchestration
- `src/components/ui/` - shadcn/Radix primitives
- `src/platform/`, `convex/platform/` - technical adapters
- `src/shell/` - authenticated provider and navigation composition
- `convex/` - framework composition roots only

Before changing structure, trace the relevant flow through the current code and read the high-level architecture docs; do not infer the design from filenames alone.
Preserve the paired-domain direction established by the refactor, including thin composition roots and domain-owned policy, application logic, and UI.
Do not introduce new root-level modules, cross-domain shortcuts, or parallel abstractions until you have confirmed the existing boundary cannot own the change cleanly.

## Commands

```bash
npm install
npm run dev
npm run lint
npm run build
npx convex dev
```

`npm run build` intentionally uses webpack through the package script. Do not
change build tooling casually.

## Ground Rules

- Read the relevant code first. Do not rely on this file as an exhaustive map.
- Keep changes narrow. Do not clean up adjacent code, formatting, or old comments
  unless that cleanup is needed for the task.
- Never create a Git commit unless the user explicitly asks for a commit in the
  current conversation. Leave completed changes uncommitted by default.
- Prefer existing constants, helpers, components, and Convex functions over new
  one-off logic.
- Let Convex derive identity from Clerk auth. Client code should not pass user
  identity manually unless the existing API already requires it.
- Do not add auth bypasses for local testing.
- Keep generated files generated. Do not hand-edit `convex/_generated/**`,
  `.next/**`, service worker output, or build artifacts.
- If you touch Convex code, read `convex/_generated/ai/guidelines.md` first.
- New experimental behavior should be behind `src/constants/features.ts` unless
  the feature is clearly permanent.
- Instrument new features so product usage, outcomes, and failures are observable.
- Trace AI interactions when a feature calls an LLM, with the relevant user and session context.
- Use the existing observability infrastructure; inspect the code before extending it.

## Source-of-Truth Boundaries

- Convex schema and indexes: `convex/schema.ts`
- Convex stored-data validators: `convex/schemaValidators.ts`
- Backend work with secrets or external APIs belongs in Convex actions, not
  Next Server Actions.
- Learner identity and learning profiles: `convex/domains/identity/`,
  `convex/domains/learning_profile/`, `src/domains/identity/`, and
  `src/domains/learning-profile/`
- Terms and SRS writes: `convex/domains/vocabulary/interface.ts`
- Practice term selection/cooldowns: `convex/domains/practice/interface.ts`
- Reading delivery and persistence: `convex/domains/reading/` and
  `src/domains/reading/`
- Reading Lab: `src/domains/reading/lab/` and the `lab_*_interface.ts` modules
  under `convex/domains/reading/`
- Coach turns: use the interfaces under `convex/domains/coaching/`.
- TTS playback/cache: `src/platform/audio/`
- Provider AI work and model routing: `convex/platform/ai/`; Access Plan model
  policy: `convex/domains/access/ai_model_policy.ts`
- Human-editable AI prompt policy belongs in the owning domain's `prompts/`
  directory and uses `*.prompt.ts`; `docs/ai-prompts.md` is the discovery map.
  Keep provider execution and model routing in `convex/platform/ai/`.
- For AI features or L2 companion/character behavior, consult
  `docs/product/l2-character.md` and `docs/product/l2-intelligence.md`; do not
  load them for unrelated work.

Read `UBIQUITOUS_LANGUAGE.md` before naming business concepts. Public APIs,
domain types, URL parameters, and product copy use its canonical terms. Older
Convex table/field names and analytics keys may survive only inside explicit
persistence or observability adapters; see
`docs/architecture/paired-domain-roots.md`.

## UI Expectations

- Before product design, product brainstorming, UX strategy, or feature concept
  work, read `.agents/skills/design-language-learning-products/SKILL.md` and the
  references it routes to for the task.
- Read `DESIGN.md` before changing UI, motion, or sound. Refresh it whenever a
  change adds or alters durable design tokens, shared components, interaction
  patterns, animation rules, or sound conventions. Keep transient feature and
  screen inventories out of it.
- Match the existing app style before introducing a new visual language.
- Use shadcn/Radix primitives from `src/components/ui/` where they exist.
- Use `framer-motion` for gestures, reveal/hide transitions, and layout motion
  that already follows local patterns.
- Use `lucide-react` icons for icon buttons.
- Keep mobile layouts real, not just scaled-down desktop.
- For reader/practice/chat interactions, verify the interaction in a browser when
  possible. If auth blocks browser verification, say that explicitly.

## Convex Notes

Convex is the durable source of truth for backend-backed state. Client caches are
only local acceleration or UI convenience.

Do not reintroduce frontend-only selection for practice terms. The authenticated
selection query and cooldown logic live in `convex/domains/practice/`; final
SRS outcomes are applied through `convex/domains/vocabulary/`.

## Local QA

Clerk development test emails use the `+clerk_test` suffix. If a local
verification code is requested, Clerk's fixed development code is `424242`.

All test user passwords are: AB12CD34ef

Current test users: test1+clerk_test@example.com -> italian

## Verification

For ordinary code changes, run:

```bash
npm run lint
npm run build
```

Current lint has warnings in existing code. Do not expand the warning set. If a
new dependency or framework rule creates a large unrelated lint refactor, prefer
a scoped config decision over rewriting unrelated app flows.

## Documentation Discipline

Update this file only when adding or changing a durable convention that future
agents need to know. Do not add long file inventories, route tables, or details
that can be found faster with `rg`.

<!-- convex-ai-start -->

This project uses [Convex](https://convex.dev) as its backend.

When working on Convex code, **always read
`convex/_generated/ai/guidelines.md` first** for important guidelines on
how to correctly use Convex APIs and patterns. The file contains rules that
override what you may have learned about Convex from training data.

Convex agent skills for common tasks can be installed by running
`npx convex ai-files install`.

<!-- convex-ai-end -->
