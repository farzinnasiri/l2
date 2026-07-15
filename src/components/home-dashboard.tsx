"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import {
    ArrowRight,
    BatteryCharging,
    Brain,
    Dumbbell,
    Flame,
    Inbox,
    Library,
    Newspaper,
    Shuffle,
} from "lucide-react";
import { api } from "../../convex/_generated/api";
import { Doc } from "../../convex/_generated/dataModel";
import { QuickCaptureLauncher } from "@/components/quick-capture-launcher";
import { useAuth } from "@/components/auth-context";
import { useLanguage } from "@/components/language-context";
import { SettingsDialog } from "@/components/settings-dialog";
import { LanguageProfileSwitcher } from "@/components/language-profile-switcher";
import ProtectedRoute from "@/components/protected-route";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { termFromDoc } from "@/lib/convex-mappers";
import { cn } from "@/lib/utils";
import { HomeMarginConcepts } from "@/components/home-margin-concepts";
import { useSoundEffects } from "@/components/sound-effects-provider";
import { useOnboarding } from "@/components/onboarding-provider";
import { LanguageLevelCard } from "@/components/language-level-card";
import { LearningActionsPanel } from "@/components/learning-actions-panel";
import { HomeCoachPreview } from "@/components/home-coach-preview";
import { FEATURES } from "@/constants/features";
import { IconTooltip } from "@/components/ui/icon-tooltip";

type DashboardData = {
    battery: number;
    todayActivity: {
        reviewedTerms: number;
        capturedTerms: number;
        completedPieces: number;
    };
    daysSinceActivity: number | null;
    termCount: number;
    activeVocabulary: number;
    masteredPhrases: number;
    completedPieces: number;
    unreadDelivered: number;
    nextDigestTitle?: string;
    nextDigestPreview?: string;
    inboxItems?: Array<{
        id: Doc<"digestItems">["_id"];
        title: string;
        preview: string;
    }>;
    recentTerms: Doc<"terms">[];
    heatmap: number[];
    mastery: MasteryOverview;
};

type MasteryOverview = FunctionReturnType<typeof api.mastery.getOverview>;

function initials(name?: string | null, email?: string | null) {
    const source = name || email || "L2";
    return source
        .split(/[\s@._-]+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase())
        .join("") || "L2";
}

function firstName(name?: string | null) {
    if (!name || name.includes("@")) return null;
    return name.split(/[\s._-]+/).filter(Boolean)[0] || null;
}

function useDashboardData(): DashboardData | undefined | null {
    const { user } = useAuth();
    const { learningProfileId } = useLanguage();
    const [timeContext] = useState(() => {
        const now = new Date();
        const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
        const parts = new Intl.DateTimeFormat("en-CA", {
            timeZone,
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
        }).formatToParts(now);
        const date = Object.fromEntries(parts.map((part) => [part.type, part.value]));
        return {
            timeZone,
            localDate: `${date.year}-${date.month}-${date.day}`,
            timezoneOffsetMinutes: now.getTimezoneOffset(),
            now: Math.floor(now.getTime() / 3_600_000) * 3_600_000,
        };
    });
    const args = useMemo(
        () => learningProfileId ? { learningProfileId, ...timeContext } : null,
        [learningProfileId, timeContext],
    );
    const dashboard = useQuery(
        api.dashboard.get,
        user && args ? args : "skip",
    );

    if (dashboard === undefined || dashboard === null) return dashboard;
    return dashboard;
}

function LanguageBattery({ value }: { value: number }) {
    const chargeColor = value < 40
        ? "bg-amber-500"
        : value < 65
            ? "bg-amber-500"
            : value < 85
                ? "bg-emerald-500"
                : "bg-primary";

    return (
        <div>
            <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                    <BatteryCharging className="size-4 text-primary" />
                    <h2 className="text-sm font-semibold">Language battery</h2>
                </div>
                <span className="text-xl font-bold tabular-nums">{value}%</span>
            </div>
            <div className="mt-3 h-2.5 rounded-full bg-muted">
                <div
                    className={cn("h-full rounded-full transition-[width]", chargeColor)}
                    style={{ width: `${value}%` }}
                />
            </div>
        </div>
    );
}

