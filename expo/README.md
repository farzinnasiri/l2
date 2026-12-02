# L2 on Expo

This app targets iOS, Android and the browser using the existing L2 Clerk
instance and Convex functions. The Next.js app at the repository root is the
reference for the migration.

## Run locally

Use the repository's pinned pnpm. From the repository root:

```sh
make install               # Locked dependencies for the root and expo/
make dev                   # https://l2.localhost, plus Metro on the LAN for Expo Go
make dev-client            # The same, for L2 Dev on your iPhone
make check                 # Type check and tests, as CI does
make build                 # Web client assets and server renderer
```

Copy `.env.example` to `.env.local` in `expo/` and set the public Clerk key and
Convex URL to the development values. Server-side keys stay in the backend.

L2 Dev is a development build: it loads the JavaScript from Metro, so most
changes need only a reload. A new build is needed only when native code
changes: a new native module, a config plugin, a permission or an entitlement
in `app.config.ts`. [Releases](../docs/releases.md) covers the three apps
(L2 Dev, L2 Beta and L2) and the cloud builds.

Away from the computer's network (cell data, another Wi-Fi), `pnpm
start:tunnel` in `expo/` serves Metro at a public `https://….on.expo.app`
address through Expo's own tunnel (no ngrok), printed as "Waiting on exp+…://…".
In L2 Dev choose **Enter URL manually** and paste the `https://` part.
It's slower than the local network, and bundled images load from the computer
over it, so one may fail to appear the first time (reload). Keep the computer
awake while testing (`caffeinate -is pnpm start:tunnel`).

Live speaking uses a native WebRTC module and requires an installed development
or release build. Native Google sign-in also requires the Clerk redirects for
the selected bundle identity and URL scheme.

Host the server and client export on the same HTTPS origin. The manifest and
service worker use root URLs. The worker caches public build assets and an
offline page. Protected documents remain network responses. Configure the
public VAPID key to enroll in browser appointment notifications.

[Migration and release checks](../docs/architecture/expo-migration.md)
