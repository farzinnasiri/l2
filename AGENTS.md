# AGENTS.md

> **Purpose**: Guide AI agents to understand and modify this codebase effectively.
> The code is the ultimate source of truth—this file points you in the right direction.

---

## Quick Reference

| What | Where |
|------|-------|
| App routes | `src/app/` |
| UI components | `src/components/` |
| Shadcn primitives | `src/components/ui/` |
| Core logic | `src/lib/` |
| Type definitions | `src/types/` |
| Config & constants | `src/constants/` |
| Feature flags | `src/constants/features.ts` |
| Custom hooks | `src/hooks/` |

---

## Tech Stack

- **Framework**: Next.js 16 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS v4, Shadcn/UI (Radix Primitives)
- **Backend**: Firebase (Client SDK + Firestore)
- **AI**: @google/genai (Gemini Flash Lite for terms, Gemini 3 Flash Preview for content)
- **Animations**: `framer-motion` for gestures and transitions

### Commands
```bash
npm install          # Install dependencies
npm run dev          # Dev server (localhost:3000)
npm run lint         # ESLint
npm run build        # Production build
firebase deploy --only hosting  # Deploy
```

---

## App Routes

| Route | Purpose | Key Files |
|-------|---------|-----------|
| `/` | Main dashboard (term library) | `src/app/page.tsx`, `src/components/term-list.tsx` |
| `/feed` | Daily Digest reading | `src/app/feed/page.tsx`, `src/components/digest/` |
| `/practice` | Practice sessions | `src/app/practice/page.tsx`, `src/components/practice/` |
| `/chat` | AI Chat interface | `src/app/chat/page.tsx`, `src/components/chat/` |
| `/game` | Terminal text adventure | `src/app/game/page.tsx` |
| `/login` | Auth (sign in/up) | `src/app/login/page.tsx` |
| `/verify-email` | Email verification | `src/app/verify-email/page.tsx` |
| `/onboarding` | New user profile setup | `src/app/onboarding/page.tsx`, `src/components/onboarding/` |
| `/term/[id]` | Term detail view | `src/app/term/[id]/page.tsx` |

---

## Data Models

### Term (`src/types/index.ts`)
```typescript
interface Term {
    id: string;
    uid: string;
    term: string;
    meanings: TermMeaning[];  // Array of translations with context
    notes?: string;
    favorite?: boolean;
    status: number;           // 0-4 (SRS level)
    reviewCount: number;
    lastReviewedAt: Timestamp | null;
    createdAt: Timestamp;
    updatedAt: Timestamp;
}

interface TermMeaning {
    translation: string;
    grammaticalContext?: string;
    contextPhrase?: string;
    contextTranslation?: string;
}
```
**Collection**: `users/{uid}/{languageCode}` (e.g., `users/abc123/it` for Italian)

### ContentItem (`src/types/content.ts`)
```typescript
interface ContentItem {
    id: string;
    uid: string;
    title: string;
    topic: string;
    paragraphs: ContentParagraph[];
    hook?: string;              // English primer (e.g., "How to apologize without losing face")
    medium?: string;            // Artifact type (whatsapp, work_chat, tweet, etc.)
    stealables?: StealablePhrase[];  // Native-sounding phrases to learn
    meta?: { ... };             // Entropy metadata
    status: ContentStatus;      // 'unread' | 'in_progress' | 'complete'
    readProgress: number;
    generatedForDate: string;   // "YYYY-MM-DD"
    // ... timestamps
}
```
**Collection**: `users/{uid}/digest`

### UserProfile (`src/types/user.ts`)
```typescript
interface UserProfile {
    displayName: string;
    birthYear: number;
    targetLanguage: string;     // 'it', 'de', 'es' (expandable)
    proficiency: number;        // 1-6
    domains: string[];          // e.g., ['tech_software', 'food_dining']
    persona: number;            // 1-5
    missions: number[];         // 1-5
    onboardingStatus: 'completed' | 'pending';
    introWalkthroughStatus?: 'completed' | 'skipped' | null;
}
```
**Collection**: `users/{uid}`

