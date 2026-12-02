import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Three apps that install side by side, each with its own data:
 *
 * - development: L2 Dev. The dev client that loads live code from Metro.
 *   Installed straight from the build page (ad hoc), never on App Store Connect.
 * - beta: L2 Beta. TestFlight. Its own App Store Connect app.
 * - production: L2. App Review and the App Store.
 *
 * eas.json sets APP_VARIANT per build profile. Unset means production, so the
 * web export and anything unconfigured get the real app. See docs/releases.md.
 *
 * The native modules below are installed ahead of the features that use them,
 * so adding those features is a Metro reload, not a new build. Adding a native
 * module or changing a plugin here still needs a new build of every app.
 */
type Variant = 'development' | 'beta' | 'production';

const VARIANTS: Record<Variant, { name: string; id: string; scheme: string; icon: string; buildNumber: string }> = {
  development: { name: 'L2 Dev', id: 'com.oooflabs.l2.dev', scheme: 'l2-dev', icon: './assets/app-icon-dev.png', buildNumber: '1' },
  // Each App Store Connect app counts its own builds: raise before every upload.
  beta: { name: 'L2 Beta', id: 'com.oooflabs.l2.beta', scheme: 'l2-beta', icon: './assets/app-icon-beta.png', buildNumber: '1' },
  production: { name: 'L2', id: 'com.oooflabs.l2', scheme: 'l2', icon: './assets/app-icon.png', buildNumber: '1' },
};

const raw = process.env.APP_VARIANT ?? 'production';
if (!(raw in VARIANTS)) throw new Error(`APP_VARIANT must be development, beta or production, not "${raw}"`);
const variant = VARIANTS[raw as Variant];

/** Paths that open in the app from https://myl2.app links on Android. */
const APP_LINK_PATHS = ['/home', '/chat', '/life', '/plan', '/catch-up', '/feed', '/term/', '/practice', '/assessment'];

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: variant.name,
  slug: 'l2',
  version: '0.1.0',
  scheme: variant.scheme,
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  // Dev and Beta carry a band (scripts/variant-icons.py).
  icon: variant.icon,
  ios: {
    bundleIdentifier: variant.id,
    buildNumber: variant.buildNumber,
    appleTeamId: 'LFJY887CD3',
    // iPhone only for now; iPads run it in the iPhone window.
    supportsTablet: false,
    usesAppleSignIn: true,
    associatedDomains: ['applinks:myl2.app'],
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
      CADisableMinimumFrameDurationOnPhone: true,
    },
  },
  android: {
    package: variant.id,
    softwareKeyboardLayoutMode: 'resize',
    adaptiveIcon: { foregroundImage: './assets/l2-face.png', backgroundColor: '#f4f8fc' },
    intentFilters: [{
      action: 'VIEW',
      autoVerify: true,
      category: ['BROWSABLE', 'DEFAULT'],
      data: APP_LINK_PATHS.map((pathPrefix) => ({ scheme: 'https', host: 'myl2.app', pathPrefix })),
    }],
  },
  web: {
    bundler: 'metro',
    output: 'server',
    favicon: './assets/l2-face.png',
  },
  extra: {
    // Read at runtime with expo-constants.
    variant: raw,
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    ['expo-audio', {
      microphonePermission: 'Allow L2 to record your reply when you use the microphone.',
      recordAudioAndroid: true,
      // Practice calls keep talking when the screen locks.
      enableBackgroundPlayback: true,
    }],
    'expo-sqlite',
    ['expo-image-picker', {
      photosPermission: 'Allow L2 to attach photos you choose.',
      cameraPermission: 'Allow L2 to photograph a page when you choose to import it into Readings.',
    }],
    '@config-plugins/react-native-webrtc',
    // Coach reminders and check-ins, local and pushed.
    ['expo-notifications', { color: '#3b82f6' }],
    'expo-apple-authentication',
    'expo-localization',
    'expo-sharing',
  ],
});
