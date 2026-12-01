import type { CSSProperties, ReactNode } from "react";
import styles from "./auth-shell.module.css";

const copy = {
    signIn: { title: "Welcome back", subtitle: "Pick up where you left off." },
    signUp: { title: "Start with L2", subtitle: "A few minutes of setup, then your first conversation." },
};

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
        cardBox: styles.cardBox,
    },
};

/** One continuous frame from the landing page into authentication. */
export function AuthShell({ mode, homeLink, style, children }: {
    mode: keyof typeof copy;
    homeLink: ReactNode;
    style?: CSSProperties;
    children: ReactNode;
}) {
    const { title, subtitle } = copy[mode];
    return (
        <main className={styles.shell} style={style}>
            <div className={styles.brand}>{homeLink}</div>
            <div className={styles.heading}>
                <h1>{title}</h1>
                <p>{subtitle}</p>
            </div>
            {children}
        </main>
    );
}
