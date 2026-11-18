# Follow-up review: onboarding consistency and chat bubbles

The recordings settle most of my earlier hypotheses. The two biggest findings are new, and both are about structure rather than timing:

- **Chat replies don't grow out of the typing bubble.** When a reply arrives, the whole turn is thrown away and rebuilt.
- **Onboarding isn't one flow visually.** It's at least four page shells with different navigation and different transitions.

**What I reviewed:** all 16 screenshots and all 5 videos, frame by frame. For onboarding direction I measured horizontal offset frame by frame. I also re-read the source for every claim below. I edited no files; the extracted frames are in `/private/tmp/claude-501/-Users-farzin-MyProjects-L2/3cdb8241-aecb-436a-ab96-283e1f6ab6fa/scratchpad/`.

**Limits of the recordings:**
- They only capture a frame when the screen repaints, at roughly 20–30 per second with gaps (one is 225ms). Timings below are approximate.
- The Next.js dev "N" badge covers the onboarding Back button in every capture, so the Back button's appearance can't be judged.
- `chat-desktop-two-turns.mp4` ends at 21.9s with the second reply still loading. It captures one desktop reply arriving, not two. The mobile video adds a third turn.

---

## 1. Confirmed observations (seen in screenshots or video)

### Chat bubbles

- **C1 – Desktop, first reply (8.285–8.344s).** In one captured frame, both the user's bubble and the typing dots disappear and the transcript is empty. In the next frame, the user bubble and the reply fade in together, with the user bubble about 100 CSS px higher than before. The reply does not come out of the dots bubble.
- **C2 – Mobile, third reply (32.18s).** The same thing happens, plus a double-exposure frame: the previous reply's last line and the user's new message are drawn on top of each other while the new reply fades in. One frame later the transcript has jumped to a new scroll position.
- **C3 – Mobile, typing (about 23.96s).** The text box is about one character wide. "Grazie! Raccontami…" is drawn one letter per line, and the placeholder wraps as "Say / anythin / g in / Italian".
  - The composer grows taller and covers the bottom of the reply above it.
  - After sending, it collapses and the transcript jumps by about 50px.
  - This is worse than the main audit's P1, which only covered the placeholder.
- **C4 – Send button colour.** Italian Send is red in both videos. That visually confirms B3 for Italian.
- **C5 – No stretching.** I found no stretched text in any frame, so my B16 stretch hypothesis isn't supported (see the corrections in section 4).
- **C6 – User's own message.** On send, the user bubble and the dots appear together while the list scrolls up over about 100ms. That's acceptable.
- **C7 – First send from Home.** At 0.52s the user's text shows at half opacity with no bubble around it, over a ghosted composer in mid-screen. There's then a 225ms gap with no frames, so I can't judge that handoff.
- **C8 – Help panel wording.** The help panel's prompt reads "Not sure how to start?" before the first send, "Keep me going" while typing, and "Need a little help?" after a reply. Minor.

### Onboarding

- **O1 – Page shells.** The flow uses four shells, plus the commitment step, which wasn't recorded.
  1. **Standard steps:** a top progress bar with "× Cancel setup" at the top right, a centred heading, a floating round Back at the bottom left, and a pill Continue at the bottom right.
  2. **"Who do you want to be" (life contexts and qualities):** this step draws its own navigation.
     - The progress bar is the same on both sub-steps (screenshots 05 and 06).
     - The Continue button disappears for about 150ms on entering the step (52.93–53.23s).
     - On leaving it (112.42–112.62s), the shared "Skip for now" button pops back in.
  3. **Schedule:** "← Exit" at the top left, left-aligned headings, a large face and speech bubble, its own "1 of 3" progress, and different button labels. The global progress bar disappears.
     - Entering and leaving schedule are **hard cuts** (126.58→126.78s and 152.83→153.03s). Every other step fades.
  4. **Summary:** no Back button, and a full-width centred Continue instead of the right-hand pill.
