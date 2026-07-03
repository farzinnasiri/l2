import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { ClerkProvider } from "@clerk/nextjs";
import { ConvexClientProvider } from "@/components/convex-client-provider";
import { ThemeProvider } from "@/components/theme-provider";
import { AuthProvider } from "@/components/auth-context";
import { Toaster } from "@/components/ui/sonner";
import { FilterProvider } from "@/components/filter-context";
import { LanguageProvider } from "@/components/language-context";
import { TTSProvider } from "@/components/tts-context";
import { ContentProvider } from "@/components/content-context";
import { FloatingDock } from "@/components/navigation-dock";
import { ThemeColorProvider } from "@/components/theme-color-provider";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "L2 - Language Learning",
  description: "Simple language learning app",
  manifest: "/manifest.json",
};

import { OnboardingProvider } from "@/components/onboarding-provider";
import { WalkthroughProvider } from "@/components/walkthrough-provider";
import { DevServiceWorkerCleanup } from "@/components/dev-sw-cleanup";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={inter.className} suppressHydrationWarning>
        <ClerkProvider>
          <ConvexClientProvider>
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
                          <TTSProvider>
                            <ContentProvider>
                              <div className="min-h-screen relative">
                                {children}
                              </div>
                              <FloatingDock />
                              <Toaster />
                            </ContentProvider>
                          </TTSProvider>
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
