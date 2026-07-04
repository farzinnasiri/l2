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

Fill in the Clerk, Convex, and OpenAI values in those files.

## Development

Run the Next dev server:

```bash
npm run dev
```

Run Convex locally for function sync and generated types:

```bash
npx convex dev
```

Useful checks:

```bash
npm run lint
npm run build
```

## Environment

Required app wiring:

- `NEXT_PUBLIC_CONVEX_URL`
- `NEXT_PUBLIC_CONVEX_SITE_URL`
- `CONVEX_DEPLOYMENT`
- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
- `CLERK_SECRET_KEY`
- `CLERK_JWT_ISSUER_DOMAIN`
- `OPENAI_API_KEY`

Model and voice selection:

- `CHAT_MODEL`
- `CONTENT_MODEL`
- `FAST_MODEL`
- `TRANSCRIPTION_MODEL`
- `TTS_MODEL`
- `TTS_FEMALE_VOICE`
- `TTS_MALE_VOICE`

## Project Layout

- `src/app/` - routes and server actions
- `src/components/` - feature UI and shared components
- `src/lib/` - app logic, AI services, mappers, caches
- `src/constants/` - config, feature flags, prompt constants
- `src/types/` - shared TypeScript types
- `convex/` - schema, validators, queries, mutations

## Deployment

The app is intended for Vercel plus a production Convex deployment. Configure the
production environment variables in Vercel before building or deploying.

```bash
npm run build
```
