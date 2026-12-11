import { execSync } from 'node:child_process';
import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Two apps that install side by side, each with its own data:
 *
 * - development: L2 Dev. The dev client that loads live code from Metro.
 *   Installed straight from the build page (ad hoc), never on App Store Connect.
 * - production: L2. TestFlight (internal only for now), later the App Store.
 *
 * eas.json sets APP_VARIANT per build profile. Unset means production, so the
 * web export and anything unconfigured get the real app. See docs/releases.md.
 *
 * The native modules below are installed ahead of the features that use them,
 * so adding those features is a Metro reload or an over-the-air update, not a
 * new build. Adding a native module or changing a plugin here still needs a
 * new build of both apps.
 */
type Variant = 'development' | 'production';

// `iosIcon` is a layered Icon Composer file (scripts/l2-icon.py), so iOS can render it as glass, dark, clear and tinted.
const VARIANTS: Record<Variant, { name: string; id: string; scheme: string; icon: string; iosIcon: string; channel: string }> = {
  development: {
    name: 'L2 Dev', id: 'com.oooflabs.l2.dev', scheme: 'l2-dev', icon: './assets/app-icon-dev.png', iosIcon: './assets/L2-Dev.icon',
    channel: 'development',
  },
  production: { name: 'L2', id: 'com.oooflabs.l2', scheme: 'l2', icon: './assets/app-icon.png', iosIcon: './assets/L2.icon', channel: 'production' },
};

const raw = process.env.APP_VARIANT ?? 'production';
if (!(raw in VARIANTS)) throw new Error(`APP_VARIANT must be development or production, not "${raw}"`);
const variant = VARIANTS[raw as Variant];

/** The EAS project (expo.dev, account farzin.nasiri). Over-the-air updates go through it; builds run on GitHub. */
const projectId = 'c885d831-f18b-4fcf-9fd0-956f3ede76be';

/**
 * App Store Connect wants a higher build number on every upload. The commit
 * count on main only grows, so each pushed commit builds with a new one.
 */
function buildNumber() {
  try {
    return execSync('git rev-list --count HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return '1';
  }
}

const MICROPHONE = 'Allow L2 to record your reply when you use the microphone.';
const CAMERA = 'Allow L2 to photograph a page when you choose to import it into Readings.';
const PHOTOS = 'Allow L2 to attach photos you choose.';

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
  // Dev carries a band (scripts/variant-icons.py).
  icon: variant.icon,
  ios: {
    icon: variant.iosIcon,
    bundleIdentifier: variant.id,
    buildNumber: buildNumber(),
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
  // Over-the-air updates carry JavaScript and assets only. The fingerprint
  // changes with native code, so an update never reaches a binary it can't run.
  runtimeVersion: { policy: 'fingerprint' },
  updates: {
    url: `https://u.expo.dev/${projectId}`,
    // Set here rather than by the builder: builds run on GitHub, not EAS.
    requestHeaders: { 'expo-channel-name': variant.channel },
  },
  extra: {
    // Read at runtime with expo-constants.
    variant: raw,
    eas: { projectId },
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    ['expo-audio', {
      microphonePermission: MICROPHONE,
      recordAudioAndroid: true,
      // Practice calls keep talking when the screen locks.
      enableBackgroundPlayback: true,
    }],
    'expo-sqlite',
    ['expo-image-picker', {
      photosPermission: PHOTOS,
      cameraPermission: CAMERA,
    }],
    '@config-plugins/react-native-webrtc',
    // Coach reminders and check-ins, local and pushed.
    ['expo-notifications', { color: '#3b82f6' }],
    'expo-apple-authentication',
    'expo-localization',
    'expo-sharing',

    // In the binary ahead of the features that will use them. iOS asks for a permission only when a feature does.
    ['expo-camera', { cameraPermission: CAMERA, microphonePermission: MICROPHONE, recordAudioAndroid: true }],
    ['expo-media-library', { photosPermission: PHOTOS, savePhotosPermission: 'Allow L2 to save pictures to your photos.' }],
    ['expo-speech-recognition', {
      microphonePermission: MICROPHONE,
      speechRecognitionPermission: 'Allow L2 to turn what you say into text.',
    }],
    ['expo-calendar', {
      calendarPermission: 'Allow L2 to add your practice and exam dates to your calendar.',
      writeOnlyCalendarPermission: 'Allow L2 to add your practice and exam dates to your calendar.',
      writeOnlyAccess: true,
      remindersPermission: false,
    }],
    ['expo-video', { supportsPictureInPicture: true }],
    'expo-background-task',
    'react-native-audio-api',
  ],
});