- **O2 – Step timing.** Every standard step change goes: old page fades out, one or more blank frames (about 65–200ms), new page fades in. The total is about 0.3–0.45s, on desktop and mobile, forward and back.
- **O3 – Direction on Back is wrong (measured, consistent over 2–3 frames each).**
  - **Back:** the outgoing page moves left, the same way as a forward step, and the incoming page enters from the left.
  - **Next forward step:** the outgoing page moves right.
  - So my earlier hypothesis A4 is now observed, not just inferred from source.
- **O4 – Selection markers differ from step to step:**
  - an empty radio circle on the right (interest areas, life contexts, expression)
  - a radio dot on the left (voice)
  - a check in a filled circle (exposure)
  - the whole card tinted plus a filled icon tile (rhythm)
  - a tiny dot on the right (level)
  - a filled pill (speed)
  - a check badge on a tile (reading interests)
- **O5 – Selection counters differ too:**
  - "Pick up to 5 • 0 selected" with a compass icon
  - "0/15" in a small right-aligned pill next to a sentence
  - "Pick up to 4 · 0 selected" with a different dot character and no icon
  - "Select exactly one coach style" as a plain subtitle
  - "3/3 days" as plain text
- **O6 – Defaults are uneven.** Rhythm, exposure, voice, speed and schedule arrive pre-filled. Level, interests and coach style start empty. On coach style, Continue stays disabled while only one card is visible.
- **O7 – The floating Continue covers content** in screenshots 01, 02, 05, 07, 08, 10 and 11.
  - In 10, the selected Friday-evening cell is under the Review button.
  - In 11, the notification-permission text is under the Save button.
  - Text also shows *through* enabled buttons. That is probably the hover style (`hover:bg-primary/90`) with the pointer left on the button after a click, so it's unresolved. The disabled button is deliberately 50% transparent.
- **O8 – Summary screen.**
  - It says "1 topics".
  - Daily interests are shown as a single emoji with no topic name.
  - The coach schedule wraps awkwardly ("3 days · 3 / weekly times").
  - Level, rhythm, desired self and voice are not shown at all.
- **O9 – Capture sheet (mobile).** It fades in at its final position in about 100–150ms and does not rise from the bottom. It closes with a fade of about 70ms. That confirms B10 for Capture.

## 2. Source-based findings

- **S1 – Why the reply rebuilds the turn (C1, C2).**
  - When you send, the optimistic messages get temporary keys `temp-user-*` and `temp-ai-*` (`coach-workspace.tsx:1302-1323`).
  - On success, the AI message is replaced with a new object that has no `renderKey` (`:1365-1379`), so its key changes.
  - The subscription sync then rebuilds the whole list with `renderKey: m.id` (`:957-985`). That swaps the user message's key as soon as `shouldKeepLocalCoachMessages` sees a matching `clientTurnId` (`projections.ts:49-66`).
  - React therefore unmounts both bubbles and mounts new ones. Each new one replays the wrapper's CSS entrance `fade-in-0 slide-in-from-bottom-2 zoom-in-95` (`:2929`), including the user's own message.
  - `MessageScrollerItem` is a plain primitive element, not a motion component (`message-scroller.tsx:66`). The surrounding `AnimatePresence` (`:2793`) can't run exit animations, so the old items vanish instantly. That is the blank frame.
  - As a result, the bubble's built-in typing→message animation (`coach-message.tsx:254-292`) never runs on the main path.
- **S2 – Possible double announcement.** The transcript does have `role="log"` with `aria-relevant="additions"`; I checked `@shadcn/react` `dist/message-scroller/index.js`. Because the turn is remounted, the user's own message is "added" a second time, so screen readers may read it again. **Hypothesis.**
- **S3 – Why the composer squeezes (C3).**
  - Outside the welcome state the composer is a single row, and the action group is `shrink-0`.
  - The labelled "Speak with L2" button exists only for Italian (`language === "it"`, `:3520`), so Italian has the least room.
  - The Send button appears as soon as there's text, taking more width.
  - The welcome state already has a mobile layout (`welcomeStyles.mobileComposer`).
  - The text box is disabled while sending (`:3507`). The evidence confirms focus fell to BODY and stayed there after the reply (emulation only).
