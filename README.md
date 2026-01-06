# L2 - Language Learning App

A modern language learning application that helps you master vocabulary through **personalized, authentic content** and **intelligent spaced repetition**. Built with Next.js, Firebase, and Gemini AI.

---

## Product Overview

L2 is designed for one thing: **learning vocabulary in context, the way real people speak**. Instead of sterile flashcards and textbook dialogues, L2 generates content that feels like authentic digital artifacts—WhatsApp messages, work chats, tweets, blog posts—tailored to your level, interests, and goals.

---

## Core Features

### 1. **Personalized Onboarding: Who You Are Shapes What You Learn**

When you first sign up, L2 builds a detailed learner profile through a multi-step onboarding flow. This isn't just setup—it's the foundation that powers every piece of content you'll see.

#### What We Capture:

1. **Your Identity**
   - **Name**: For personalized greetings and UI elements
   - **Birth Year**: Ensures age-appropriate cultural references and vocabulary

2. **Your Language Journey**
   - **Target Language**: What you're learning (currently Italian, German, Spanish)
   - **Proficiency Level** (1-6):
     - **Level 1 - Total Stranger**: "I don't recognize a single word"
     - **Level 2 - The Tourist**: "I know 'Hello' and maybe 'Coffee'"
     - **Level 3 - The Eavesdropper**: "I understand the gist but can't speak"
     - **Level 4 - The Basic Speaker**: "I can survive daily life with simple sentences"
     - **Level 5 - The Intermediate**: "I can discuss opinions, but struggle with nuance"
     - **Level 6 - The Almost-Native**: "I'm refining my flow and professional vocabulary"

3. **Your Learning Persona** (Choose 1)
   
   This dictates the **voice and tone** of all AI-generated content:
   - **The Insider**: Street-smart, uses real slang and raw language from local bars
   - **The Journalist**: Sharp, objective, sophisticated vocabulary
   - **The Thinker**: Deep, contemplative, evocative language
   - **The Catalyst**: High-energy, motivational, punchy sentences
   - **The Tourguide**: Cultural, idiomatic, teaches regional expressions

4. **Your Conversation Domains** (Select up to 5)
   
   These ground your content in **situations you care about**:
   - **Core**: Food & Dining, Work & Office, Tech & Internet, Social Life & Dating, Travel & Navigation, News & Events
   - **Advanced**: Psychology & Behavior, History & Society, Philosophy & Ideas, Science & Explanation

5. **Your Primary Missions** (Select 1-2)
   
   Your high-level goals:
   - **Social Ninja**: Understand memes, tweets, comments
   - **The Professional**: Handle meetings and technical articles
   - **The Explorer**: Navigate cities and talk to locals
   - **The Intellectual**: Read philosophy and complex news
   - **The Resident**: You're moving there soon; need to survive and thrive
1.  **Your Identity**
    -   **Name**: For personalized greetings and UI elements
    -   **Birth Year**: Ensures age-appropriate cultural references and vocabulary

2.  **Your Language Journey**
    -   **Target Language**: What you're learning (currently Italian, German, Spanish)
    -   **Proficiency Level** (1-6):
        -   **Level 1 - Total Stranger**: "I don't recognize a single word"
        -   **Level 2 - The Tourist**: "I know 'Hello' and maybe 'Coffee'"
        -   **Level 3 - The Eavesdropper**: "I understand the gist but can't speak"
        -   **Level 4 - The Basic Speaker**: "I can survive daily life with simple sentences"
        -   **Level 5 - The Intermediate**: "I can discuss opinions, but struggle with nuance"
        -   **Level 6 - The Almost-Native**: "I'm refining my flow and professional vocabulary"

3.  **Your Learning Persona** (Choose 1)

    This dictates the **voice and tone** of all AI-generated content:
    -   **The Insider**: Street-smart, uses real slang and raw language from local bars
    -   **The Journalist**: Sharp, objective, sophisticated vocabulary
    -   **The Thinker**: Deep, contemplative, evocative language
    -   **The Catalyst**: High-energy, motivational, punchy sentences
    -   **The Tourguide**: Cultural, idiomatic, teaches regional expressions