function Heatmap({ data }: { data: number[] }) {
    const colors = ["bg-muted", "bg-primary/15", "bg-primary/30", "bg-primary/55", "bg-primary"];
    const weekdays = ["M", "", "W", "", "F", "", "S"];
    const weeks = Array.from({ length: 16 }, (_, weekIndex) =>
        data.slice(weekIndex * 7, weekIndex * 7 + 7)
    );

    return (
        <div className="w-full">
            <div className="mb-2 ml-6 grid grid-cols-16 gap-1.5 text-[11px] font-medium text-muted-foreground">
                <span className="col-span-4">16w ago</span>
                <span className="col-span-4">12w</span>
                <span className="col-span-3">8w</span>
                <span className="col-span-3">4w</span>
                <span className="col-span-2 text-right">now</span>
            </div>
            <div className="grid grid-cols-[18px_1fr] gap-2">
                <div className="grid grid-rows-7 gap-1.5 text-[11px] font-medium leading-4 text-muted-foreground">
                    {weekdays.map((day, index) => (
                        <span key={index} className="h-4">
                            {day}
                        </span>
                    ))}
                </div>
                <div className="grid grid-cols-16 justify-items-center gap-1.5">
                    {weeks.map((week, weekIndex) => (
                        <div key={weekIndex} className="grid grid-rows-7 gap-1.5">
                            {week.map((level, dayIndex) => (
                                <div
                                    key={`${weekIndex}-${dayIndex}`}
                                    className={cn("size-4 rounded-[4px]", colors[level])}
                                    title={`Activity level ${level}`}
                                />
                            ))}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

function ConsistencyPanel({ charge, heatmap }: { charge: number; heatmap: number[] }) {
    return (
        <section className="border-t border-border/60 pt-5">
            <div className="mb-5">
                <h2 className="text-sm font-semibold">Consistency</h2>
            </div>
            <div className="space-y-5">
                <LanguageBattery value={charge} />
                <Heatmap data={heatmap} />
            </div>
        </section>
    );
}

function ActionRow({
    href,
    icon: Icon,
    title,
    detail,
    primary,
}: {
    href: string;
    icon: React.ElementType;
    title: string;
    detail: string;
    primary?: boolean;
}) {
    const { playSound } = useSoundEffects();

    return (
        <Link
            href={href}
            onClick={() => playSound("navigation.forward")}
            className={cn(
                "group flex min-h-16 items-center gap-3 rounded-xl border p-3 transition-[color,background-color,border-color,box-shadow,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] active:scale-[0.985] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                primary ? "border-primary bg-primary text-primary-foreground hover:bg-primary/90" : "bg-background hover:bg-accent"
            )}
        >
            <span
                className={cn(
                    "flex size-10 shrink-0 items-center justify-center rounded-full",
                    primary ? "bg-primary-foreground/15" : "bg-primary/10 text-primary"
                )}
            >
                <Icon className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
                <span className="block font-semibold leading-5">{title}</span>
                <span className={cn("block truncate text-sm", primary ? "text-primary-foreground/75" : "text-muted-foreground")}>
                    {detail}
                </span>
            </span>
            <ArrowRight className="size-4 shrink-0 opacity-55 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
        </Link>
    );
}

const practiceQuickActions = [
    {
        href: "/practice?mode=smart",
        icon: Brain,
        title: "Smart review",
        detail: "Balanced SRS practice.",
        primary: true,
    },
    {
        href: "/practice?mode=newest",
        icon: Flame,
        title: "Newest terms",
        detail: "Drill recent captures.",
    },
    {
        href: "/practice?mode=hardest",
        icon: Shuffle,
        title: "Hardest terms",
        detail: "Target weak recall.",
    },
];

function RecentTerms({ terms }: { terms: Doc<"terms">[] }) {
    const { playSound } = useSoundEffects();

    if (terms.length === 0) {
        return (
            <div className="text-sm text-muted-foreground">
                Capture a phrase and L2 can turn it into review material.
            </div>
        );
    }

    return (
        <div className="space-y-3">
            {terms.slice(0, 3).map((doc) => {
                const term = termFromDoc(doc);
                return (
                <Link
                    key={term.id}
                    href={`/term/${term.id}`}
                    onClick={() => playSound("navigation.forward")}
                    className="group flex items-start justify-between gap-3 transition hover:text-primary"
                >
                    <span className="min-w-0">
                        <span className="block truncate font-medium">{term.term}</span>
                        <span className="mt-0.5 block truncate text-sm text-muted-foreground">{term.meanings[0]?.translation ?? "Saved phrase"}</span>
                    </span>
                    <span className="mt-0.5 shrink-0 text-xs font-medium text-muted-foreground group-hover:text-primary">
                        L{term.status}
                    </span>
                </Link>
                );
            })}
        </div>
    );
}

function HeaderInbox({ data }: { data: DashboardData }) {
    const { playSound } = useSoundEffects();
    const countLabel = data.unreadDelivered > 99 ? "99+" : String(data.unreadDelivered);
    const inboxItems = data.inboxItems ?? (
        data.unreadDelivered > 0 && data.nextDigestTitle
            ? [{ id: "next-digest", title: data.nextDigestTitle, preview: data.nextDigestPreview ?? "" }]
            : []
    );

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="relative size-12 rounded-full"
                    aria-label={data.unreadDelivered > 0 ? `Inbox, ${data.unreadDelivered} unread` : "Inbox"}
                >
                    <Inbox className="size-5" />
                    {data.unreadDelivered > 0 && (
                        <span className="absolute right-0.5 top-0.5 grid min-w-4.5 -translate-y-0.5 translate-x-0.5 place-items-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-4 text-destructive-foreground ring-2 ring-background">
                            {countLabel}
                        </span>
                    )}
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" sideOffset={8} className="w-[min(22rem,calc(100vw-2rem))] p-2">
                <DropdownMenuLabel className="flex items-center justify-between px-2 py-2">
                    <span>Inbox</span>
                    <span className="text-xs font-normal text-muted-foreground">
                        {data.unreadDelivered} unread
                    </span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {inboxItems.length > 0 ? (
                    inboxItems.map((item) => (
                        <Link
                            key={item.id}
                            href="/feed"
                            onClick={() => playSound("navigation.forward")}
                            className="flex w-full gap-3 rounded-sm px-2 py-3 outline-none transition-colors hover:bg-accent focus-visible:bg-accent"
                        >
                            <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                                <Newspaper className="size-4" />
                            </span>
                            <span className="min-w-0">
                                <span className="block truncate text-sm font-semibold">{item.title}</span>
                                <span className="mt-0.5 block line-clamp-2 text-xs leading-4 text-muted-foreground">
                                    {item.preview}
                                </span>
                            </span>
                        </Link>
                    ))
                ) : (
                    <div className="px-2 py-6 text-center text-sm text-muted-foreground">
                        You&apos;re all caught up.
                    </div>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild className="p-0">
                    <Link
                        href="/feed"
                        onClick={() => playSound("navigation.forward")}
                        className="flex w-full items-center justify-between px-2 py-2 text-sm font-medium"
                    >
                        View all
                        <ArrowRight className="size-4" />
                    </Link>
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

function RecentlyCapturedPanel({ terms }: { terms: Doc<"terms">[] }) {
    const { playSound } = useSoundEffects();

    return (
        <section className="border-t border-border/60 pt-5">
            <div className="mb-5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                    <Library className="size-4 text-primary" />
                    <h2 className="text-sm font-semibold">Recently captured</h2>
                </div>
                <IconTooltip label="Open term library">
                    <Button asChild variant="ghost" size="icon-sm" aria-label="Open term library">
                        <Link href="/" onClick={() => playSound("navigation.forward")}>
                            <ArrowRight className="size-4" />
                        </Link>
                    </Button>
                </IconTooltip>
            </div>
            <RecentTerms terms={terms} />
        </section>
    );
}

export function HomeDashboard() {
    const { user, loading } = useAuth();
    const data = useDashboardData();
    const { playSound } = useSoundEffects();
    const { profile } = useOnboarding();
    const learnerName = firstName(profile?.displayName) ?? firstName(user?.displayName);

    if (loading || !user || data === undefined) {
        return (
            <main className="min-h-screen px-5 py-8">
                <div className="mx-auto max-w-3xl space-y-4">
                    <Skeleton className="h-12 w-36" />
                    <Skeleton className="h-36 rounded-xl" />
                    <Skeleton className="h-64 rounded-xl" />
                </div>
            </main>
        );
    }

    if (data === null) return null;
    const mastery = data.mastery;

    return (
        <ProtectedRoute>
            <main className="relative isolate min-h-screen overflow-hidden bg-background pb-28">
                <HomeMarginConcepts />
                <div className="relative z-10 mx-auto max-w-3xl px-4 py-5 sm:px-6 sm:py-8">
                    <header className="mb-6 flex items-center justify-between gap-4">
                        <div>
                            <h1 className="text-3xl font-bold tracking-tight">Home</h1>
                            <p className="mt-1 text-sm text-muted-foreground">
                                {learnerName ? `${learnerName}’s dashboard` : "Your dashboard"}
                            </p>
                        </div>
                        <div className="flex items-center gap-2">
                            <LanguageProfileSwitcher className="size-12" />
                            <Avatar className="size-9 border border-border shadow-sm">
                                <AvatarImage src={user.imageUrl} alt={user.displayName || user.email || "User avatar"} />
                                <AvatarFallback className="text-xs font-semibold">
                                    {initials(user.displayName, user.email)}
                                </AvatarFallback>
                            </Avatar>
                            <HeaderInbox data={data} />
                            <SettingsDialog triggerClassName="size-12" />
                        </div>
                    </header>

                    <div className="space-y-5">
                        {FEATURES.COACH_FACE_ENABLED && (
                            <HomeCoachPreview
                                firstName={learnerName}
                                data={data}
                                mastery={mastery}
                            />
                        )}

                        <LanguageLevelCard level={mastery.level} />

                        <div id="learning-options" className="grid scroll-mt-6 gap-5 lg:grid-cols-2">
                            <section className="rounded-2xl border border-primary/20 bg-primary-surface p-4 shadow-sm sm:p-5">
                                <div className="mb-4">
                                    <h2 className="text-sm font-semibold">Quick actions</h2>
                                </div>
                                <div className="grid gap-3">
                                    {practiceQuickActions.map((action) => (
                                        <ActionRow
                                            key={action.href}
                                            href={action.href}
                                            icon={action.icon}
                                            title={action.title}
                                            detail={action.detail}
                                            primary={action.primary}
                                        />
                                    ))}
                                </div>
                            </section>

                            <LearningActionsPanel />
                        </div>

                        <ConsistencyPanel charge={mastery.battery} heatmap={mastery.heatmap} />

                        <RecentlyCapturedPanel terms={data.recentTerms} />
                    </div>
                </div>

                <div className="fixed right-4 bottom-[calc(7rem+env(safe-area-inset-bottom))] z-40 flex flex-col items-center gap-3 sm:right-[max(1.25rem,calc((100vw-48rem)/2-5rem))] sm:bottom-24">
                    <Button asChild size="icon" className="h-14 w-14 rounded-full shadow-lg" aria-label="Start practice">
                        <Link href="/practice" onClick={() => playSound("navigation.forward")}>
                            <Dumbbell className="h-6 w-6" />
                        </Link>
                    </Button>
                    <QuickCaptureLauncher />
                </div>
            </main>
        </ProtectedRoute>
    );
}
