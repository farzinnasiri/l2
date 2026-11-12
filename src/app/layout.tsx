import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { ClerkProvider } from "@clerk/nextjs";
import { ConvexClientProvider } from "@/platform/convex/client-provider";
import { ThemeProvider } from "@/platform/browser/theme-provider";
import { AuthProvider } from "@/domains/identity/ui/auth-context";
import { Toaster } from "@/components/ui/sonner";
import { FilterProvider } from "@/domains/vocabulary/client/filter-context";
import { LanguageProvider } from "@/domains/learning-profile/ui/language-context";
import { TTSProvider } from "@/shell/tts-provider";
import { ReadingProvider } from "@/domains/reading/ui/reading-context";
import { FloatingDock } from "@/shell/navigation-dock";
import { ThemeColorProvider } from "@/shell/theme-color-provider";
import { SoundEffectsProvider } from "@/shell/sound-effects-provider";
import { DaylightProvider } from "@/shell/daylight-provider";
import { buildThemeColorBootstrapScript } from "@/platform/browser/theme-color-bootstrap";
import { PostHogObservability } from "@/platform/observability/posthog-observability";
import { CoachAccessProvider } from "@/domains/coach-access/ui/coach-access-provider";
import { PersistentL2Companion } from "@/shell/persistent-l2-companion";
import { L2PresenceProvider } from "@/domains/l2-presence/client/presence-context";
import { AutoOverlayProvider } from "@/platform/browser/auto-overlay-provider";
import { DailyMoodCheckIn } from "@/domains/learner-state/ui/daily-mood-check-in";
import { MotionProvider } from "@/platform/browser/motion-provider";

const inter = Inter({ subsets: ["latin"], preload: false, variable: "--font-inter" });

export const metadata: Metadata = {
  metadataBase: new URL("https://myl2.app"),
  title: "L2 - Language Learning",
  description: "Simple language learning app",
  applicationName: "L2",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "L2",
  },
  icons: {
    icon: [
      {
        url: "/brand/l2-face-smile-transparent.svg?v=2",
        type: "image/svg+xml",
      },
      {
        url: "/brand/l2-face-smile-transparent-192.png?v=2",
        sizes: "192x192",
        type: "image/png",
      },
    ],
    shortcut: [{ url: "/favicon.ico?v=2", type: "image/x-icon" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  // Matches the light and dark Paper backgrounds so browser chrome follows the theme.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbfeff" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0e11" },
  ],
  viewportFit: "cover",
};

import { OnboardingProvider } from "@/domains/learning-profile/ui/onboarding-provider";
import { DevServiceWorkerCleanup } from "@/platform/browser/dev-service-worker-cleanup";

const AUTOMATIC_OVERLAY_PRIORITIES = {
  dailyMood: 100,
  scheduleReview: 60,
  everydayUnlock: 40,
} as const;

const themeColorScript = buildThemeColorBootstrapScript();

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme-color="blue" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeColorScript }} />
      </head>
      <body className={`${inter.className} ${inter.variable}`} suppressHydrationWarning>
        <ClerkProvider>
          <ConvexClientProvider>
            <PostHogObservability />
            <DevServiceWorkerCleanup />
            <DaylightProvider />
            <ThemeProvider
              attribute="class"
              defaultTheme="system"
              enableSystem
              disableTransitionOnChange
            >
              <MotionProvider>
              <AuthProvider>
                <ThemeColorProvider>
                  <OnboardingProvider>
                    <FilterProvider>
                      <LanguageProvider>
                        <CoachAccessProvider>
                          <TTSProvider>
                            <SoundEffectsProvider>
                              <AutoOverlayProvider priorities={AUTOMATIC_OVERLAY_PRIORITIES}>
                                <ReadingProvider>
                                  <L2PresenceProvider>
                                    <div className="min-h-screen relative" data-screen-inert>
                                      {children}
                                    </div>
                                    <PersistentL2Companion />
                                    <FloatingDock />
                                    <DailyMoodCheckIn />
                                    <Toaster />
                                  </L2PresenceProvider>
                                </ReadingProvider>
                              </AutoOverlayProvider>
                            </SoundEffectsProvider>
                          </TTSProvider>
                        </CoachAccessProvider>
                      </LanguageProvider>
                    </FilterProvider>
                  </OnboardingProvider>
                </ThemeColorProvider>
              </AuthProvider>
              </MotionProvider>
            </ThemeProvider>
          </ConvexClientProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}