4.  **Your Conversation Domains** (Select up to 5)

    These ground your content in **situations you care about**:
    -   **Core**: Food & Dining, Work & Office, Tech & Internet, Social Life & Dating, Travel & Navigation, News & Events
    -   **Advanced**: Psychology & Behavior, History & Society, Philosophy & Ideas, Science & Explanation

5.  **Your Primary Missions** (Select 1-2)

    Your high-level goals:
    -   **Social Ninja**: Understand memes, tweets, comments
    -   **The Professional**: Handle meetings and technical articles
    -   **The Explorer**: Navigate cities and talk to locals
    -   **The Intellectual**: Read philosophy and complex news
    -   **The Resident**: You're moving there soon; need to survive and thrive

**How It Works:**
All this data is stored in `users/{uid}` in Firestore. You can view and edit your profile anytime via **Settings → Profile**.

---

### 2. **Daily Digest: Graded Realism with Content Entropy System**

Every day, L2 generates up to `FEED_CONFIG.maxDailyItems` (currently **10**) pieces of reading content. But these aren't textbook stories—they're **authentic digital artifacts** designed to feel real and unpredictable.

#### The Philosophy: "Graded Realism" + "Controlled Chaos"

Content must be:
- **Authentically Messy**: Uses fillers, slang, fragments—like real native speakers
- **Strategically Comprehensible**: Scaled to your exact proficiency level
- **Unpredictably Fresh**: 6 dimensions of entropy ensure no two pieces feel the same

#### How Content is Generated

**Step 1: The Director Selects a Scenario with Entropy**

Before calling the AI, the system deterministically picks across **6 dimensions**:

1.  **Topic with Exploration (20% discovery mode)**:
    -   80% of the time: Your chosen domains
    -   20% of the time: **Adjacent topics** for intellectual discovery
        -   Example: If you selected "Tech & Software", you might get "cryptography and privacy" or "the attention economy"
        -   150 curated adjacent topics across all domains

2.  **Medium** (artifact type): WhatsApp, Work Chat, Tweet, Email, Voice Note, Fridge Note, or Blog Post
    -   Mapped to your domains (e.g., "Work & Office" → Work Chat or Email)

3.  **Speech Act** (social move): Apology, Request, Complaint, Excuse, Invitation, Refusal, Gossip, etc.
    -   Biased toward your persona (e.g., "The Insider" prefers Gossip and Small Talk)

4.  **Angle Directive** (how to approach the topic):
    -   `zoom_micro`: Focus on one tiny detail
    -   `compare`: Juxtapose two things
    -   `origin_story`: Trace how something began
    -   `misconception`: Bust a common myth
    -   `listicle`: Structure as a short list
    -   And 3 more meta-level creative constraints

5.  **Take** (stance/perspective, persona-biased):
    -   Contrarian, Nostalgic, Futurist, Provocateur, Celebratory, Confessional, etc.

6.  **Tone** (emotional coloring, persona-biased):
    -   Sarcastic, Enthusiastic, Dry, Melancholic, Raw (profane), Whimsical, Stoic, etc.

**Step 2: Vocabulary Seeding (Hot/Cold Strategy)**

The system fetches terms from your library using a 60/40 split:
- **Hot Pool (60%)**: Recently reviewed terms (last 3 days) for reinforcement
- **Cold Pool (40%)**: Stale terms (7+ days) for retrieval practice
- Injected naturally into the content if contextually appropriate

**Step 3: The AI Generates Content with Constraints**

The system sends a **Chain-of-Thought prompt** to Gemini Flash that includes:
- **System Persona**: A "Scriptwriter and Sociolinguist" who specializes in realism
- **Voice Directives**: Combination of Angle + Take + Tone for unique flavor
- **Grime Rules** for your level:
  - **Level 1-2**: Simple grammar, max 1 filler (e.g., "Beh", "Allora"), no typos
  - **Level 3-4**: Past tenses allowed, 2 fillers, contractions OK
  - **Level 5-6**: Full native complexity, intentional typos, slang, idioms
- **Few-Shot Examples**: "Bad generic" vs "Good grime" samples for your level
- **Target Word Count**: Jittered ±20% for length variety
- **Vocabulary Seeds**: Specific terms to weave in naturally

**Step 3: The AI Returns Structured Content**