### ChatMessage (`src/types/chat.ts`)
```typescript
interface ChatMessage {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    createdAt: Date;
}
```
**Collection**: `users/{uid}/chats/{chatId}/messages` (future implementation)

---

## Context Providers

The app uses several React Context providers. Most wrap the app in `src/app/layout.tsx`:

| Provider | File | Purpose |
|----------|------|---------|
| `AuthProvider` | `src/components/auth-context.tsx` | Firebase auth state, sign in/out methods |
| `LanguageProvider` | `src/components/language-context.tsx` | Current target language, collection name |
| `ContentProvider` | `src/components/content-context.tsx` | Daily digest state, generation triggers |
| `FilterProvider` | `src/components/filter-context.tsx` | Term list sorting/filtering |
| `OnboardingProvider` | `src/components/onboarding-provider.tsx` | Onboarding flow state |
| `WalkthroughProvider` | `src/components/walkthrough-provider.tsx` | Intro walkthrough state |
| `TTSProvider` | `src/components/tts-context.tsx` | Text-to-speech playback |

---

## Core Logic Files

### Term Management
- `src/lib/gemini.ts` — AI translation, meaning suggestions, transcription
- `src/components/add-term-modal.tsx` — Add term UI + logic
- `src/components/term-list.tsx` — Main term list with caching, pagination, search

### Practice System
- `src/lib/practice-logic.ts` — Term selection algorithms, task generation
- `src/constants/practice-config.ts` — All practice configuration (intervals, mode definitions)
- `src/components/practice/` — Practice UI (Minimal Modern Noir carousel)

**Practice Modes**:
1. **Smart**: Balanced SRS algorithm (Pools: 40% overdue, 20% fresh, 20% bridge, 10% stale new, 10% backfill)
2. **Newest**: Focuses on the most recently added terms (Level 0 and Level 1)
3. **Hardest**: Targets terms with high review counts but low SRS status
4. **Random**: Pure shuffle across the entire library (respects 12h cooldown)

**Session Configuration**:
- **Duration**: Short (5 terms / 10 tasks) or Long (10 terms / 20 tasks)
- **Cooldown**: 12-hour window to prevent immediate repetition (configurable)
- **Task Types**: `context-inference` and `sentence-scramble` (2 tasks per term)
### Daily Digest / Content Generation
- `src/lib/content-service.ts` — CRUD operations, generation orchestration
- `src/lib/content-director.ts` — Selects scenarios with 6 entropy dimensions
- `src/lib/content-generation.ts` — Prompt building, AI calls, topic-idea pass, optional two-pass quality refinement
- `src/lib/vocabulary-seeder.ts` — Hot/cold term injection strategy
- `src/constants/feed.ts` — Feed configuration (limits, complexity by level)
- `src/constants/content-pipeline.ts` — Mediums, speech acts, grime matrix
- `src/constants/adjacent-topics.ts` — 150 exploration topics

**Generation Notes**:
- Scenario selection is deterministic but diversified per-item via shuffled schedules (parallel-safe).
- Seed salt is user-specific (uid) and offset by previous daily count to avoid repeat combos.
- `FEED_CONFIG.complexity` now drives prompt constraints (word count, sentence length, paragraph count).
- Length tiers (very_short → story) define batch mix per proficiency and shape target length/paragraphs.
- Content forms (rant, mini story, listicle, etc.) and narrator modes (monologue, dialogue, third-person) add structural variety.
- Topics are proposed via an LLM idea pool and sampled per batch before content generation.
- Optional two-pass refinement and thinking level live in `FEED_CONFIG`.