- **S4 – Why there are several onboarding shells.**
  - Schedule is returned as a completely separate tree, outside the animated container (`onboarding-page.tsx:418-456`). That causes the hard cuts.
  - The desired-self step hides the shared navigation (`:532`).
  - Summary hides Back (`:536`).
- **S5 – Why the direction is wrong (O3).**
  - The exit animation reads `direction` from an inline closure (`onboarding-page.tsx:494-500`), and `custom` is not passed to `AnimatePresence`.
  - The step animation uses a raw `transform` string, which a global `MotionConfig` reduced-motion setting won't catch.
  - The schedule shell has the same `custom` gap (`coach-schedule-shell.tsx`), but it does use `x` and does respect reduced motion.
- **S6 – The standard Back button has no accessible name** (`onboarding-page.tsx:537-544`, icon only). The desired-self Back (`desired-language-self-step.tsx:256`) and the schedule Back (`aria-label="Back"`) are both named.
- **S7 – Summary wording comes straight from source.** "topics" is never pluralised (`summary-step.tsx:36`), interests are shown as emoji only (`:28-29`), and the row list has no level, rhythm, desired self or voice (`:35-40`).
- **S8 – "Save these times" doesn't save during onboarding.** In onboarding it only advances to the next step (`onboarding-page.tsx:441-445`). The evidence notes say a schedule was saved, so this needs reconciling.
- **S9 – Deletion.** Ordinary Terms are hard-deleted with `ctx.db.delete`. Everyday 1000 Terms are archived (`isArchived: true`) and come back if the Term is added again (`convex/domains/vocabulary/interface.ts`, around lines 236-240 and 365-369).

## 3. Design judgements (opinion)

- Each question deserving its own control is fine. Having **four ways to show "selected" and five counter styles** is not; that variety reads as unfinished, not deliberate.
- The schedule's companion header is a good moment. Breaking the progress bar and the Exit/Cancel convention around it is not.
- The fade → blank → fade pattern makes every step feel slower than it is. It also leaves Back with no sense of direction.
- On desktop, Back and Continue sit in the far screen corners, about 600px from a 750px content column.
- The step copy isn't consistent:
  - Some headings use the learner's name and some don't.
  - "AI content sound" is used for what elsewhere is called "coach style".
  - "Let's tailor this to you, Alex" has no closing punctuation.

## 4. Corrections to my previous review

1. **B5 was wrong.** The main chat does have a log region: `MessageScrollerContent` supplies `role="log"` and `aria-relevant="additions"`. Drop the fix "add role=log". What remains:
   - the possible re-announcement caused by remounting (S2)
   - the typing indicator's `aria-label` sitting on a `div` with no role (`coach-message.tsx:268`)
2. **B2 was too broad.** Only ordinary Terms are hard-deleted; Everyday 1000 Terms are archived and can be restored.
   - Check L3 confirmed it for an ordinary Term: no confirmation, no Undo, and gone after reload.
   - Either way, the learner sees "Term deleted" with no Undo, so it looks the same to them even when the data survives.
3. **B16, the bubble stretch, isn't supported.** No stretching shows up in the recordings, and the bubble that would stretch is never reused. The real defect is the remount (S1). Once keys are stable, that animation path will run for the first time, so stretching needs testing then.
4. **A4/L8 is upgraded from hypothesis to observed** (O3).
5. **Other checks the evidence settled:**
   - **B1 (L2):** Enter and Space on Bookmark open the reader, and Space in "Add label" navigates away.
   - **L1:** this explains the original rename observation: the card handler catches the Rename button's key press, and Enter inside the input does not open the reader.
   - **B9:** the companion sits above the modal and stays clickable. My guess that clicking it dismisses the dialog was not reproduced.
   - **B6:** focus loss is confirmed in emulation; whether a real phone keyboard closes is still untested.
   - **B3:** the red Send is visible for Italian; German and Spanish contrast is still unmeasured.
   - **B10:** confirmed for the Capture sheet.

## 5. Recommended fixes, in priority order

**P1 – Chat (all small and local to `coach-workspace.tsx`)**

