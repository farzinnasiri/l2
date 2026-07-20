import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { ClerkProvider } from "@clerk/nextjs";
import { ConvexClientProvider } from "@/components/convex-client-provider";
import { ThemeProvider } from "@/components/theme-provider";
import { AuthProvider } from "@/domains/identity/ui/auth-context";
import { Toaster } from "@/components/ui/sonner";
import { FilterProvider } from "@/components/filter-context";
import { LanguageProvider } from "@/domains/learning-profile/ui/language-context";
import { TTSProvider } from "@/components/tts-context";
import { ReadingProvider } from "@/domains/reading/ui/reading-context";
import { FloatingDock } from "@/components/navigation-dock";
import { ThemeColorProvider } from "@/components/theme-color-provider";
import { SoundEffectsProvider } from "@/components/sound-effects-provider";
import { buildThemeColorBootstrapScript } from "@/lib/theme-color-bootstrap";
import { PostHogObservability } from "@/components/posthog-observability";
import { CoachAvailabilityProvider } from "@/components/coach-availability-provider";

const inter = Inter({ subsets: ["latin"] });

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
  themeColor: "#f4f8fc",
  viewportFit: "cover",
};

import { OnboardingProvider } from "@/domains/learning-profile/ui/onboarding-provider";
import { WalkthroughProvider } from "@/components/walkthrough-provider";
import { DevServiceWorkerCleanup } from "@/components/dev-sw-cleanup";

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
      <body className={inter.className} suppressHydrationWarning>
        <ClerkProvider>
          <ConvexClientProvider>
            <PostHogObservability />
            <DevServiceWorkerCleanup />
            <ThemeProvider
              attribute="class"
              defaultTheme="system"
              enableSystem
              disableTransitionOnChange
            >
              <AuthProvider>
                <ThemeColorProvider>
                  <OnboardingProvider>
                    <WalkthroughProvider>
                      <FilterProvider>
                        <LanguageProvider>
                          <CoachAvailabilityProvider>
                            <TTSProvider>
                              <SoundEffectsProvider>
                                <ReadingProvider>
                                  <div className="min-h-screen relative">
                                    {children}
                                  </div>
                                  <FloatingDock />
                                  <Toaster />
                                </ReadingProvider>
                              </SoundEffectsProvider>
                            </TTSProvider>
                          </CoachAvailabilityProvider>
                        </LanguageProvider>
                      </FilterProvider>
                    </WalkthroughProvider>
                  </OnboardingProvider>
                </ThemeColorProvider>
              </AuthProvider>
            </ThemeProvider>
          </ConvexClientProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}
