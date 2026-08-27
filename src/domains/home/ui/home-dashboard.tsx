"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import {
    ArrowRight,
    BatteryCharging,
    Dumbbell,
    Inbox,
    Newspaper,
} from "lucide-react";
import { api } from "../../../../convex/_generated/api";
import { Doc } from "../../../../convex/_generated/dataModel";
import { QuickCaptureLauncher } from "@/domains/vocabulary/ui/quick-capture-launcher";
import { useAuth } from "@/domains/identity/ui/auth-context";
import { useLanguage } from "@/domains/learning-profile/ui/language-context";
import { SettingsDialog } from "@/domains/learning-profile/ui/settings-dialog";
import { LanguageProfileSwitcher } from "@/domains/learning-profile/ui/language-profile-switcher";
import ProtectedRoute from "@/domains/identity/ui/protected-route";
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
import { cn } from "@/lib/utils";
import { LanguageGlyphBackground } from "@/components/language-glyph-background";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import { useOnboarding } from "@/domains/learning-profile/ui/onboarding-provider";
import { LanguageLevelCard } from "@/domains/home/ui/language-level-card";
import { HomeGreeting } from "@/domains/home/ui/home-greeting";
import { AdaptivePluralText, AdaptiveText } from "@/domains/learning-profile/ui/adaptive-text";
import { RollingNumber } from "@/components/ui/rolling-number";
import { CardSheen, cardSurface, daylightShadow, usePointerSheen } from "@/components/ui/card-surface";
import { LanguageBatteryBar, LanguageBatteryIndicator } from "@/domains/learning-plan/ui/language-battery";
import { TodayActivitiesCard } from "@/domains/learning-plan/ui/learning-activities";
import { useCoachAccess } from "@/domains/coach-access/ui/coach-access-provider";
import { AvailabilityShortcut } from "@/domains/coach-access/ui/availability-shortcut";
import { selectConsistencyMessage, selectHomeCompanionExpression, selectHomeGreeting } from "@/domains/home/model";
import { useL2Surface } from "@/domains/l2-presence/client/presence-context";
import { useProactiveHomeInvitation } from "@/domains/l2-presence/client/use-proactive-home-invitation";
import type { OmnipresentCoachExperience } from "@/domains/l2-presence/model";
import { useL2ExpressionSequence } from "@/platform/sensory/l2-face/use-l2-expression-sequence";
import { FEATURES } from "@/constants/features";
import { createWideEvent } from "@/platform/observability/wide-events";
import {
    ScheduleReviewExperience,
} from "@/domains/coach-access/ui/schedule-review-experience";
import { EverydayJourneyCard } from "@/domains/vocabulary/ui/everyday-journey-card";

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
    nextReadingTitle?: string;
    nextReadingPreview?: string;
    inboxItems?: Array<{
        id: Doc<"digestItems">["_id"];
        title: string;
        preview: string;
    }>;
    heatmap: number[];
    learningPlan: LearningPlanOverview;
    everydayJourney: EverydayJourney;
};

type LearningPlanOverview = FunctionReturnType<typeof api.domains.learning_plan.interface.getOverview>;
type EverydayJourney = FunctionReturnType<typeof api.domains.vocabulary.everyday_journey.get>;
type ScheduleReviewResult =
    FunctionReturnType<typeof api.domains.coach_access.schedule_review_interface.get>;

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
        api.domains.home.interface.get,
        user && args ? args : "skip",
    );

    if (dashboard === undefined || dashboard === null) return dashboard;
    return dashboard;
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

