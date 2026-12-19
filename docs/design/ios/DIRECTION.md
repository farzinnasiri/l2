# L2 on iPhone: direction

Started 2026-12-09 after Farzin's walkthrough of L2 Dev (`docs/reviews/2026-12-09-ios-walkthrough.md`).
Scope: the iPhone app only. The web and desktop app stay as they are.

## Brief

Partly **self-authored** from the product docs (`PRODUCT.md`, `docs/product/l2-character.md`) and this conversation.

1. **What and who.** L2 is an AI language coach that remembers you. Today it has one real user, Farzin: B1 in Italian, opens it on his phone between other things, and wants to get better at real conversations, not to finish lessons.
2. **Core action.** Open the app and do the next useful thing, which is either today's step that L2 picked or talking to L2. Most days, both.
3. **Platform.** iPhone first, built with Expo / React Native on iOS 26 (Liquid Glass, native tabs). Android isn't shipping.
4. **Feel.** Calm, present, specific. Farzin chose the **native iOS** direction: system sheets with grabbers, grouped-list Settings, plain dense rows, one flat background, SF Symbols. L2's personality comes from the face, accent colours and copy.
5. **Money.** Free for now. No paywall.
6. **Voice.** L2's character doc: present, straight-shooting, warm baseline, never cheerleading.
7. **What exists.** The face and its 11 coloured expressions, the app icon, the mode colours, the Tuscan hill illustration, and real data in Convex.
8. **Need.** Structure (IA) first, then every core screen at the critic's bar, then code.
9. **Image generation.** Not used.

## Current app

### What's wrong, structurally

The walkthrough logged 107 issues. Most trace back to five causes:

1. **The phone gets the web layout, shrunk.** Equal tiles, a card for every row, sheets sized as a fraction of the screen, and web-only code that crashes iOS.
2. **The same thing lives in several places.** "What should I do today" appears three times: Home's Up next, Plan's Today's plan, and the header's "Today 0 of 2" chip. Add time lives on Home and Plan. Challenges live in Plan and in a sheet with its own "Show all". Level progress shows in the account menu and on Plan.
3. **L2 is spread across shapes.** The Home composer turns into a conversation in place. Library has its own "Ask L2" dock that follows you into other tabs. Readings have a companion panel. History hides in the avatar menu. Each one is built differently.
4. **Home tries to be both a dashboard and a chat.** It has a greeting, the face, Up next, Capture, Add time, starter prompts and a composer, all on one screen, with a dead middle and the keyboard covering Send.
5. **Settings is a form, not a list.** Four tabs, a summary card, inline chips (15 topics) and pencil icons. It mixes how L2 talks to you with who you are.

### Keep, lose, unknown

The redesign must keep every **keep**.

| Thing | Verdict | Where it goes |
|---|---|---|
| Talking to L2 (text, dictation, photos, Conversation Focus, word selection, translation, audio, production help) | keep | One Chat screen, reachable from every tab |
| Session history | keep | Inside Chat, as "Conversations" |
| Today's plan (lesson + Everyday 1000 + time with Italian) | keep | Today, as the hero and the list |
| L2's check-in message | keep | Today, at the top, as one line from L2 |
| Practice modes: Learn with L2, Roleplay, Reading Lab, Describe a scene, Borgo | keep | Practice, as one list |
| Word review, typed recall, "Holding steady" | keep | Practice hero when words are due |
| Everyday 1000 journey | keep | Today (as a step) and Library (as a section) |
| Challenges | keep | Practice, one section; the active one also shows on Today |
| Words & phrases, Readings, term detail, import, capture | keep | Library |
| Time with Italian (exposure log) | keep | Today row, with a one-step sheet |
| Level, proficiency, language battery, Check my level | keep | Progress |
| What L2 knows | keep | Settings |
| Profile, persona, expression style, voice, theme, language | keep | Settings, as a grouped list |
| Greeting ("Morning, Farzin. You're becoming a regular…") | lose | L2's specific line replaces it |
| "Today 0 of 2" chip in the header | lose | Today *is* the plan |
| Capture / Add time buttons on Home | lose | Capture: Library's +. Time: Today's row |
| Starter prompt chips on Home | lose | Inside Chat, only before the first message |
| Plan tab | lose | Split into Today and Progress |
| Daily progress landscape card | unknown | Could carry the day's progress on Today; decided in the look |

