# Releases: three apps

L2 ships as three iOS apps that install side by side. Each has its own app ID,
so each keeps its own sign-in and local data.

| App | App ID | `APP_VARIANT` | Build profile | Who gets it | How |
|---|---|---|---|---|---|
| **L2 Dev** | `com.oooflabs.l2.dev` | `development` | `development-device` (`development` for the Simulator) | you | ad-hoc install from the build page; loads live code from Metro |
| **L2 Beta** | `com.oooflabs.l2.beta` | `beta` | `beta` (`preview` for an ad-hoc copy) | internal, then external testers | TestFlight |
| **L2** | `com.oooflabs.l2` | `production` | `production` | everyone | App Review, then the App Store |

`expo/app.config.ts` maps each variant to its name, app ID and link scheme
(`l2-dev`, `l2-beta`, `l2`). With `APP_VARIANT` unset the config is
production, so the web export gets the real app.

L2's services are Convex, Clerk (sign-in, including Google) and PostHog
(analytics and client errors, `expo/src/platform/observability`). All three apps
talk to the Convex development deployment and the Clerk test instance, the
only backend L2 has today (see `AGENTS.md`). The public values are in
`expo/eas.json`, per profile. Before L2 goes to the App Store, point the
`beta` and `production` profiles at a production backend and live Clerk keys.

## Commands

From the repository root:

```bash
make build-ios-dev               # L2 Dev for your iPhone
make build-ios-sim               # L2 Dev for the iOS Simulator
make build-ios-preview           # L2 Beta, ad hoc, no TestFlight
make build-ios-beta              # L2 Beta store build
make submit-beta BUILD=<id>      # upload that L2 Beta build to TestFlight
make build-ios-release           # L2 for the App Store
make submit-release BUILD=<id>   # upload that L2 build to App Store Connect
make builds                      # recent builds and their ids
```

A build runs the **pushed** commit of the current branch on a GitHub macOS
runner (`.github/workflows/eas-build.yml`). The repository is public, so those
minutes are free. Commit and push first; local changes aren't in the build.

An ad-hoc build ends with an install page and QR code on
`https://oooflabs-rn-deploy.pages.dev`, the Cloudflare Pages project shared
with the other OOOF Labs apps. The build log's summary links to it.

## When L2 Dev needs a new build

L2 Dev runs the JavaScript Metro serves (`make dev-client`), so screens,
styles, animations and backend calls change with a reload. It needs a new
build only when native code changes:

- a new native module (anything with iOS code, including `expo-*` packages);
- a change to `plugins`, permissions, entitlements or `infoPlist` in
  `app.config.ts`;
- an Expo SDK upgrade.

To keep that rare, the binary already includes the native modules L2 is likely
to need: audio and recording, haptics, Reanimated, gestures, notifications
(local and push), Sign in with Apple, localization, sharing, store review,
blur, Liquid Glass, SF Symbols, WebRTC, SQLite, secure storage, the image and
document pickers, and the file system.

## Signing

Cloud builds sign with the OOOF Labs distribution certificate in the
`EAS_IOS_DIST_P12` secret. Provisioning profiles are made per app ID at build
time with the App Store Connect API key secrets, so adding a device or an app
ID needs no new secrets. `make credentials` lists what the repository holds.

Each app ID is registered on the team with Push Notifications, Sign in with
Apple, Associated Domains and In-App Purchase. A new capability has to be
enabled on all three app IDs before a build that uses it.

New iPhones are added through the install service's device registry (open
an install page on the phone) and get registered with Apple on the next
ad-hoc build.

## TestFlight and the App Store

L2 Beta and L2 each need their own app record in App Store Connect (Apps →
New App, with the bundle IDs above). Apple's API can't create app records.
Once they exist, add each app's `ascAppId` to its `submit` profile in
`expo/eas.json`.

Build numbers live in `VARIANTS` in `expo/app.config.ts`. Each App Store
Connect app counts its own builds, so raise the variant's `buildNumber` before
every upload of L2 Beta or L2. A repeated number is rejected on upload.

1. L2 Dev: day-to-day work against Metro.
2. L2 Beta: `make build-ios-beta`, then `make submit-beta BUILD=<id>`. Internal
   testers get it as soon as it's processed.
3. L2: build the same commit with `make build-ios-release`, then
   `make submit-release BUILD=<id>`, and send it to App Review from App Store
   Connect.
