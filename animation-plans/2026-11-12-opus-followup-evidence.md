# Complementary evidence for Opus — 2026-11-12

Test account `audit20261112b+clerk_test@example.com`, local `https://l2.localhost`; desktop 1280×800 and emulated mobile 390×844, not real devices. Product code unchanged. Onboarding was entered via German “Set up” on existing Italian profile; setup was cancelled without creating the German profile. Schedule review advanced with reminders off; source `src/domains/learning-profile/ui/onboarding-page.tsx:441-446` stores this as a draft and advances for non-editing onboarding. I did not establish that it changed the existing Italian schedule; the German setup was cancelled. The shared Next dev server stalled repeatedly and was restarted with `make dev`; no app defect is inferred from that development environment failure.

## Onboarding consistency and motion

Mobile screenshots are in `opus-evidence/onboarding-mobile/01-level.png` through `13-summary.png`, ordered: level; interest areas; reading interests; coach style; life contexts; qualities; expression; rhythm; schedule days; schedule grid; schedule review; audio; summary. This is the second-language setup, so initial name, birth year, language selection, appearance and initial promise are absent. Video `opus-evidence/onboarding-mobile-walkthrough.mp4` records the sequence; some pauses and tool interactions are long, so assess only the transitions themselves. Desktop first two pages and a backward/forward transition are `opus-evidence/onboarding-desktop/` and `opus-evidence/onboarding-desktop-back-forward.mp4`; remaining desktop pages not captured in this pass.

Observed at 390px: title/outer shell remains similar for initial stages, but controls change from full-width emoji/radio cards to topic tiles/search, a single huge horizontal carousel with no visible next-page cue in the first frame, icon cards, illustrated examples, and compact radio forms. Not all variation is bad: each question has distinct content. The schedule flow is a notably different full-screen composition with Exit, face and 1-of-3 progress replacing the prior cancel/progress bar. The floating Continue overlays lower rows at several scroll positions. At schedule review, the Save button overlaps browser-notification explanation at the bottom. Screenshot 13 confirms “1 topics” and daily interests represented only by an icon. Details visible in screenshots are stronger evidence than assumptions about every viewport.

## Chat transition

`opus-evidence/chat-desktop-two-turns.mp4` records 1280×800: sent “Ciao! Descrivi una passeggiata al mercato in tre brevi frasi.” and “Quali parole utili hai usato?” Two responses returned. During the first in-flight state, the accessibility snapshot showed `Message L2` disabled as well as help controls. Evaluate the actual bubble appearance from video; no claim of stretching has yet been made. Mobile recording attempt hung and was terminated; no real keyboard behavior or screen-reader announcement tested. The existing earlier 390px active-chat screenshot remains `audit-evidence/06-mobile-chat.png`.

## Keyboard — Opus L2

At `/feed` desktop, focused “Bookmark Una passeggiata verso San Luca” via DOM focus and sent actual preview keyboard Enter. Reader intro opened and the bookmark label remained “Bookmark …”. Returned to feed and repeated with Space: same result. This confirms parent card key activation interferes with the nested Bookmark; focus setup was programmatic, the key events were browser automation, not a physical keyboard. Delete was not exercised due to destructive implications. In `/library`, focused first `Add label` textbox, typed `a`, then pressed Space. Shortly afterward path became `/term/js78t2fnw7ccf1c7rpd2x2ty3x8j20j3`; the input lost focus, confirming Space triggered navigation. No label was submitted. The initial DOM read immediately after key showed the old URL; a subsequent read confirmed navigation, so account for asynchronous routing.

## Limits and outstanding checks

L1 rename has not been retested. L3 swipe delete has not been exercised; use a disposable newly created Term only. L4–L6 and L18 require real phone / screen reader. L7 OS reduced motion was not yet run. L8 video captured one back/forward pair but direction and timing have not been measured; assess video. L9–L17 remain untested in this pass unless evidence is added below. The server preview snapshot/recording host intermittently timed out; text/DOM evaluation and actual key input continued on a fresh tab. Avoid treating this as app performance evidence.

## Rename — Opus L1 resolved

At `/feed`, programmatically focused “Rename Una passeggiata verso San Luca” and pressed Enter with preview keyboard: reader opened, no rename input appeared. After closing the reader, clicked Rename with the pointer, changed the input to append ` audit`, and pressed Enter while the input had focus: title saved, input closed, reader did not open. Repeated the click/edit/Enter path to restore the original title and confirmed reader remained closed. This supports Opus's correction: the parent handler intercepts keyboard activation of Rename; Enter inside the active input was not reproduced as causing reader open. No event-target instrumentation used.

## Swipe delete — Opus L3

Created disposable ordinary Term `auditparola`, searched in Library, dragged its foreground left until `translateX(-80px)` exposed `Delete auditparola`, and clicked trash. No confirmation dialog appeared; a “Term deleted” toast appeared without an Undo button. Reloaded `/library`, searched `auditparola`, and got “No terms found”. This tests one non-Journey test Term in the development account, not a real touch swipe. The disposable Term has been removed. The add dialog showed `word audit` as its resulting meaning despite the intended manual meaning; the creation path is not a test of translation correctness.

## Companion and modal — Opus L9

At desktop `/library`, opened Add term with companion at x≈1182–1264,y≈190–272. DOM hit-testing at the face center found a face descendant above the dialog backdrop, even though its ancestor was `aria-hidden=true`. Clicking at that point opened the companion's Library panel (“What should I review?”, “Connect these terms”) while the Add New Term dialog remained present. This confirms the companion is visually/hit-test above the modal and remains interactive; it did not dismiss the dialog in this run.

## Mobile emulation chat — partial L4/L16

At 390×844, a third chat turn was recorded in `opus-evidence/chat-mobile-one-turn.mp4`; screenshot `opus-evidence/chat-mobile-composer.png` captures the very narrow placeholder after the earlier two responses. Immediately after Enter, DOM reported `textarea.disabled=true` and `document.activeElement` BODY. After reply, textarea became enabled but focus remained BODY. This is browser emulation with an automated keyboard, not a real iOS/Android keyboard; it establishes focus loss in this environment, not that a software keyboard closes. Video is available for frame-by-frame inspection; no automatic judgment about bubble stretching is asserted.

## Mobile sheet — partial L11

`opus-evidence/mobile-capture-sheet.mp4` records Home → Capture → Escape at 390×844 emulated. The recording is supplied for visual transition analysis; no frame-by-frame timing has been measured. Add reading and Settings sheet motion were not recorded in this pass.
