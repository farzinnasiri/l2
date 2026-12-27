# L2

L2 is a language-learning companion for iOS, Android and the web
(myl2.app). You talk with L2, it plans your practice, and it remembers what
matters about you.

## What It Does

- Chat with L2, which can start practice, readings, roleplays and Challenges.
- Save terms with meanings, context phrases, notes, favorites, and SRS status.
- Read personalized readings with sentence, paragraph and article modes.
- Practice terms through Convex-backed sessions and cooldown rules.
- Use speech features for transcription and text-to-speech playback.
- Complete setup: a short level check, what you like, where you want to get, and by when.

## Stack

- Expo and expo-router for iOS, Android and the web
- React 19 and TypeScript
- Convex for the database, functions, scheduling and generated types
- Clerk for authentication
- OpenAI, OpenRouter and LangChain for AI features

## Project Layout

- `convex/` - every decision, prompt, pack and feature flag
- `expo/` - the app: routes, screens, components and theme
- `shared/` - values both need: language catalogs, wire types, formatting

See `AGENTS.md` for the boundary rules and `docs/refactor/plan.md` for the
current plan.

## Setup

```bash
make install
cp .env.development.example .env.local
cp expo/.env.example expo/.env.local
```

Fill in the Expo public values locally. Put OpenAI, model and TTS values on
Convex with `pnpm exec convex env set`; they are backend secrets.

## Development

```bash
make dev                 # the app at https://l2.localhost
pnpm exec convex dev     # function sync and generated types
make lint
make check               # type checks and tests
make build               # web export into expo/dist/web
```

## Environment

Set these on the Convex deployment:

- `CLERK_JWT_ISSUER_DOMAIN`
- `OPENAI_API_KEY`
- `OPENROUTER_API_KEY`
- `TTS_FEMALE_VOICE`, `TTS_MALE_VOICE`

Text model routes are versioned product configuration in
`convex/domains/access/ai_model_policy.ts`. Access Plans select a policy;
model names are not deployment environment variables.

## Deployment

Vercel builds `expo/` into myl2.app (see `expo/vercel.json`); iOS builds are
described in `docs/releases.md`. Convex owns the database and all backend
work. The active backend is the development deployment
`dev:impressive-jay-592`; see `AGENTS.md` before deploying anything.

## Package manager

Use pnpm 12.16.1, pinned in `package.json`. Run `make install` to install the
locked dependencies with `pnpm install --frozen-lockfile`. Commit `pnpm-lock.yaml`
when changing dependencies. Keep each package root independent; pnpm shares package
contents through its global store. Do not commit `node_modules` or create npm/yarn
lockfiles. Dependency build permissions live in `pnpm-workspace.yaml`.