**Content Entropy System** (7 dimensions):
1. Topic exploration (20% adjacent topics)
2. Angle directive (zoom_micro, compare, origin_story, etc.)
3. Take/stance (contrarian, nostalgic, futurist, etc.)
4. Tone (sarcastic, enthusiastic, dry, raw, etc.)
5. Length jitter (±20% word count)
6. Vocabulary seeding (60% hot/recent, 40% cold/stale)
7. Number injection (40% chance, realistic numbers like prices, weights, distances formatted as "DIGIT (spelled-out)")

> **Linguistic Traps**: The "The Misunderstanding" angle explicitly instructs the AI to build a plot around a common error (false friend, pragmatic failure) and correct it.

### Authentication
- `src/components/auth-context.tsx` — All auth methods
- `src/components/protected-route.tsx` — Route protection wrapper

### Text-to-Speech (TTS)
- `src/components/tts-context.tsx` — TTS state management and playback
- `src/app/tts-actions.ts` — Google Cloud TTS API integration
- `src/lib/tts-config.ts` — Voice configuration (2 voices: Female 1, Male 1)
- `src/lib/tts-cache.ts` — IndexedDB cache with 3-day TTL
- `src/components/tts-play-button.tsx` — Reusable play button component

**TTS Integration Points**:
- Term cards and detail pages
- Daily Digest content reader (Sentence, Paragraph, Article views)
- Settings dialog for voice/speed selection

**Voice Mapping** (Google Cloud Neural2):
- Female 1: `it-IT-Neural2-A`, `de-DE-Neural2-C`, `es-ES-Neural2-C`
- Male 1: `it-IT-Neural2-C`, `de-DE-Neural2-D`, `es-ES-Neural2-B`

### AI Chat Experience
- `src/lib/chat-service.ts` — Core AI logic, prompt building, history management
- `src/types/chat.ts` — Chat-specific type definitions
- `src/constants/chat-config.ts` — Chat model and behavior configuration
- `src/components/chat/` — Chat UI components (MessageList, ChatInput, etc.)

**Key Patterns**:
- **History Management**: Uses a `RollingWindowStrategy` (configurable limit) to manage context window.
- **System Prompts**: Templates powered by user context (persona, proficiency, domains).
- **Hybrid Input**: Unified bar for text (`Shift+Enter` for newline) and audio (hold-to-record).
- **Audio Feedback**: Live waveform visualization during recording.

---

## Feature Flags

Located in `src/constants/features.ts`:

```typescript
export const FEATURES = {
    TTS_ENABLED: true,                               // Text-to-speech (Google Cloud TTS)
    WIDE_EVENTS_ENABLED: process.env.NODE_ENV === 'development',  // Debug logging
    EMAIL_VERIFICATION_REQUIRED: true,               // Email verification for signup
}
```

**To add a new flag**: Add to this object, import where needed.

---

## UI/UX Conventions

### Styling
- Use `src/components/ui/` (Shadcn) for base elements
- Theme: System/Dark/Light via `next-themes`
- Aesthetic: "Premium" feel — glassmorphism, subtle borders, smooth transitions
- Dark mode: Use `bg-card` for overlaying elements (not transparent backgrounds)

### SRS Level Colors
Source of truth: `levelConfig` in `src/components/level-progress-ring.tsx`

| Level | Name | Color |
|-------|------|-------|
| 0 | Slate | `#94a3b8` |
| 1 | Orange | `#f97316` |
| 2 | Gold | `#eab308` |
| 3 | Teal | `#14b8a6` |
| 4 | Emerald | `#15803d` |

### Interaction Patterns
- **Swipe actions**: Use `framer-motion` — delete is immediate (no confirmation)
- **Dialogs**: Use `DeleteAlertDialog` for destructive actions in full-page views
- **Tabs**: Sliding pill pattern with `framer-motion` layout animations
- **Bottom sheets**: Portal-rendered at `document.body` with drag-to-dismiss
- **Hybrid Chat Input**: Unified bar where the record button transforms into a send button when text is present. Supports tap-to-send and long-press-to-record.