Every piece includes:
- **Hook** (English): A 1-sentence "social primer" explaining what you'll observe
  - Example: *"How to apologize without losing face"*
  - Displayed with 💡 on cards and start screen
- **Medium**: The artifact type (e.g., "WORK CHAT")
- **Title & Topic**: What the content is about
- **Stealables**: 2-3 native-sounding phrases with explanations
  - Example: `"Beh, vabbè" → "Filler combo that softens disagreement"`
- **Paragraphs**: The actual content with sentence-level translations

#### Business Rules

- **Daily Limit**: Max `FEED_CONFIG.maxDailyItems` items per day (enforced even if user forces generation)
- **Generation Block**: Won't generate new content if ≥ `FEED_CONFIG.maxUnreadBeforeBlock` (currently **5**) unread items exist
- **Stale Content**: If yesterday's content is unread, a dismissible prompt appears

#### Reading Experience

Once you open a content item, you see:
1. **Start Screen**: Title, hook (💡), topic, estimated read time
2. **Reading Phase**: Choose your mode:
   - **Sentence Mode**: Navigate one sentence at a time
   - **Paragraph Mode**: Navigate paragraph-by-paragraph
   - **Article Mode**: Full scrollable text
3. **Interactive Reading (Smart Selection)**:
   - **Select any term** (1-5 words) to get a context-aware translation
   - **Gemini-Powered**: Meaning is specific to the current context
   - **Smart Context**: Automatically extracts surrounding words within sentence boundaries
   - **Save to Library**: Instantly save new terms or add new meanings to existing terms
4. **End Screen**: 🎉 Completion celebration

**Progress Tracking:**
- 0-based indexing (sentence 1 of 10 = 0%, sentence 2 = 10%, etc.)
- Progress saved automatically to Firestore

---

### 3. **Vocabulary Manager & Spaced Repetition**

The core vocabulary system helps you **retain what you learn** through intelligent review scheduling.

#### Adding Terms

- **Manual Add**: Input a term, AI generates translation and context
- **Language Aware**: System detects the source language from your input to ensure accurate suggestions

#### Spaced Repetition (Levels 0-4)

Terms progress through 5 levels:
- **Level 0** (Slate): New term
- **Level 1** (Orange): Seen once
- **Level 2** (Gold): Getting familiar
- **Level 3** (Teal): Well-known
- **Level 4** (Emerald): Mastered

Each level is visually represented with **color-coded progress rings** and icons.

#### Practice Sessions

**Mode Selection:**
- **Quick Session**: 5 terms (10 tasks, ~5 minutes)
- **Standard Session**: 10 terms (20 tasks, ~10 minutes)

**Term Selection Algorithm:**

The system uses an intelligent selection algorithm that converges to target percentages over 10-20 sessions:

- **Session Cooldown (12 hours)**: Terms reviewed recently are excluded to prevent back-to-back repetition
- **Pool Distribution**:
  - **40% Overdue**: Terms due for review based on SRS intervals
  - **20% Fresh Adds**: Level 0 terms added in the last 48 hours (prioritizes newly saved terms from digest)
  - **20% Bridge**: Terms appearing in the context sentences of other selected terms (thematic clustering)
  - **10% Stale New**: Older level 0 terms
  - **10% Backfill**: Priority-based fill from remaining terms
- **Smart Allocation**: Uses `Math.floor()` + backfill to ensure sessions are always full (exactly 5 or 10 terms)

**Dual-Task Loop:**
Every term is tested twice:
1. **Context Inference**: Infer the meaning from a sentence (term is blurred)
2. **Sentence Scramble**: Reconstruct the context sentence

**Scoring:**
- **Promotion**: Only levels up if **both tasks** completed without peeking
- **Peeking**: Using "Show Options" or "Peek Meaning" blocks promotion
- **Self-Grading**: "Reveal Term" → self-grade ("Knew It" vs "Didn't Know")

---

### 4. **Authentication \u0026 Account Management**

L2 supports two convenient ways to create an account and sign in:

#### Email/Password Authentication