1. **Give each turn stable keys.** Key the user and AI messages on `clientTurnId`, for example `${clientTurnId}:user` and `${clientTurnId}:ai`.
   - Keep `renderKey` when replacing the optimistic message on success (spread `...m`).
   - In the subscription sync, carry over the existing `renderKey` by matching `clientTurnId`.
   - Then the typing bubble turns into the reply in place, with no blank frame and no jump.
   - First check that assistant documents carry `clientTurnId`; if they don't, pair each reply with the user message before it.
2. **Trim the entrance animation.** Remove `zoom-in-95` from the message wrapper, keep only a short fade for new AI content, and remove the `AnimatePresence` that can't run exits. After fix 1, re-test the bubble's `layout` animation. If it stretches, use `layout="position"` and let the height change without animating.
3. **Fix the narrow composer.** Below `sm`, give the text box its own full-width row with the actions underneath; the welcome-state mobile layout already does this. Make "Speak with L2" icon-only on narrow screens. Keep the text box enabled while sending and disable only Send.
4. **Send colour (B3):** use `bg-primary text-primary-foreground`.

**P1 – Onboarding (in this order, so each step can ship alone)**

5. **Fix direction and timing.**
   - Pass `custom={direction}` to `AnimatePresence` and use variant functions for exit, in both `onboarding-page.tsx` and `coach-schedule-shell.tsx`.
   - Switch to `x` so reduced motion applies.
   - Cut the exit to about 120ms and the entrance to about 180ms, or crossfade, so there's no blank frame and the total stays under 300ms.
6. **Bring schedule into the same transition.** Render it inside the same animated container, keep the global progress bar running across it, and put Exit/Cancel in the same corner. This fixes the hard cuts without redesigning schedule.
7. **One shared frame for all steps.** Extract a single step frame (top bar plus bottom Back/primary bar) for standard, desired-self, schedule and summary. Steps pass in the button label and disabled state. This removes three separate navigations and the Continue flicker.
   - Make the bottom bar solid, or give it a fade behind it, so content never shows under or through it.
   - Replace the disabled `opacity-50` with a solid muted fill.
   - Set the scroll padding to the bar height plus the safe area.
8. **One selection vocabulary.** Single-choice: right-side radio plus card tint. Multi-choice: right-side checkbox plus tint. Small tiles: a check badge. Use one "N of max selected" counter in one place. Record this in DESIGN.md.
9. **Summary.**
   - Pluralise "topics".
   - Show interest names (three, then "+n").
   - Add level, rhythm, desired self and voice.
   - Allow Back or edit.
   - Use the same primary button placement as other steps.
10. **Name the standard Back button.** Also make the step headings consistent in name use and terminology (coach style vs "AI content").

**P2**

- Build one shared bottom-sheet component (B10; confirmed for Capture).
- Decide the delete policy: an Undo toast for ordinary Terms, and "Removed" plus Undo for Everyday 1000 Terms, which restore already supports. This is your call as product owner.
- Fix nested-control key handling (B1) and keep the companion below modals (B9). Both are now confirmed.

## 6. Unresolved items and evidence still needed

- **After the key fix:** record the reply arriving at 0.25× on desktop and mobile to check for stretching, and test VoiceOver to see whether the user's message is announced twice.
- **Blank frames:** confirm that the blank and double-exposure frames aren't recording artefacts. Use a 60fps device recording or a Performance trace.
- **Missing onboarding screens:**
  - desktop pages after interest areas (schedule, summary, commitment)
  - the first-run steps at 390px (name, birth year, language, appearance, promise)
- **Back button visibility:** retake the screenshots with the dev indicator off or on a production build.
- **Button translucency:** retake with the pointer moved away, or with touch emulation, to settle O7. Also scroll each long step to the bottom to check the last row clears the button, especially on schedule review.
- **"Save these times" (S8):** check whether the schedule is saved when you press it or only when setup completes. The evidence and the source disagree.
- **Still open from before:** real-device keyboard (L4), screen readers (L5, L6), OS reduced motion (L7), German/Spanish Send contrast (L14), and L10–L13, L15, L17 and L18.
- **Learner testing:** whether the mix of step layouts actually confuses people is a judgement only that testing can settle.