function ConsistencyPanel({
    charge,
    heatmap,
    daysSinceActivity,
    userId,
}: {
    charge: number;
    heatmap: number[];
    daysSinceActivity: number | null;
    userId: string;
}) {
    const [expanded, setExpanded] = useState(false);
    const { language } = useLanguage();
    const sheen = usePointerSheen();
    const currentWeek = heatmap.slice(-7);
    const activeDays = currentWeek.filter((level) => level > 0).length;
    const message = selectConsistencyMessage({ activeDaysThisWeek: activeDays, battery: charge, daysSinceActivity });
    const batteryKey = `l2:battery-last-seen:${userId}:${language}`;

    // Charge lost to inactivity is worth showing rather than presenting the
    // lower number as if it had always been there.
    const [displayCharge, setDisplayCharge] = useState(() => {
        if (typeof window === "undefined") return charge;
        try {
            const stored = window.localStorage.getItem(batteryKey);
            const previous = stored === null ? Number.NaN : Number(stored);
            return Number.isFinite(previous) && previous > charge ? previous : charge;
        } catch {
            return charge;
        }
    });

    useEffect(() => {
        try {
            window.localStorage.setItem(batteryKey, String(Math.round(charge)));
        } catch {
            // Showing the drop is a nicety; losing it is not worth handling.
        }
        if (displayCharge === charge) return;
        const timer = window.setTimeout(() => setDisplayCharge(charge), 480);
        return () => window.clearTimeout(timer);
    }, [batteryKey, charge, displayCharge]);

    return (
        <section className={cn("overflow-hidden rounded-2xl border border-border/70 bg-card", cardSurface, daylightShadow)} {...sheen}>
            <CardSheen />
            <button
                type="button"
                className="group/consistency w-full p-4 text-left transition-colors duration-[var(--duration-fast)] hover:bg-primary-surface/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:p-5"
                aria-expanded={expanded}
                aria-controls="consistency-history"
                aria-label={`${expanded ? "Hide" : "Show"} 16-week consistency history. ${activeDays} active ${activeDays === 1 ? "day" : "days"} this week. Language battery ${Math.round(charge)} percent.`}
                onClick={() => setExpanded((value) => !value)}
            >
                <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 text-sm font-semibold">
                            <BatteryCharging className="size-4 text-primary" />
                            <AdaptiveText id="consistency.title" />
                        </div>
                        <p className="mt-2 text-sm leading-5 text-muted-foreground">{message}</p>
                    </div>
                    <div className="shrink-0 text-right">
                        <div className="text-xl font-bold tabular-nums">
                            <RollingNumber value={Math.round(displayCharge)} suffix="%" />
                        </div>
                        <div className="text-[11px] font-medium text-muted-foreground"><AdaptiveText id="consistency.battery" /></div>
                    </div>
                </div>
                <LanguageBatteryBar value={displayCharge} className="mt-4 h-2" />
                <div className="mt-3 flex items-center justify-between gap-4 border-t border-border/60 pt-3">
                    <div className="flex gap-1.5" aria-label={`${activeDays} active ${activeDays === 1 ? "day" : "days"} this week`}>
                        {currentWeek.map((level, index) => (
                            <span
                                key={index}
                                className={cn(
                                    "relative size-4 overflow-hidden rounded-[4px] bg-muted",
                                    index === currentWeek.length - 1 && "ring-1 ring-primary/55 ring-offset-1 ring-offset-card",
                                )}
                                title={`${["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][index]} activity level ${level}`}
                            >
                                <span
                                    className="absolute inset-x-0 bottom-0 bg-primary transition-[height] duration-[var(--duration-surface)] ease-[var(--ease-out-quint)]"
                                    style={{ height: `${(Math.min(level, 4) / 4) * 100}%` }}
                                />
                            </span>
                        ))}
                    </div>
                    <span className="flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                        {activeDays} <AdaptivePluralText id="consistency.activeDays" count={activeDays} />
                        <ArrowRight
                            className={cn(
                                "size-3.5 transition-transform duration-[var(--duration-ui)] ease-[var(--ease-out-quint)]",
                                expanded ? "rotate-90" : "group-hover/consistency:translate-x-0.5",
                            )}
                        />
                    </span>
                </div>
            </button>

            {expanded && (
                <div id="consistency-history" className="border-t border-border/60 px-4 pb-5 pt-4 sm:px-5">
                    <div className="mb-4">
                        <h3 className="text-sm font-semibold"><AdaptiveText id="consistency.historyTitle" /></h3>
                        <p className="mt-1 text-xs leading-5 text-muted-foreground">
                            <AdaptiveText id="consistency.historyCaption" />
                        </p>
                    </div>
                    <div className="overflow-x-auto pb-1">
                        <div className="min-w-[29rem]">
                            <Heatmap data={heatmap} />
                        </div>
                    </div>
                </div>
            )}
        </section>
    );
}

