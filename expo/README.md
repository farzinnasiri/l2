# L2 on Expo

This app targets iOS, Android and the browser using the existing L2 Clerk
instance and Convex functions. The Next.js app at the repository root is the
reference for the migration.

## Run locally

Use the repository's pinned pnpm. Install locked dependencies in the repository
root and again in `expo/` with `pnpm install --frozen-lockfile`.

Copy `.env.example` to `.env.local` in `expo/` and set the public Clerk key and
Convex URL to the corresponding development values used by Next.
Server-side keys stay in the backend.

```sh
cd expo
pnpm ios                   # Generate, build and run the iOS development app
pnpm android               # Generate, build and run the Android development app
pnpm start                 # Start Metro for the installed development app
pnpm start:tunnel          # The same, for a phone on another network
pnpm check                 # TypeScript and Convex function contracts
pnpm build:web             # Web client assets and server renderer
pnpm build:native          # Export iOS and Android JavaScript bundles
```

Away from the computer's network (cell data, another Wi-Fi), `pnpm
start:tunnel` serves Metro at a public `https://….on.expo.app` address through
Expo's own tunnel (no ngrok), printed as "Waiting on exp+…://…". In the
development app choose **Enter URL manually** and paste the `https://` part.
It's slower than the local network, and bundled images load from the computer
over it, so one may fail to appear the first time (reload). Keep the computer
awake while testing (`caffeinate -is pnpm start:tunnel`).

Live speaking uses a native WebRTC module and requires an installed development
or release build. Native Google sign-in also requires the Clerk redirects for
the selected bundle identity and URL scheme.

For browser comparison, start the original with `make dev`. Run Expo on a
separate Portless origin from `expo/`.

```sh
EXPO_NO_BROWSER=1 portless l2-expo sh -c 'pnpm exec expo start --web --port "$PORT"'
portless l2-expo-build sh -c 'pnpm exec expo serve dist/web --port "$PORT"'
```

Host the server and client export on the same HTTPS origin. The manifest and
service worker use root URLs. The worker caches public build assets and an
offline page. Protected documents remain network responses. Configure the
public VAPID key to enroll in browser appointment notifications.

[Migration and release checks](../docs/architecture/expo-migration.md)