- **Sign Up**: Create an account with your email, password, and display name
- **Sign In**: Log in with your email and password
- **Password Reset**: Forgot your password? Request a reset link via email
- **Email Verification** (Feature Flagged):
  - When enabled (`FEATURES.EMAIL_VERIFICATION_REQUIRED = true`), users must verify their email before accessing the app
  - Verification email sent automatically after signup
  - Dedicated verification page (`/verify-email`) with:
    - Step-by-step instructions
    - Resend verification email button
    - "I've Verified My Email" button to check status
    - Sign out option
  - Protected routes enforce verification check
- **Form Validation**: Real-time validation for email format, password strength (6+ characters), and password confirmation
- **Error Handling**: User-friendly error messages for common issues (email already in use, invalid credentials, weak passwords, etc.)

#### Google OAuth

- **One-Click Sign In**: Authenticate instantly with your Google account
- **Seamless Integration**: Uses Firebase Authentication with Google as a provider

#### Premium Login UI

The login page features a modern, tabbed interface:
- **Sign In / Sign Up Tabs**: Switch between modes seamlessly
- **Icon-Enhanced Fields**: Email, password, and name inputs with visual icons
- **Password Visibility Toggle**: Eye icon to show/hide passwords
- **Forgot Password Link**: Quick access to password reset flow
- **Visual Separator**: Clean "or continue with" divider between email and Google auth
- **Loading States**: Disabled forms and loading indicators during authentication
- **Responsive Design**: Optimized for mobile and desktop

---

### 5. **Introduction Walkthrough: Premium App Onboarding**
291. 
292. After completing the initial profile setup, new users are greeted with a premium, multi-slide introduction walkthrough that highlights the app's core value pillars.
293. 
294. #### Interactive Experience:
295. - **Multi-Slide Navigation**: 5 curated slides covering the Navigation Hub, "Add Term" logic, Practice Mode, and Daily Digest.
296. - **Modern Gestures**: Supports horizontal swipe navigation and drag-to-dismiss behavior.
297. - **Premium UI**: 
298.   - **Glassmorphism**: High-blur translucent backdrops for a focused, high-end feel.
299.   - **Snappy Transitions**: Optimized 150ms transitions ensure the interface feels instant and responsive.
300.   - **Branding**: Integrated "L2" typography for consistent brand identity.
301. - **One-Time Display**: User choice (Completed/Skipped) is persisted in Firebase to ensure it only appears once per account.
302. 
303: ---
304: 
305: ### 6. **Additional Features**

- **Text-to-Speech (TTS)**: Gemini-powered pronunciation with in-memory caching
- **Swipe to Delete**: Mobile-first vocabulary management
- **Favorites**: Star terms for quick access
- **Client-Side Search**: Instant search and filtering without Firebase re-reads
- **AI Chat**: Dedicated chat interface for future conversational practice
- **Terminal Game**: Retro text adventure for language practice

---

## Configuration Variables

All behavioral settings are centralized in configuration files for easy adjustment:

### Content Pipeline (`src/constants/content-pipeline.ts`)
- **MEDIUMS**: Available artifact types (7 types)
- **SPEECH_ACTS**: Social moves (12 types)
- **GRIME_MATRIX**: Linguistic rules per level (6 levels)
- **DOMAIN_TO_MEDIUM_MAP**: Which artifacts suit which domains

### Feed Configuration (`src/constants/feed.ts`)
- **maxDailyItems**: Daily content generation limit (currently 3)
- **maxUnreadBeforeBlock**: Unread threshold for blocking generation (currently 5)
- **complexity**: Word count, sentence length, paragraph count per proficiency level
- **personaStyles**: Voice descriptions for each persona

---

## Tech Stack

- **Framework**: Next.js 16 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS v4, shadcn/ui (Radix Primitives)
- **Backend**: Firebase (Auth, Firestore)
- **AI**: @google/genai (Gemini Flash Preview)
- **Animations**: framer-motion
- **PWA**: next-pwa

---

## Setup

### 1. Prerequisites

- Node.js 18+
- Firebase Project
- Google Cloud API Key (for Gemini)

### 2. Environment Variables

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

### 3. Firebase Setup

1. Create a Firebase project
2. Enable **Authentication** with the following providers:
   - **Google Authentication**: For OAuth sign-in
   - **Email/Password**: For email-based accounts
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

### 4. Running Locally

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
