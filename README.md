# L2

L2 is a language-learning app for building a personal vocabulary library,
reading generated daily material, practicing terms, and chatting with an AI tutor.

It is built with Next.js, Convex, Clerk, Tailwind, and OpenAI.

## What It Does

- Save terms with meanings, context phrases, notes, favorites, and SRS status.
- Read personalized daily readings with sentence/paragraph/article modes.
- Practice terms through Convex-backed sessions and cooldown rules.
- Chat with an AI tutor using persisted conversation history.
- Use speech features for transcription and text-to-speech playback.
- Complete onboarding to set target language, proficiency, interests, and tone.

## Stack

- Next.js 16 App Router
- React 19 and TypeScript
- Tailwind CSS v4 with shadcn/Radix UI primitives
- Convex for database, queries, mutations, and generated types
- Clerk for authentication
- OpenAI and LangChain for AI features
- `framer-motion` for interaction motion

## Setup

Install dependencies:

```bash
pnpm install
```

Create local env files from the examples:

```bash
cp .env.development.example .env.development.local
cp .env.production.example .env.production.local
```

Fill in the Clerk and Convex frontend values locally. Put OpenAI/model/TTS values
on Convex with `pnpm exec convex env set`; they are backend secrets.

## Development

Run the Next dev server:

```bash
pnpm run dev
```

Run Convex for function sync, generated types, and backend actions:

```bash
pnpm exec convex dev
```

Useful checks:

```bash
pnpm run lint
pnpm run build
```

## Environment

Vercel/Next frontend environment:

- `NEXT_PUBLIC_CONVEX_URL`
- `NEXT_PUBLIC_CONVEX_SITE_URL`
- `CONVEX_DEPLOYMENT`
- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
- `CLERK_SECRET_KEY`

`CLERK_SECRET_KEY` is still needed by Vercel because route protection runs in
Clerk middleware. OpenAI/OpenRouter/model/TTS secrets should not be configured in Vercel.

Convex backend environment:

- `CLERK_JWT_ISSUER_DOMAIN`
- `OPENAI_API_KEY`
- `OPENROUTER_API_KEY`

Voice selection:

- `TTS_FEMALE_VOICE`
- `TTS_MALE_VOICE`

Text model routes are versioned product configuration in
`src/domains/access/ai-model-policy.ts`. Access Plans select a policy; model
names are not deployment environment variables.

## Project Layout

- `src/app/` - routes and pages
- `src/components/` - feature UI and shared components
- `src/lib/` - app logic, AI services, mappers, caches
- `src/constants/` - config, feature flags, prompt constants
- `src/types/` - shared TypeScript types
- `convex/` - backend schema, validators, queries, mutations, and actions

## Deployment

The app is intended for Vercel plus Convex. Vercel hosts the Next frontend and
Clerk middleware; Convex owns the database and AI/backend work.

For a Vercel deployment pointed at the development backend, set Vercel env vars
to the development Convex and Clerk values. The committed
`.env.vercel-development.example` is the frontend-only copy list:

```bash
CONVEX_DEPLOYMENT=dev:impressive-jay-592
NEXT_PUBLIC_CONVEX_URL=https://impressive-jay-592.eu-west-1.convex.cloud
NEXT_PUBLIC_CONVEX_SITE_URL=https://impressive-jay-592.eu-west-1.convex.site
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
```

For production, use the production Convex and Clerk values:

```bash
CONVEX_DEPLOYMENT=prod:aware-salamander-508
NEXT_PUBLIC_CONVEX_URL=https://aware-salamander-508.eu-west-1.convex.cloud
NEXT_PUBLIC_CONVEX_SITE_URL=https://aware-salamander-508.eu-west-1.convex.site
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_live_...
CLERK_SECRET_KEY=sk_live_...
```

The committed `.env.vercel-production.example` has the production frontend-only
copy list.

Set AI provider keys and voice choices on the matching Convex deployment, not
in Vercel:

```bash
pnpm exec convex env set CLERK_JWT_ISSUER_DOMAIN "https://your-clerk-issuer"
pnpm exec convex env set OPENAI_API_KEY "..."
pnpm exec convex env set OPENROUTER_API_KEY "..."
pnpm exec convex env set TTS_FEMALE_VOICE "marin"
pnpm exec convex env set TTS_MALE_VOICE "cedar"
```

Then verify:

```bash
pnpm run build
```

## Package manager

Use pnpm 12.16.1, pinned in `package.json`. Run `make install` to install the
locked dependencies with `pnpm install --frozen-lockfile`. Commit `pnpm-lock.yaml`
when changing dependencies. Keep each package root independent; pnpm shares package
contents through its global store. Do not commit `node_modules` or create npm/yarn
lockfiles. Dependency build permissions live in `pnpm-workspace.yaml`.
