"use client";

import React from "react";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Library, MessageCircle, Gamepad2 } from "lucide-react";
import { cn } from "@/lib/utils";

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
        name: "Game",
        path: "/game",
        icon: Gamepad2,
    },
];

export function FloatingDock() {
    const pathname = usePathname();
    const router = useRouter();

    if (pathname.startsWith("/onboarding") || pathname.startsWith("/login")) {
        return null;
    }

    return (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50">
            <motion.div
                layout
                className="flex items-center gap-2 p-2 rounded-full border border-white/20 bg-black backdrop-blur-md shadow-lg ring-1 ring-white/10"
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
                            className="relative flex items-center justify-center w-12 h-12 rounded-full transition-all duration-300 focus:outline-none"
                            aria-label={item.name}
                        >
                            {isActive && (
                                <motion.div
                                    layoutId="bubble"
                                    className="absolute inset-0 bg-white rounded-full mix-blend-overlay"
                                    transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                                />
                            )}
                            {isActive && (
                                <motion.div
                                    layoutId="active-indicator"
                                    className="absolute inset-0 bg-white rounded-full"
                                    transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                                />
                            )}
                            <Icon
                                className={cn(
                                    "relative z-10 w-6 h-6 transition-colors duration-300",
                                    isActive ? "text-black" : "text-white/70 hover:text-white"
                                )}
                            />
                        </button>
                    );
                })}
            </motion.div>
        </div>
    );
}