function HomeL2Companion({
    data,
    coachLimited,
    scheduleNeedsReview,
    learnerName,
}: {
    data: DashboardData;
    coachLimited: boolean;
    scheduleNeedsReview: boolean;
    learnerName?: string | null;
}) {
    const { language, learningProfileId, profile } = useLanguage();
    const proactiveInvitation = useProactiveHomeInvitation({
        enabled: FEATURES.PROACTIVE_HOME_INVITATIONS_ENABLED,
        learningProfileId,
        language,
        proficiencyLevel: profile?.proficiencyLevel ?? 1,
        learnerName,
    });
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
            now: Math.floor(now.getTime() / 3_600_000) * 3_600_000,
        };
    });
    const settleExpression = scheduleNeedsReview
        ? "thinking"
        : coachLimited
            ? "sleepy"
            : selectHomeCompanionExpression({
            battery: data.learningPlan.languageBattery,
            todayActivity: data.todayActivity,
            daysSinceActivity: data.daysSinceActivity,
            termCount: data.termCount,
            completedPieces: data.completedPieces,
            unreadDelivered: data.unreadDelivered,
            localHour: new Date().getHours(),
        });
    const expression = useL2ExpressionSequence({
        target: "home-coach",
        initialEvent: "home_arrival",
        settleExpression,
    });
    const experience = useMemo<OmnipresentCoachExperience>(() => ({
        scopeKey: "home",
        contextLabel: "Home",
        placeholder: "Ask about today…",
        expression,
        surface: { kind: "home", ...timeContext },
        ...(proactiveInvitation ? { proactiveInvitation } : {}),
        prompts: [
            {
                label: "Plan my next 10 minutes",
                message: "Based on my current Home plan, what should I do in the next 10 minutes?",
                quickAction: "home_next",
            },
            {
                label: "Give me the small version",
                message: "Give me the smallest useful version of today's plan.",
                quickAction: "home_minimum",
            },
        ],
    }), [expression, proactiveInvitation, timeContext]);

    useL2Surface(experience);
    return null;
}

