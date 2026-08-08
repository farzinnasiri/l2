"use client";

import React from "react";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Home, Library, MessageCircle, BookOpen, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useReadingNavigation } from "@/domains/reading/ui/reading-context";
import { READING_CONFIG } from "@/domains/reading/config";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import { useAuth } from "@/domains/identity/ui/auth-context";
import { useCoachAccess } from "@/domains/coach-access/ui/coach-access-provider";
import { shouldShowFloatingDock } from "@/shell/navigation-visibility";

type NavItem = {
    name: string;
    path: string;
    icon?: LucideIcon;
    hasBadge?: boolean;
};

const NAV_ITEMS: NavItem[] = [
    {
        name: "Home",
        path: "/home",
        icon: Home,
    },
    {
        name: "Coach",
        path: "/chat",
        icon: MessageCircle,
    },
    {
        name: READING_CONFIG.featureName,
        path: READING_CONFIG.featureRoute,
        icon: BookOpen,
        hasBadge: true,
    },
    {
        name: "Library",
        path: "/library",
        icon: Library,
    },
];

function UnreadBadge({ count, hasStale }: { count: number; hasStale: boolean }) {
    if (count === 0) return null;

    let badgeClass = "bg-notification text-notification-foreground";
    if (hasStale) {
        if (count > READING_CONFIG.badgeThresholds.warning) {
            badgeClass = "bg-destructive text-white";
        } else if (count > READING_CONFIG.badgeThresholds.normal) {
            badgeClass = "bg-amber-500 text-white";
        }
    }

    const staleRing = hasStale ? "ring-2 ring-orange-400 ring-offset-1 ring-offset-background" : "";

    return (
        <motion.div
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
                "absolute -top-1 -right-1 min-w-[18px] h-[18px] rounded-full",
                "flex items-center justify-center",
                "text-[10px] font-bold",
                "px-1",
                badgeClass,
                staleRing
            )}
        >
            {count > 99 ? "99+" : count}
        </motion.div>
    );
}

export function FloatingDock() {
    const pathname = usePathname();
    const router = useRouter();
    const { playSound } = useSoundEffects();
    const { user, loading: authLoading } = useAuth();
    const { availability } = useCoachAccess();
    const coachAvailable = availability?.accessMode === "available"
        || availability?.accessMode === "unrestricted";

    // Safely try to use content context (may not be available yet)
    let unreadCount = 0;
    let hasStale = false;
    try {
        const content = useReadingNavigation();
        unreadCount = content.unreadCount;
        hasStale = content.hasStale;
    } catch {
        // Context not available, show no badge
    }

    if (!shouldShowFloatingDock({ pathname, authLoading, signedIn: !!user })) {
        return null;
    }

    return (
        <div data-navigation-dock className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 transition-opacity duration-[var(--duration-ui)] sm:bottom-6">
            <motion.div
                layout
                className="flex items-center gap-2.5 rounded-full border bg-card/95 p-2.5 shadow-lg ring-1 ring-border/50 backdrop-blur-md"
                initial={{ transform: "translateY(12px)", opacity: 0 }}
                animate={{ transform: "translateY(0px)", opacity: 1 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
                {NAV_ITEMS.map((item) => {
                    const isActive = pathname === item.path;
                    const isCoach = item.path === "/chat";
                    const Icon = item.icon;

                    return (
                        <button
                            key={item.path}
                            onClick={() => {
                                if (pathname !== item.path) playSound("navigation.tab");
                                router.push(item.path);
                            }}
                            className="group relative flex size-14 items-center justify-center rounded-full transition-[color,background-color,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] active:scale-[0.96] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                            aria-label={
                                isCoach
                                    ? `${item.name}, ${coachAvailable ? "available now" : "away"}`
                                    : item.name
                            }
                            aria-current={isActive ? "page" : undefined}
                        >
                            {isActive && (
                                <motion.div
                                    layoutId="active-indicator"
                                    className="absolute inset-0 rounded-full bg-primary"
                                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                                />
                            )}
                            {Icon ? (
                                <Icon
                                    className={cn(
                                        "relative z-10 h-6 w-6 transition-colors duration-[var(--duration-fast)]",
                                        isActive ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                                    )}
                                />
                            ) : null}
                            {isCoach && (
                                <span
                                    aria-hidden="true"
                                    className={cn(
                                        "absolute right-2 top-2 z-20 size-2 rounded-full ring-2",
                                        isActive ? "ring-primary" : "ring-card",
                                        coachAvailable ? "bg-success" : "bg-muted-foreground/45",
                                    )}
                                />
                            )}
                            {/* Badge for unread readings. */}
                            {item.hasBadge && (
                                <UnreadBadge count={unreadCount} hasStale={hasStale} />
                            )}
                        </button>
                    );
                })}
            </motion.div>
        </div>
    );
}
