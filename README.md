# L2 - Language Learning App

A modern, PWA-enabled language learning application built with Next.js, Firebase, and Gemini AI.

## Features

- **Google Authentication**: Secure login via Firebase Auth.
- **AI Translation**: Automatically translates terms and context phrases using Gemini Flash Lite.
- **Spaced Repetition System (SRS)**: Smart practice algorithm prioritizing terms aimed for review.
- **PWA Support**: Installable on mobile devices.
- **Dynamic Level Indicators**: Color-coded sliders and circular progress rings with level-specific icons to track proficiency visually.
- **Text-to-Speech (TTS)**: Instant pronunciation for terms and phrases with optimized prompt engineering and in-memory caching.
- **Swipe to Delete**: Mobile-first interaction for managing your vocabulary list.

## Setup

### 1. Prerequisites

- Node.js 18+
- Firebase Project
- Google Cloud API Key (for Gemini)

### 2. Environment Variables

Create a \`.env.local\` file in the root directory:

\`\`\`bash
# Firebase Client Config (Get these from Firebase Console > Project Settings)
NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=...
NEXT_PUBLIC_FIREBASE_PROJECT_ID=...
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=...
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
NEXT_PUBLIC_FIREBASE_APP_ID=...

# Gemini API Key (Get from Google AI Studio)
GEMINI_API_KEY=...
\`\`\`

### 3. Firebase Setup

1. Go to [Firebase Console](https://console.firebase.google.com/).
2. Create a new project.
3. Enable **Authentication** and add **Google** provider.
4. Enable **Firestore Database** in **production mode**.
   - Set security rules allows read/write for authenticated users:
     \`\`\`
     rules_version = '2';
     service cloud.firestore {
       match /databases/{database}/documents {
         match /users/{userId}/{document=**} {
           allow read, write: if request.auth != null && request.auth.uid == userId;
         }
       }
     }
     \`\`\`

### 4. Running Locally

\`\`\`bash
npm install
npm run dev
\`\`\`

Visit \`http://localhost:3000\`.

## PWA

The app is configured as a PWA. To test installability, run the production build:

\`\`\`bash
npm run build
npm start
\`\`\`

## Tech Stack

- Next.js 15 (App Router)
- Tailwind CSS + shadcn/ui
- Firebase (Auth, Firestore)
- @google/genai (Gemini 1.5/2.0)
- framer-motion (Gestures & Animations)
- next-pwa