### Z-Index Hierarchy
- Dock navigation: `z-50`
- Selection popup trigger: `z-[200]`
- Bottom sheet backdrop: `z-[200]`
- Bottom sheet content: `z-[210]`
- Walkthrough modal: `z-[300]`

---

## Data & State Patterns

### Firestore
- Collections: `users/{uid}/terms` → actually `users/{uid}/{languageCode}` via `LanguageContext`
- Pagination: Cursor-based with `startAfter`, buffer size = 20
- Profile updates: Use `setDoc(..., { merge: true })` to preserve meta-fields

### Client-Side Caching
- Term list uses `allItems` cache for instant search/sort without Firebase re-reads
- CUD operations must call `updateCache` helper to sync local state
- TTS uses IndexedDB cache (50 entries, 3-day TTL with LRU eviction)

---

## Wide Event Logging

**Location**: `src/lib/wide-events/`

High-dimensional event logging for debugging user flows. Development only.

```typescript
import { createWideEvent } from "@/lib/wide-events";

const event = createWideEvent('event_type')
    .setUser(uid)
    .set('context.field', value)
    .startTiming('phase_name');
// ... do work ...
event.endTiming('phase_name')
    .success()  // or .failure(error)
    .emit();
```

**Event types**: `content_generation`, `content_read_start`, `content_read_complete`, `practice_session_start`, `practice_session_complete`, `term_add`, `term_update`, `term_delete`, `translation_request`

**Output**: Browser console (client) or terminal (server actions)

---

## Server Actions

Located in `src/app/`:

| File | Purpose |
|------|---------|
| `actions.ts` | General actions (future use) |
| `tts-actions.ts` | Text-to-speech generation (Google Cloud TTS) |
| `transcribe-actions.ts` | Audio transcription |

---

## Known Issues & Workarounds

| Issue | Solution |
|-------|----------|
| Vanishing dialogs | Use Shadcn `AlertDialog`, not `window.confirm` |
| Swipe click-through | Use `useRef` lock (`isDragging`) |
| Gemini `response.text` | It's a getter/property, not a function |
| Search "reload" flicker | Separate `isLoading` state + client-side cache |
| Modal shadow artifacts | `overflow-hidden` on rounded containers |
| React Strict Mode double-init | `useRef` guard for boot sequences |
| PWA accidental reload | `overscroll-behavior: none` in global CSS |

---

## Rules for Agents

1. **Aesthetics First**: UI changes must prioritize visual polish (animations, spacing, colors)
2. **Verify in Browser**: Complex interactions need Plan → Execute → Browser Test loop
3. **Single Source of Truth**: Check constants files before hardcoding values
4. **Update AGENTS.md**: When adding new patterns, conventions, or major features
5. **Feature Flags**: New experimental features should be flag-gated
6. **No Testing Required**: Manual testing only (no Jest/Playwright setup)

---

## Common Tasks

### Add a new feature flag
1. Add to `src/constants/features.ts`
2. Import and use: `if (FEATURES.MY_FLAG) { ... }`

### Add a new language
1. Languages are stored as `targetLanguage` in user profile ('it', 'de', 'es', etc.)
2. Term collections: `users/{uid}/{languageCode}`
3. Update language selector if needed: `src/components/language-selector.tsx`

### Add a new reading mode
1. Add to `ReadingMode` type in `src/types/content.ts`
2. Update `FEED_CONFIG.readingModes` in `src/constants/feed.ts`
3. Implement UI in `src/components/digest/`

### Add a new medium (content artifact type)
1. Add to `MEDIUMS` in `src/constants/content-pipeline.ts`
2. Update `DOMAIN_TO_MEDIUM_MAP` for domain associations
3. Add prompt examples if needed for grime levels

### Add a new practice task type
1. Update `TaskType` in `src/lib/practice-logic.ts`
2. Add task generation logic in `generateTasks()`
3. Create UI component in `src/components/practice/`
