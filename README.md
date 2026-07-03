# L2 - Language Learning App

A modern language learning application for vocabulary, personalized reading, practice, chat, transcription, and text-to-speech. Built with Next.js, Convex, Clerk, and OpenAI.

## Tech Stack

- Next.js 16 App Router
- TypeScript
- Tailwind CSS v4 and shadcn/ui
- Convex backend and database
- Clerk authentication
- LangChain/OpenAI for chat, content, translation, transcription, and speech
- Vercel-ready frontend deployment

## Environment

Use the matching example file for each environment:

```bash
cp .env.development.example .env.development.local
cp .env.production.example .env.production.local
```

Required values:

- `NEXT_PUBLIC_CONVEX_URL`
- `NEXT_PUBLIC_CONVEX_SITE_URL`
- `CONVEX_DEPLOYMENT`
- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
- `CLERK_SECRET_KEY`
- `CLERK_JWT_ISSUER_DOMAIN`
- `OPENAI_API_KEY`

Model selection is environment-driven:

- `CHAT_MODEL`
- `CONTENT_MODEL`
- `FAST_MODEL`
- `TRANSCRIPTION_MODEL`
- `TTS_MODEL`
- `TTS_FEMALE_VOICE`
- `TTS_MALE_VOICE`

## Development

```bash
npm install
npm run dev
```

For Convex schema/function deployment and type generation:

```bash
npx convex dev
```

## Production

The app is intended to be deployed on Vercel from GitHub. Configure the production environment variables in Vercel and the production Convex deployment before building.

```bash
npm run build
```