function HeaderInbox({ data }: { data: DashboardData }) {
    const { playSound } = useSoundEffects();
    const countLabel = data.unreadDelivered > 99 ? "99+" : String(data.unreadDelivered);
    const inboxItems = data.inboxItems ?? (
        data.unreadDelivered > 0 && data.nextReadingTitle
            ? [{ id: "next-reading", title: data.nextReadingTitle, preview: data.nextReadingPreview ?? "" }]
            : []
    );

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="relative size-10 rounded-full sm:size-12"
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
                    <AdaptiveText id="home.inboxTitle" />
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
                        <AdaptiveText id="home.inboxCaughtUp" />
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

export function HomeDashboard() {
    const { user, loading } = useAuth();
    const data = useDashboardData();
    const { language, learningProfileId } = useLanguage();
    const { learner } = useOnboarding();
    const { availability } = useCoachAccess();
    const { playSound } = useSoundEffects();
    const [scheduleReviewNow] = useState(() => Date.now());
    const scheduleReviewResult = useQuery(
        api.domains.coach_access.schedule_review_interface.get,
        FEATURES.COACH_SCHEDULE_REVIEW_ENABLED && user && learningProfileId
            ? { learningProfileId, presentationNow: scheduleReviewNow }
            : "skip",
    ) as ScheduleReviewResult | undefined;
    const scheduleReview = scheduleReviewResult?.status === "recommended"
        ? scheduleReviewResult
        : null;
    const trackedScheduleReviewEvaluation = useRef<string | null>(null);
    const learnerName = firstName(learner?.displayName) ?? firstName(user?.displayName);

    useEffect(() => {
        if (!learningProfileId || !scheduleReviewResult) return;
        const evaluationKey = [
            learningProfileId,
            scheduleReviewResult.status,
            scheduleReviewResult.status === "recommended"
                ? scheduleReviewResult.recommendation.key
                : scheduleReviewResult.reason,
            scheduleReviewNow,
        ].join(":");
        if (trackedScheduleReviewEvaluation.current === evaluationKey) return;
        trackedScheduleReviewEvaluation.current = evaluationKey;

        const diagnostics = scheduleReviewResult.diagnostics;
        if (!diagnostics) return;
        const event = createWideEvent("coach_schedule_review")
            .set("coach_schedule_review.action", "evaluated")
            .set("coach_schedule_review.eligible", scheduleReviewResult.status === "recommended")
            .set(
                "coach_schedule_review.reason",
                scheduleReviewResult.status === "recommended"
                    ? "recommended"
                    : scheduleReviewResult.reason,
            )
            .set("coach_schedule_review.policy_version", diagnostics.policyVersion)
            .set("coach_schedule.revision", diagnostics.scheduleRevision)
            .set("coach_schedule_review.considered_outcomes", diagnostics.consideredOutcomes)
            .set(
                "coach_schedule_review.reused_historical_outcomes",
                diagnostics.reusedHistoricalOutcomes,
            )
            .set("coach_schedule_fit.score", diagnostics.scheduleFitScore)
            .set(
                "coach_schedule_fit.observed_appointments",
                diagnostics.observedAppointments,
            )
            .set(
                "coach_schedule_fit.attended_appointments",
                diagnostics.attendedAppointments,
            )
            .set(
                "coach_schedule_fit.missed_appointments",
                diagnostics.missedAppointments,
            )
            .set("coach_schedule_fit.consecutive_misses", diagnostics.consecutiveMisses)
            .set("coach_schedule_fit.observed_days", diagnostics.observedDays)
            .set("coach_schedule_fit.missed_days", diagnostics.missedDays)
            .set("coach_schedule.learning_profile_id", String(learningProfileId));
        if (scheduleReviewResult.status === "recommended") {
            event
                .set("coach_schedule_review.kind", scheduleReviewResult.recommendation.kind)
                .set(
                    "coach_schedule_review.recommendation_key",
                    scheduleReviewResult.recommendation.key,
                );
        }
        event.success().emit();
    }, [
        learningProfileId,
        scheduleReviewNow,
        scheduleReviewResult,
    ]);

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
    const learningPlan = data.learningPlan;
    const now = new Date();
    const greeting = selectHomeGreeting({
        firstName: learnerName,
        language,
        battery: learningPlan.languageBattery,
        todayActivity: data.todayActivity,
        daysSinceActivity: data.daysSinceActivity,
        localDateKey: now.toLocaleDateString("en-CA"),
        localDay: now.getDay(),
        localHour: now.getHours(),
    });

    return (
        <ProtectedRoute>
            <main className="relative isolate min-h-screen overflow-hidden bg-background pb-28">
                <LanguageGlyphBackground />
                <div className="relative z-10 mx-auto max-w-3xl px-4 py-5 sm:px-6 sm:py-8">
                    <header className="mb-6 flex items-center justify-between gap-2 sm:gap-4">
                        <div className="flex min-w-0 items-center gap-3">
                            <Avatar className="size-12 shrink-0 border border-border shadow-sm sm:size-14">
                                <AvatarImage src={user.imageUrl} alt={user.displayName || user.email || "User avatar"} />
                                <AvatarFallback className="text-sm font-semibold">
                                    {initials(user.displayName, user.email)}
                                </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                                <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Home</h1>
                                <p className="mt-0.5 truncate text-xs text-muted-foreground sm:text-sm">
                                    {learnerName ? `${learnerName}’s dashboard` : "Your dashboard"}
                                </p>
                            </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-0.5 sm:gap-2">
                            <LanguageProfileSwitcher className="size-10 sm:size-12" />
                            <LanguageBatteryIndicator value={learningPlan.languageBattery} />
                            <AvailabilityShortcut onNavigate={() => playSound("navigation.forward")} />
                            <HeaderInbox data={data} />
                            <SettingsDialog triggerClassName="size-10 sm:size-12" />
                        </div>
                    </header>

                    <div className="space-y-5">
                        <section className="px-1 pt-1">
                            <HomeGreeting
                                greeting={greeting}
                                className="max-w-2xl text-[clamp(1.5rem,5vw,2.15rem)] font-bold leading-[1.05] tracking-[-0.035em]"
                            />
                        </section>

                        {learningProfileId && scheduleReview && (
                            <ScheduleReviewExperience
                                key={scheduleReview.recommendation.key}
                                learningProfileId={learningProfileId}
                                review={scheduleReview}
                                learnerName={learnerName}
                            />
                        )}

                        <ConsistencyPanel
                            charge={learningPlan.languageBattery}
                            heatmap={learningPlan.heatmap}
                            daysSinceActivity={data.daysSinceActivity}
                            userId={user.id}
                        />

                        {FEATURES.EVERYDAY_1000_ENABLED && learningProfileId && (
                            <EverydayJourneyCard
                                learningProfileId={learningProfileId}
                                journey={data.everydayJourney}
                            />
                        )}

                        <TodayActivitiesCard
                            overview={learningPlan}
                            coachAvailable={availability?.state === "available" || availability?.accessMode === "unrestricted"}
                            nextCoachAt={availability?.nextAppointment?.startAt ?? null}
                        />

                        <LanguageLevelCard level={learningPlan.level} />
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

                {FEATURES.COACH_FACE_ENABLED && (
                    <HomeL2Companion
                        data={data}
                        coachLimited={availability?.state === "limited"}
                        scheduleNeedsReview={Boolean(scheduleReview)}
                        learnerName={learnerName}
                    />
                )}
            </main>
        </ProtectedRoute>
    );
}
