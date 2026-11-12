import Link from "next/link";
import type { ReactNode } from "react";
import { L2Mark } from "@/components/l2-mark";

/**
 * Clerk appearance that maps its variables onto L2's semantic tokens, so the
 * sign-in card follows the learner accent and light/dark theme. Clerk keeps
 * its familiar layout, provider buttons and focus handling.
 */
export const L2_AUTH_APPEARANCE = {
    variables: {
        colorPrimary: "var(--primary)",
        colorPrimaryForeground: "var(--primary-foreground)",
        colorBackground: "var(--card)",
        colorForeground: "var(--foreground)",
        colorMutedForeground: "var(--muted-foreground)",
        colorMuted: "var(--muted)",
        colorInput: "var(--background)",
        colorInputForeground: "var(--foreground)",
        colorBorder: "var(--border)",
        colorDanger: "var(--destructive)",
        colorSuccess: "var(--success)",
        borderRadius: "0.75rem",
        fontFamily: "var(--font-inter), ui-sans-serif, system-ui, sans-serif",
    },
    elements: {
        cardBox: "shadow-lg border border-border/60",
    },
};

/** One continuous frame from the landing page into authentication. */
export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
    return (
        <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-[linear-gradient(to_bottom,var(--primary-surface),var(--background)_28rem)] px-4 py-10">
            <Link href="/" className="flex flex-col items-center gap-3 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label="L2 home">
                <L2Mark className="size-14" priority />
            </Link>
            <div className="space-y-1 text-center">
                <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
                <p className="text-sm text-muted-foreground">{subtitle}</p>
            </div>
            {children}
        </main>
    );
}
