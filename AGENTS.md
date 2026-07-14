# AGENTS.md

This file is for coding agents. Keep it compact. The code is the source of truth.

## Project Shape

L2 is a Next.js App Router language-learning app backed by Convex and Clerk.
The main product surfaces are:

- term library and SRS review
- daily digest reading
- practice sessions
- AI chat
- onboarding, settings, TTS, and transcription

Use the existing module boundaries before inventing new ones:

- `src/app/` - App Router routes and pages
- `src/components/` - UI and feature components
- `src/components/ui/` - shadcn/Radix primitives
- `src/lib/` - client/server domain logic and service wrappers
- `src/constants/` - config, feature flags, prompt constants, labels
- `src/types/` - shared app types
- `convex/` - schema, queries, mutations, auth-backed persistence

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
- When implementation work is complete and verified, commit it to the current
  branch without waiting for a separate request.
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
- Convex validators: `convex/validators.ts`
- Backend work with secrets or external APIs belongs in Convex actions, not
  Next Server Actions.
- User/profile state: `convex/users.ts`, `src/types/user.ts`
- Terms and SRS writes: `convex/terms.ts`
- Practice term selection/cooldowns: `convex/practice.ts`
- Digest listing, persistence, and generation limits: `convex/digest.ts`
- Digest delivery and persistence: `convex/digest.ts`
- Reading Lab generation pipeline: `src/lib/reading-lab-generation.ts`,
  `src/lib/reading-lab-director.ts`, `convex/readingLab.ts`,
  `convex/readingLabActions.ts`
- Chat turn persistence: use `convex/chat.ts` turn APIs rather than manually
  pairing low-level message writes with separate counters.
- TTS playback/cache: `src/components/tts-context.ts`, `src/lib/tts-cache.ts`
- AI, TTS, transcription, chat, digest generation, and practice task generation:
  Convex actions in `convex/`
- AI model names: `src/constants/ai-models.ts`

## UI Expectations

- Before product design, product brainstorming, UX strategy, or feature concept
  work, read `.agent/skills/design-language-learning-products/SKILL.md` and the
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
selection query and cooldown logic live in `convex/practice.ts`; final SRS
outcomes are applied through `convex/terms.ts`.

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
