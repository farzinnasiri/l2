"use client";

import React from "react";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Home, Library, MessageCircle, BookOpen, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useContent } from "@/components/content-context";
import { FEED_CONFIG } from "@/constants/feed";
import { useSoundEffects } from "@/components/sound-effects-provider";
import { L2Face } from "@/components/l2-face/l2-face";
import { FEATURES } from "@/constants/features";
import { useAuth } from "@/components/auth-context";
import { shouldShowFloatingDock } from "@/components/navigation-visibility";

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
        name: "Chat",
        path: "/chat",
        icon: MessageCircle,
    },
    {
        name: FEED_CONFIG.featureName,
        path: FEED_CONFIG.featureRoute,
        icon: BookOpen,
        hasBadge: true,
    },
    {
        name: "Library",
        path: "/",
        icon: Library,
    },
];

function UnreadBadge({ count, hasStale }: { count: number; hasStale: boolean }) {
    if (count === 0) return null;

    let badgeClass = "bg-notification text-notification-foreground";
    if (hasStale) {
        if (count > FEED_CONFIG.badgeThresholds.warning) {
            badgeClass = "bg-destructive text-white";
        } else if (count > FEED_CONFIG.badgeThresholds.normal) {
            badgeClass = "bg-amber-500 text-white";
        }
    }

    const staleRing = hasStale ? "ring-2 ring-orange-400 ring-offset-1 ring-offset-background" : "";

    return (
        <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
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

    // Safely try to use content context (may not be available yet)
    let unreadCount = 0;
    let hasStale = false;
    try {
        const content = useContent();
        unreadCount = content.unreadCount;
        hasStale = content.hasStale;
    } catch {
        // Context not available, show no badge
    }

    if (!shouldShowFloatingDock({ pathname, authLoading, signedIn: !!user })) {
        return null;
    }

    return (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 sm:bottom-6">
            <motion.div
                layout
                className="flex items-center gap-2.5 rounded-full border bg-card/95 p-2.5 shadow-lg ring-1 ring-border/50 backdrop-blur-md"
                initial={{ y: 100, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ type: "spring", damping: 20, stiffness: 300 }}
            >
                {NAV_ITEMS.map((item) => {
                    const isActive = pathname === item.path;
                    const Icon = item.icon;

                    return (
                        <button
                            key={item.path}
                            onClick={() => {
                                if (pathname !== item.path) playSound("ui.tap");
                                router.push(item.path);
                            }}
                            className="group relative flex size-14 items-center justify-center rounded-full transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                            aria-label={item.name}
                            aria-current={isActive ? "page" : undefined}
                        >
                            {isActive && (
                                <motion.div
                                    layoutId="bubble"
                                    className="absolute inset-0 rounded-full bg-primary/10"
                                    transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                                />
                            )}
                            {isActive && (
                                <motion.div
                                    layoutId="active-indicator"
                                    className="absolute inset-0 rounded-full bg-primary"
                                    transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                                />
                            )}
                            {Icon ? (
                                item.path === "/chat" && FEATURES.COACH_FACE_ENABLED ? (
                                    <L2Face
                                        expression={isActive ? "happy" : "neutral"}
                                        size="dock"
                                        className="relative z-10 transition-transform duration-200 group-hover:scale-105"
                                    />
                                ) : (
                                    <Icon
                                        className={cn(
                                            "relative z-10 h-6 w-6 transition-colors duration-300",
                                            isActive ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                                        )}
                                    />
                                )
                            ) : null}
                            {/* Badge for Digest */}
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
