import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { AuthProvider } from "@/components/auth-context";
import { Toaster } from "@/components/ui/sonner";
import { FilterProvider } from "@/components/filter-context";
import { LanguageProvider } from "@/components/language-context";
import { TTSProvider } from "@/components/tts-context";
import { ContentProvider } from "@/components/content-context";
import { FloatingDock } from "@/components/navigation-dock";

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
        <DevServiceWorkerCleanup />
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <AuthProvider>
            <OnboardingProvider>
              <WalkthroughProvider>
                <FilterProvider>
                  <LanguageProvider>
                    <TTSProvider>
                      <ContentProvider>
                        <main className="min-h-screen relative">
                          {children}
                        </main>
                        <FloatingDock />
                        <Toaster />
                      </ContentProvider>
                    </TTSProvider>
                  </LanguageProvider>
                </FilterProvider>
              </WalkthroughProvider>
            </OnboardingProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
