# L2 - Language Learning App

A modern language learning application that helps you master vocabulary through **personalized, authentic content** and **intelligent spaced repetition**. Built with Next.js, Firebase, and Gemini AI.

Last updated: 2026-01-26

---

## What is L2?

L2 is designed for one thing: **learning language in context, the way real people speak**. Instead of sterile flashcards and textbook dialogues, L2 generates content that feels like authentic digital artifacts—WhatsApp messages, work chats, tweets, blog posts—tailored to your level, interests, and goals.

---

## Core Features

### 1. Personalized Onboarding
New users complete a multi-step flow that captures their identity, language goals, proficiency level (1-6), learning persona, conversation domains, and missions. This profile powers all AI-generated content.

### 2. Daily Digest
AI-generated reading content (up to 5 items/day) using a "Graded Realism" approach with an LLM topic-idea pool and a two-pass quality refinement step. Content feels like real digital artifacts with authentic language, fillers, and slang appropriate to your level. Includes interactive reading modes and smart term selection.

### 3. Vocabulary Manager & Practice
- **Term Library**: Add terms manually or save from reading content
- **Spaced Repetition**: 5-level system (0-4) with intelligent review scheduling
- **Practice Modes**: Choose from **Smart** (SRS), **Newest**, **Hardest**, or **Random**.
- **Session Duration**: Short (5 terms) or Long (10 terms) with dual-task testing.

### 4. Authentication
Email/password and Google OAuth. Optional email verification (feature flagged).

### 5. Additional Features
- Text-to-Speech (feature flagged)
- AI Chat interface
- Terminal text adventure game
- Introduction walkthrough for new users

---

## Tech Stack

- **Framework**: Next.js 16 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS v4, shadcn/ui (Radix Primitives)
- **Backend**: Firebase (Auth, Firestore)
- **AI**: @google/genai (Gemini)
- **Animations**: framer-motion
- **PWA**: next-pwa

---

## Setup

### Prerequisites
- Node.js 18+
- Firebase Project
- Google Cloud API Key (for Gemini)

### Environment Variables

Create a `.env.local` file:

```bash
# Firebase Client Config
NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=...
NEXT_PUBLIC_FIREBASE_PROJECT_ID=...
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=...
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
NEXT_PUBLIC_FIREBASE_APP_ID=...

# Gemini API Key
GEMINI_API_KEY=...
```

### Firebase Setup

1. Create a Firebase project
2. Enable **Authentication** (Google + Email/Password providers)
3. Enable **Firestore** with security rules:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
```

### Running Locally

```bash
npm install
npm run dev
```

Visit `http://localhost:3000`

---

## Deployment

```bash
npm run build
firebase deploy --only hosting
```

---

## License

MIT
