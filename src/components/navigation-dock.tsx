"use client";

import React from "react";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Library, MessageCircle, BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import { useContent } from "@/components/content-context";
import { FEED_CONFIG } from "@/constants/feed";

const NAV_ITEMS = [
    {
        name: "Library",
        path: "/",
        icon: Library,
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
];

// Badge component for unread count
function UnreadBadge({ count, hasStale }: { count: number; hasStale: boolean }) {
    if (count === 0) return null;

    // Warning colors only show when there's unacknowledged stale content
    // Once dismissed, badge returns to normal blue
    let bgColor = "bg-blue-500"; // Normal (default)
    if (hasStale) {
        // Only show warning colors if stale content not acknowledged
        if (count > FEED_CONFIG.badgeThresholds.warning) {
            bgColor = "bg-red-500"; // Critical
        } else if (count > FEED_CONFIG.badgeThresholds.normal) {
            bgColor = "bg-orange-500"; // Warning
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
                "text-[10px] font-bold text-white",
                "px-1",
                bgColor,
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

    if (pathname.startsWith("/onboarding") || pathname.startsWith("/login")) {
        return null;
    }

    return (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50">
            <motion.div
                layout
                className="flex items-center gap-2 rounded-full border bg-card/95 p-2 shadow-lg ring-1 ring-border/50 backdrop-blur-md"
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
                            onClick={() => router.push(item.path)}
                            className="relative flex size-12 items-center justify-center rounded-full transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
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
                            <Icon
                                className={cn(
                                    "relative z-10 h-6 w-6 transition-colors duration-300",
                                    isActive ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                                )}
                            />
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
