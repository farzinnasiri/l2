# L2

L2 is a language-learning app for building a personal vocabulary library,
reading generated daily material, practicing terms, and chatting with an AI tutor.

It is built with Next.js, Convex, Clerk, Tailwind, and OpenAI.

## What It Does

- Save terms with meanings, context phrases, notes, favorites, and SRS status.
- Read personalized daily digest items with sentence/paragraph/article modes.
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
npm install
```

Create local env files from the examples:

```bash
cp .env.development.example .env.development.local
cp .env.production.example .env.production.local
```

Fill in the Clerk and Convex frontend values locally. Put OpenAI/model/TTS values
on Convex with `npx convex env set`; they are backend secrets.

## Development

Run the Next dev server:

```bash
npm run dev
```

Run Convex for function sync, generated types, and backend actions:

```bash
npx convex dev
```

Useful checks:

```bash
npm run lint
npm run build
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

Model and voice selection:

- `GENERAL_CHAT_MODEL`
- `GUIDED_LEARNING_MODEL`
- `READING_IMPORT_MODEL`
- `GENERAL_CHAT_FALLBACK_MODEL`
- `READING_COACH_MODEL`
- `ROLEPLAY_LIVE_MODEL`
- `ROLEPLAY_COACH_MODEL`
- `CONTENT_MODEL`
- `FAST_MODEL`
- `TRANSCRIPTION_MODEL`
- `TTS_MODEL`
- `TTS_FEMALE_VOICE`
- `TTS_MALE_VOICE`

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

Set AI/model/TTS values on the matching Convex deployment, not in Vercel:

```bash
npx convex env set CLERK_JWT_ISSUER_DOMAIN "https://your-clerk-issuer"
npx convex env set OPENAI_API_KEY "..."
npx convex env set OPENROUTER_API_KEY "..."
npx convex env set GENERAL_CHAT_MODEL "x-ai/grok-4.5"
npx convex env set GUIDED_LEARNING_MODEL "gpt-5.5"
npx convex env set READING_IMPORT_MODEL "google/gemini-3.1-flash-lite"
npx convex env set GENERAL_CHAT_FALLBACK_MODEL "openai/gpt-5.4"
npx convex env set READING_COACH_MODEL "gpt-5.4"
npx convex env set ROLEPLAY_LIVE_MODEL "gpt-5.4"
npx convex env set ROLEPLAY_COACH_MODEL "gpt-5.4"
npx convex env set CONTENT_MODEL "gpt-5.4"
npx convex env set FAST_MODEL "gpt-5.4-mini"
npx convex env set TRANSCRIPTION_MODEL "gpt-4o-transcribe"
npx convex env set TTS_MODEL "gpt-4o-mini-tts"
npx convex env set TTS_FEMALE_VOICE "marin"
npx convex env set TTS_MALE_VOICE "cedar"
```

Then verify:

```bash
npm run build
```
