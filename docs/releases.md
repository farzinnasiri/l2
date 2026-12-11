# Releases: two apps

L2 ships as two iOS apps that install side by side. Each has its own app ID,
so each keeps its own sign-in and local data.

| App | App ID | `APP_VARIANT` | Build profile | What it's for | How it gets to the phone |
|---|---|---|---|---|---|
| **L2 Dev** | `com.oooflabs.l2.dev` | `development` | `development-device` (`development` for the Simulator) | active work: hot reload from Metro | ad-hoc install from the build page |
| **L2** | `com.oooflabs.l2` | `production` | `production` | daily use, away from the computer | TestFlight, internal group **Me**; JavaScript changes over the air |

`expo/app.config.ts` maps each variant to its name, app ID, link scheme
(`l2-dev`, `l2`) and update channel (`development`, `production`). With
`APP_VARIANT` unset the config is production, so the web export gets the real
app.

L2's services are Convex, Clerk (sign-in, including Google) and PostHog
(analytics and client errors, `expo/src/platform/observability`). Both apps
talk to the Convex development deployment and the Clerk test instance, the
only backend L2 has today (see `AGENTS.md`). The public values are in
`expo/eas.json`, per profile. Before L2 goes to the App Store, point the
`production` profile at a production backend and live Clerk keys.

## Commands

From the repository root:

```bash
make build-ios-dev                  # L2 Dev for your iPhone
make build-ios-sim                  # L2 Dev for the iOS Simulator
make testflight                     # build L2 and upload it to TestFlight
make update MESSAGE="..."           # send JavaScript to the TestFlight app over the air
make submit-build BUILD=<id>        # upload an already finished L2 build
make builds                         # recent builds and their ids
```

A build runs the **pushed** commit of the current branch on a GitHub macOS
runner (`.github/workflows/eas-build.yml`). The repository is public, so those
minutes are free. Commit and push first; local changes aren't in the build.

An ad-hoc build ends with an install page and QR code on
`https://oooflabs-rn-deploy.pages.dev`, the Cloudflare Pages project shared
with the other OOOF Labs apps. The build log's summary links to it.

## Build or update?

Both apps run JavaScript on top of a native binary. A change to JavaScript,
styles or images needs no new binary:

- **L2 Dev** picks it up from Metro (`make expo-dev`) with a reload.
- **L2** picks it up with `make update`. The app downloads an update when it
  starts and runs it from the next start: open it, then close and reopen it.

`make update` bundles the working tree, not the pushed commit, so commit first
to keep the two the same.

A new binary is needed only when native code changes:

- a new native module (anything with iOS code, including `expo-*` packages);
- a change to `plugins`, permissions, entitlements or `infoPlist` in
  `app.config.ts`;
- an Expo SDK upgrade.

Updates are matched to binaries by a fingerprint of the native code
(`runtimeVersion: { policy: 'fingerprint' }`). After a native change,
`make update` publishes for the new fingerprint, which no installed binary has,
so nothing breaks; the change arrives with the next `make testflight`.

Icons, `package.json` scripts and `.gitignore` don't count as native code
(`expo/fingerprint.config.cjs`): a new icon waits for the next build, but it
doesn't cut installed apps off from updates.

To keep native changes rare, the binary already includes the native modules L2
is likely to need:

- **Sound and speech:** audio playback and recording, WebRTC, streamed audio
  (`react-native-audio-api`), the phone's own voices (`expo-speech`) and
  speech recognition (`expo-speech-recognition`).
- **Pictures and video:** the camera, the image picker, saving to Photos,
  video, and turning a view into a picture to share.
- **Graphics and motion:** Reanimated, gestures, Skia, Lottie, gradients, blur,
  Liquid Glass, SVG and SF Symbols.
- **System:** local and push notifications, background refresh, calendar,
  network state, screen orientation and keep-awake, haptics, sharing, store
  review, the document picker, localization and Sign in with Apple.
- **Content and storage:** web views, SQLite, async and secure storage, the file
  system and updates.

Home screen widgets, Live Activities and a share extension aren't there: each is
a second app target, and the build signs only one.

## TestFlight

The App Store Connect app is **L2: Personal Language Coach** (id `6844937766`).
Its internal TestFlight group **Me** sees every build as soon as Apple has
processed it (about ten minutes after upload), with no Beta App Review.

`make testflight` builds the pushed commit on GitHub, then downloads the
result and uploads it from this computer. If the upload fails (Apple's upload
host sometimes drops a connection), upload the finished build again with
`make submit-build BUILD=<id>`.

Build numbers come from the commit count (`git rev-list --count HEAD`), so
every pushed commit on `main` builds with a number App Store Connect hasn't
seen. Raise `version` in `app.config.ts` only for an App Store release.

## Over-the-air updates

Updates go through EAS Update on the Expo project
`c885d831-f18b-4fcf-9fd0-956f3ede76be` (account `farzin.nasiri`). Builds still
run on GitHub, so the channel each binary listens to is set in
`app.config.ts` (`updates.requestHeaders`), not by EAS Build. `make update`
reads the `production` profile's public values from `eas.json`, so the update
talks to the same backend as the binary.

To undo an update, publish the previous commit again, or roll back on
expo.dev (Updates → the `production` branch).

## Signing

Cloud builds sign with the OOOF Labs distribution certificate in the
`EAS_IOS_DIST_P12` secret. Provisioning profiles are made per app ID at build
time with the App Store Connect API key secrets, so adding a device or an app
ID needs no new secrets. `make credentials` lists what the repository holds.

Each app ID is registered on the team with Push Notifications, Sign in with
Apple, Associated Domains and In-App Purchase. Push messages go through Expo's
push service, which needs the team's APNs key on the Expo project for both
app IDs (`eas credentials`, iOS, Push Notifications). A new capability has to be
enabled on both app IDs before a build that uses it.

New iPhones are added through the install service's device registry (open
an install page on the phone) and get registered with Apple on the next
ad-hoc build. TestFlight needs no device registration.