### Decisions for Farzin

1. **Tabs change.** Home + Plan become **Today** and **Progress**: Today · Practice · Library · Progress.
2. **Chat leaves Home.** L2 is one bar above the tab bar on every tab, with a mic on the right that opens Chat already listening. Its placeholder rotates between a few short invitations, or says "Ask about these words" on Library. Today drops the face from the bar, since L2 is already in its sky. It opens the same Chat screen.
3. **Settings moves** to the avatar on Today, as a native grouped list.

## Structure

### Why this shape

- **One concept, one place** (single source of truth). Today's plan is shown once. L2 is reached one way. History lives with the conversations it lists.
- **The first ten seconds** go to the next step, not to a report or a greeting. Today's hero is the next activity, and the bar under it is L2.
- **L2 is present everywhere and never in the way.** The bar above the tab bar is iOS 26's bottom accessory (the slot Apple Music uses for the player). It's always one thumb away and takes no room inside screens. It carries the tab's context, so "Ask about these words" on Library opens Chat already holding them.
- **Native means no invented chrome.** Large titles, the floating glass tab bar, system sheets with detents, `.searchable` in Library, inset grouped lists in Settings, context menus for secondary actions, swipe actions on rows.

### Map

```
Tab bar (glass)  ┃ Today │ Practice │ Library │ Progress ┃
Bottom accessory ┃ (face) Message L2 …                 🎙 ┃   → Chat (full screen)

Today      large title "Today", date; avatar → Settings sheet
           L2's line (face + one sentence, tap → Chat on that topic)
           Hero: the next activity (compact card, mode colour) [Start]; tap it for the details and a swap
           Today fits a non-Plus phone without scrolling on an ordinary day
           The rest of today: rows with a check (Everyday 1000 step, time with Italian [Log])
           The active Challenge: one row, day 3 of 7

Practice   large title; hero when words are due: "12 words are due" [Review]
           Ways to practise: Learn with L2 · Roleplay · Reading Lab · Describe a scene · Borgo (rows, mode colour token)
           Challenges: active first, then "All 14 challenges" →

Library    large title, search in the nav bar, filter menu, + menu (add a word / import a reading)
           Segmented: Words · Readings
           Words: dense rows (term, meaning, stage dot), count in the header, a footer that says when the list ends
           Row tap → word sheet (term, meaning, example, stage, next review, audio)

Progress   large title; level B1, 34% to B2 (the hero); Check my level
           Words by stage (New → Mastered), time with Italian this week, the active challenge

Chat       nav: back · L2 (face) · Conversations (clock) · new (square.and.pencil)
           transcript; composer pinned to the keyboard (+ menu: Photos, Camera, Focus; field; mic/send)
           Help me start / Check my words appear above the composer only while drafting

Settings   sheet from the avatar: inset grouped list
           You (name, email) · Learning (language, level, goals, interests, situations)
           How L2 talks (persona, style, voice) · App (appearance, sounds, notifications)
           What L2 knows · Sign out
```

Not redesigned in this pass: the practice session task screens, the reader, Borgo, the level exam and onboarding. They keep working and get the new tokens.

## Exploration

Three looks for Today, all with the same native structure (`explore.html`, shots in `shots/explore/`):

- **A. The café table** (place · light · serif, New York · multi · colour objects). White ground, New York for display, SF for UI. Colour lives in objects: the next lesson is a lit card in its mode's hue, and each row has a small coloured token. The mode colours already in the app (Learn blue, Roleplay green, Reading, Describe) become an identity palette with one owner per hue.
- **B. Night radio** (media · dark · expanded SF · amber · type). L2's sentence is the hero, set big; one amber signal colour; numbers lead each row.
- **C. The hill town** (place · illustrated sky · SF Rounded · teal · illustration). A drawn Tuscan town fills the top third, and each step done lights a window.

**Pick: A, with B's idea that L2's line is set large.** A is the one that reads as a coach's plan you start from, and its palette reuses colours the app already has. B lost because a dark-only look fights the light desktop app and makes L2's sentence outrank the thing you came to do. C lost because the scene costs a third of the screen on every open and adds a new concept (windows) to learn. It would also be the hardest to build well in React Native.

