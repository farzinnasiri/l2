"use client";

import React, { Suspense, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { Home, Library, BookOpen, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useReadingNavigation } from "@/domains/reading/ui/reading-context";
import { READING_CONFIG } from "@/domains/reading/config";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import { useAuth } from "@/domains/identity/ui/auth-context";
import { shouldShowFloatingDock } from "@/shell/navigation-visibility";
import { beginCompanionFlightFromHome } from "@/platform/sensory/l2-face/companion-flight";
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";
import { FEATURES } from "@/constants/features";

type NavItem = {
    name: string;
    path: string;
    icon?: LucideIcon;
    hasBadge?: boolean;
};

const NAV_ITEMS: NavItem[] = [
    ...(FEATURES.DAILY_DELIVERY_ENABLED ? [{
        name: READING_CONFIG.featureName,
        path: READING_CONFIG.featureRoute,
        icon: BookOpen,
        hasBadge: true,
    }] : []),
    {
        name: "Home",
        path: "/home",
        icon: Home,
    },
    {
        name: "Library",
        path: "/library",
        icon: Library,
    },
];

/**
 * Unread Readings use the notification role only. Waiting longer is not an
 * error, so the badge never escalates to warning or destructive colors.
 */
function UnreadBadge({ count }: { count: number }) {
    if (count === 0) return null;

    return (
        <motion.span
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.18, ease: MOTION_EASE_OUT }}
            className="absolute -top-1 -right-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-notification px-1 text-[10px] font-bold text-notification-foreground ring-2 ring-card"
        >
            {count > 99 ? "99+" : count}
        </motion.span>
    );
}

/** Detail routes keep their parent destination current. */
function isNavItemActive(path: string, pathname: string | null) {
    if (!pathname) return false;
    if (path === "/home") return pathname === "/home" || pathname === "/chat" || pathname.startsWith("/practice") || pathname.startsWith("/assessment");
    if (path === "/library") return pathname === "/library" || pathname.startsWith("/term/");
    return pathname === path || pathname.startsWith(`${path}/`);
}

function FeedRedirect() {
    const router = useRouter();
    const params = useSearchParams();

    useEffect(() => {
        // The existing reader and reading activities still resolve through this route.
        if (params.get("reading") || params.get("activity")) return;
        router.replace("/library");
    }, [params, router]);

    return null;
}

export function FloatingDock() {
    const pathname = usePathname();
    const router = useRouter();
    const { playSound } = useSoundEffects();
    const { user, loading: authLoading } = useAuth();
    const { unreadCount } = useReadingNavigation();

    const redirectFeed = !FEATURES.DAILY_DELIVERY_ENABLED && pathname === READING_CONFIG.featureRoute;

    if (!shouldShowFloatingDock({ pathname, authLoading, signedIn: !!user })) {
        return null;
    }

    return (
        <div data-navigation-dock data-screen-inert className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 transition-opacity duration-[var(--duration-ui)] sm:bottom-6">
            {redirectFeed && <Suspense fallback={null}><FeedRedirect /></Suspense>}
            <motion.nav
                aria-label="Main"
                className="flex items-center gap-2.5 rounded-full border bg-card/95 p-2.5 shadow-lg ring-1 ring-border/50 backdrop-blur-md"
                initial={{ y: 12, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.22, ease: MOTION_EASE_OUT }}
            >
                {NAV_ITEMS.map((item) => {
                    const isActive = isNavItemActive(item.path, pathname);
                    const Icon = item.icon;
                    const badgeCount = item.hasBadge ? unreadCount : 0;
                    const label = badgeCount > 0 ? `${item.name}, ${badgeCount} unread` : item.name;

                    return (
                        <Link
                            key={item.path}
                            href={item.path}
                            onClick={(event) => {
                                if (pathname !== item.path) playSound("navigation.tab");
                                // Let modified clicks open a new tab normally.
                                if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
                                if ((pathname === "/home" || pathname === "/chat") && item.path !== "/home" && item.path !== "/chat") {
                                    event.preventDefault();
                                    beginCompanionFlightFromHome();
                                    window.requestAnimationFrame(() => router.push(item.path));
                                }
                            }}
                            className="group relative flex size-14 items-center justify-center rounded-full transition-[color,background-color,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] active:scale-[0.96] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                            aria-label={label}
                            aria-current={isActive ? "page" : undefined}
                        >
                            {isActive && (
                                <motion.span
                                    layoutId="active-indicator"
                                    className="absolute inset-0 rounded-full bg-primary"
                                    transition={{ duration: 0.2, ease: MOTION_EASE_OUT }}
                                />
                            )}
                            {Icon ? (
                                <Icon
                                    aria-hidden="true"
                                    className={cn(
                                        "relative z-10 h-6 w-6 transition-colors duration-[var(--duration-fast)]",
                                        isActive ? "text-primary-foreground" : "text-muted-foreground group-hover:text-foreground"
                                    )}
                                />
                            ) : null}
                            {item.hasBadge && <UnreadBadge count={unreadCount} />}
                        </Link>
                    );
                })}
            </motion.nav>
        </div>
    );
}
