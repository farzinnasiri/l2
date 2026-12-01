# L2 Expo migration

Use the [Expo UI contract](expo-ui-contract.md) for the visual and interaction migration.

The Expo client lives in `expo/` on the local `expo-native-migration` branch.
The shipping Next.js app on `main` is the comparison for the browser and
learner journeys. The parity pass also includes `/life`. Live endpoint
migration is deferred to its separate branch.

Al Dente informed the Expo Router shell, appearance tokens and Clerk token
storage. Reed informed responsive web layout, keyboard handling and
platform media adapters. The authenticated screens are React Native across
iOS, Android and web. The public web landing reuses its existing markup and
animations and renders on the server. Native uses a compact welcome with a language picker and a teaching sample.

## Boundaries

- Expo Router composes the screens from the paired domains under `expo/src`.
- The existing Clerk instance and generated Convex API still own identity,
  authorization, profile data, Coach Access, AI and learning outcomes.
- Expo shares platform-independent policy from `src`. Native media and
  storage have platform implementations. The public landing shares DOM
  components on web through a navigation adapter.
- Deploying Expo web requires a server for the Expo Router render bundle.
  Direct links use the same origin and resolve dynamic signed-in routes
  without pre-generating private Reading or Term identifiers.
- Device builds use the `l2` URL scheme. Live speaking needs a development
  or distribution build with the native WebRTC module.

## Learner journeys

| Surface | Expo implementation | Release evidence to collect |
| --- | --- | --- |
| Entry and account | Server-rendered landing, install manifest, offline page, browser appointment notifications, signed-in deep links, email authentication, Google OAuth | Verify Google callback on web and both devices against the configured Clerk application. Exercise install, offline navigation and browser notification enrollment on the replacement origin. |
| Onboarding and settings | First and additional Learning Profiles, review and narrated signature, setup and welcome, profile fields, theme and sound, speech, Coach Schedule, one-off appointment changes and schedule recommendations | Check a fresh account in the replacement browser environment. Check small screens, large type, settings changes and mobile keyboard behavior. |
| Home and Coach | General Conversation, history, shared composer with dictation and images, contextual Coach, Conversation Focus, reply help, Roleplay, Learn with L2, Describe a Scene, Reading Lab and the Italian Speak with L2 pilot | Check attachment retry, interruption recovery, and native navigation gestures. |
| Progress | Planning conversation and drafts, goal commitments and saved plans, progress and exposure log, Journey and Catch-up | Check offline and background timing on devices. |
| Library and Practice | Term search, labels, Favorites, editing, Everyday 1000, contextual help and Convex-backed practice modes and reviews | Check native drag, direct practice links and resume or retry through an interrupted outcome save. |
| Readings | Feed, bookmarked and imported material, exact sentence resume, glosses, term saves, audio and listen-first, contextual discussion, text/PDF/photo import | Check live PDF and image extraction plus camera and photo permissions. |
| Life | Italian walking, encounters, phone, help and the postcard share the original episode state. Web shares the original game view. | Check device movement, dictation and phone audio. |
| Examination | Start, resume, save and submit, limited listening plays and recording, result analysis and saved audio replay | Check recording through a background or audio interruption and run the native accessibility pass. |

## Verification

During the visual parity work, run the Expo web export in T3 Code and reuse
one mobile-width preview tab. Compare the same signed-in state on Next and Expo.
Use the same client feature flags on both builds. When the local Next comparison has its Speaking pilot enabled, set `EXPO_PUBLIC_SPEAKING_ENABLED=true` for the Expo web export. Compare hierarchy and geometry before exercising equivalent actions. Check
transitions with reduced motion on and off, then check interface cues with the
sound preference on and off. Defer native tooling and device runs.

1. Run root lint, build and domain tests. In Expo, run TypeScript, the
   dependency check, server web export and native bundle exports.
2. Serve the exported web build behind Portless. Check its initial HTML,
   direct URLs, identity continuation, signed-in journeys and phone widths.
3. Check prebuild output and install on physical iOS and Android. Test secure
   storage, large type, safe areas, keyboard, back gestures, voice and media
   permissions, interruptions, VoiceOver and TalkBack.
4. Review the integrated branch independently with Astra and Opus. Resolve
   confirmed code blockers and repeat affected checks before switching clients.

## Local verification and cutover

Functional checks and bundle exports do not establish visual parity. The
mobile Home comparison exposed a generic header, text-labelled dock and
schedule review above the composer. The Expo port now has the original Home
controls, icon-only dock with a sliding selection, and a composer above the
dock. Practice and progress open sheets with a drag handle. Library and
Readings use the original header, filter and add-action layout as their
reference. Library rows reveal actions on horizontal swipes and Reading
cards expose rename and bookmark actions. The Reader restores the fixed
header, mode selector and start card. Examination entry restores the
centered setup panel. Expo uses the original SND01 audio files for Home
overlays and Practice outcomes. Detailed parity work still includes sheet
gestures from the scroll surface, conversation transitions, the active Reader
and Term detail, and the Practice, Examination, Planning, Settings
and onboarding experiences.

Keep Next on `main` while release verification continues on the Expo branch.
The latest local run passed root lint, the Next build, all 498 tests, Expo
type checking, the Expo dependency check, native prebuild, and exports for the
web server and both native bundles. The regenerated Android manifest declares
the microphone permission. Installing the native apps was blocked by missing
Xcode and Android SDK tooling on the test machine.

The local web export passed signed-in checks for the root redirect, a
Practice link through email sign-in, Coach and Reading Lab entry, and saved
work across Library, Readings, Examination, Plan and Catch-up.
A live Planning send passed. A separate read-only check opened three saved
learner and L2 message pairs in a fresh browser and verified the same
content after reload. A dedicated test account generated a separate proposal,
changed the goal date, agreed the plan, submitted a commitment report, and
restarted the conversation with the saved plan intact. A fresh Examination
recording using Chromium's test microphone was uploaded and playable after
reload. Live Roleplay, Learn with L2 and Describe a Scene sessions opened
and resumed after reload during a Coach Appointment. Reading Lab generated
a Reading, marked it read, and opened the discussion composer.
Anonymous landing HTML, light and dark appearance, and the offline page
were checked at phone width. A new account created with Clerk's development
test flow completed onboarding and Welcome, then returned to the original
Practice link. The parity pass also verified fresh email sign-up, Commitment,
and Getting Ready to Home at phone width. The automated browser stalled at the ordinary sign-up
verification widget in both Expo and Next. On an isolated HTTPS origin,
Chromium installed the Next PWA, activated the Expo worker at the same
scope, reopened the installed app, displayed a synthetic push notification
with the expected Home destination, and served the offline page. Verify
interactive sign-up, delivery and notification taps on the replacement origin.

Before replacing Next, check Google sign-in,
keyboard, microphone and speaker routing, interruptions, VoiceOver and
TalkBack on devices. Native HTTPS links also
require the website association files for the real release signing identities.
Browser appointment push still uses the existing backend. Native delivery
needs a native notification channel and server registration and scheduling
support.