Scan: one FAIL left, on C's Start button. It's a false positive: the button sits on the white panel, and the scanner reads the scene drawn behind the panel.

### Farzin's call (9 Dec)

C, the hill town, with two conditions. First, the scene has to earn its space: L2 lives in it, and it can be swiped. Second, the app's core design language stays. We fix it and make it consistent, native on each platform (web now, iOS now, Android later).

So the scene uses the **existing painted landscapes** (`assets/images/today-{morning,daytime,evening,night}.png`) rather than a new drawing. Type stays **Inter**, and colour stays the **appearance tokens** (`theme/appearance-tokens.ts`, including the user's accent). The face keeps its rings and expression colours. What changes is structure, spacing and behaviour.

## Design language (kept, made consistent)

| Layer | Web (unchanged) | iPhone |
|---|---|---|
| Content type | Inter | Inter (bundled already) |
| System chrome type | Inter | SF, through native components: tab bar, nav bar, sheets, menus, keyboard |
| Colour | appearance tokens | the same tokens; the accent follows Settings › Accent colour |
| Mode colours | Learn #7645cf · Roleplay #14945b · Reading #1976c6 · Describe #dd7227 · Borgo #826444 | same, each owns its hue and nothing else does |
| Illustration | landscape on Plan | landscape as Today's scene, by time of day |
| Radius | 4 / 8 / 12 / 16 / 20 / 24 / pill | same, plus the system's sheet and glass radii |
| Motion | `theme/motion.ts` springs | same springs; haptics added (below) |

**Type steps on iPhone (Inter):** 34/41 bold large title · 22/28 bold card title · 20/26 semibold L2's line · 17/22 semibold row title · 15/20 regular secondary · 13/18 semibold caption. Display numbers (level, minutes) use 64 to 96 extra-bold. Today's `type.display` (32) moves to 34 to match the iOS large title.

**Colour roles:** the accent marks interactive things and progress. Mode hues appear only on that mode's token and its hero card. Green is "done". Nothing else is coloured.

**Controls (9 Dec):** every round control is one thing: a 34pt filled circle in a 44pt target (`HeaderButton`, `CircleButton`, `RoundTrigger`, the speaker on a word). Back is a chevron, leaving a session or an editor is X; no text links for either. On iPhone a `Button` is a capsule, 50pt tall, and a secondary one is a quiet fill, not an outline. A screen that already has an Ask L2 button doesn't also float L2's face. Setup flows (roleplay, scene, Learn with L2, Reading Lab) on a phone are the page itself, not a card on it, with Back and Continue at the bottom.

## Screens (`mockup.html`, shots in `shots/r2/`)

1. **Today.** The scene is the header. It holds the date, the avatar, and L2 with its line in a speech bubble (Reply · Translate · Listen). You can swipe it to a second page, This week (days, minutes, level), which opens Progress. Below the scene: the next activity as the one hero card, then "Also today" as three rows. The whole day fits without scrolling.
2. **Composing (the signature).** Tap Reply or the Message L2 bar. The tab bar folds away and a composer rises above the keyboard: + on the left (opens Chat's "Bring into this talk" menu) and a solid pill with the text and Send. It is solid because glass over a busy card was unreadable on the phone (9 Dec). Reply attaches L2's line as the thing you're answering. Send opens Chat.
3. **Chat.** A glass back button, L2 in the title, and Conversations and New in one glass capsule. L2 writes as plain text and you write in accent-soft bubbles. A correction shows as a small line under your message. Words L2 wants you to learn get a dotted underline; tap one for its meaning and Save. Listen and Translate sit under each L2 message.
4. **Practice.** The word review is the dark hero (due count, minutes, slipping words, Review). Below it, the five modes, each with its own colour token, then Challenges.
5. **Library.** Large title, search, Words · Readings, a sort menu, and dense rows with a 4-step stage meter. Rows are grouped by when you added them. When you scroll, the title goes inline, the tab bar folds into a circle, and the L2 bar sits beside it. The list says when it ends.
6. **Word.** A sheet at the medium detent: the word, Listen, an example with its translation, the stage and next review, where it came from, then Ask L2 and Practise now.
7. **Log time.** One sheet, not a four-step wizard, on every platform: minutes with −/+ and the slider, "How closely?" (three tiles, required), "How much did you follow?" (five tiles, optional), then one "Add 25 min" button. Once you pick how much you followed, it says what the log counts for ("Counts as 15 min · 22 of 30 min today", or "Today's target met"). Source, topics and a note sit behind "What was it? (optional)".
8. **Settings.** A full sheet from the avatar (a page on desktop), as one grouped list on every platform: profile; Learning {language}; How L2 talks; App; What L2 knows; Log out. No icon squares and no tabs. Changes save as you make them; the theme previews while it saves. Profile edits open in place and come back to Settings.
9. **Progress.** Pushed from the week page: the level as the hero, Check my level, this week's bars, and words by stage.
10. **Today at night, dark.** The night landscape and the dark tokens. The panel switches to Done today / Still open.
11. **Face.** One set of proportions everywhere, measured from the brand mark (`assets/brand/l2-face-smile-transparent.svg`) and kept in `platform/sensory/l2-face/geometry.ts`. Both the native and the web face draw from it. (9 Dec: the earlier "bigger eyes, thinner rings" made L2 look odd on the phone and drifted from the web, so it was dropped.)

## Navigation

- Tabs: **Today · Practice · Library**. Progress is no longer a tab; it opens from Today's week page. You check progress now and then, and you shouldn't have to step past it every day.
- L2 bar on every tab. Its hint depends on the tab: "Message L2", or "Ask L2 about your words" on Library. The bar only ever holds L2: Search sits under the Library title and Add is a + in the header (9 Dec: search in the bar read as part of the composer). The mic was dropped from the bar; voice lives in Chat.
- Plan isn't a tab on iPhone: Today holds the plan and the Log time sheet. Challenges moved to Practice on every platform.
- Chat on iPhone reads like Messages: L2 in grey bubbles on the left, you in the accent on the right, no avatars, 17 pt text. One Listen/Translate row under each L2 turn; long press a bubble to look up words or copy. Bubbles that arrive together come in one at a time with typing dots between. The composer is one row: + and a pill with the mic or Send; writing help is a row of small chips above it.
- Every header uses one round button (a filled circle in a 44pt target) for close, back, history and new.
- Native stacks with large titles; swipe back everywhere. Sheets use system detents and the iOS 26 close (×) and confirm (✓) buttons.
- Long-press on a word, a message or a mode gives a context menu (Listen, Translate, Save, Ask L2).

## Motion and haptics

| Moment | Motion | Haptic |
|---|---|---|
| Tab change | native | selection |
| Scroll down a list | tab bar folds into a circle; L2 bar moves inline (`spring.settle`) | none |
| Tap Reply / L2 bar | tab bar folds, bar grows into composer, keyboard rises together (`spring.sheet`); face blinks to Listening | light impact |
| Send | composer content lifts into Chat (zoom transition from the bar) | soft impact |
| Scene page swipe | paged, rubber-banded at the ends | selection on settle |
| Plan row completes | ring fills, then turns green with a check | success notification |
| Log time ✓ | sheet dismisses; Today's ring animates from 10 to 35 | success notification |
| −/+ minutes, any tile or chip | value changes | selection |
| Settings toggle, segment, swatch | applies at once | selection |
| Face expression change | colours, lids and tilt blend over 420 ms from wherever they are, no hard steps | none |

With Reduce Motion on, folds and lifts become 200 ms crossfades. Haptics still fire.

## Build notes (for when this is approved)

- The tab bar that folds while composing isn't a stock behaviour: NativeTabs minimises on scroll, but not around a composer. Build the floating layer with `expo-glass-effect` (`GlassView` inside a `GlassContainer`, which merges and splits glass shapes natively), and drive the fold with Reanimated. Screens, stacks and sheets stay native.
- The landscape PNGs are 2172 × 724 with transparent sky; the sky gradient behind them is drawn per time of day.
- The desktop and web layouts keep their shape, but the shared pieces are now one set: the progress ring (the Library's word-stage ring: dashed when not started, green with a check when done) is used by the Library, the plan rows, time with the language and the desktop Today pill; the face proportions; the Log time form; Settings; the round header button; the mode colours (`theme/modes.ts`).
