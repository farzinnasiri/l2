"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { BookOpen, Archive, Bookmark, FileText, FlaskConical, Loader2, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/domains/identity/ui/auth-context";
import { useReadingNavigation } from "@/domains/reading/ui/reading-context";
import { ReadingCard } from "@/domains/reading/ui/reading-card";
import { ReadingReader } from "@/domains/reading/ui/reader";
import { ScreenOverlay } from "@/components/ui/screen-overlay";
import { useHistoryDismiss } from "@/platform/browser/use-history-dismiss";
import type { Reading, ReadingLabSession } from "@/domains/reading/model";
import { READING_CONFIG } from "@/domains/reading/config";
import { useMutation, usePaginatedQuery, useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import { readingFromDoc } from "@/domains/reading/client/projections";
import { APP_HEADER, PAGE_CONTAINER } from "@/constants/ui";
import { ImportReadingDialog } from "@/domains/reading/ui/import-reading-dialog";
import { FEATURES } from "@/constants/features";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/domains/learning-profile/ui/language-context";
import { LanguageProfileSwitcher } from "@/domains/learning-profile/ui/language-profile-switcher";
import { LanguageGlyphBackground } from "@/components/language-glyph-background";
import { AdaptiveText } from "@/domains/learning-profile/ui/adaptive-text";
import { useL2Coach, useL2Surface } from "@/domains/l2-presence/client/presence-context";
import type { CoachSurfaceRef, OmnipresentCoachExperience } from "@/domains/l2-presence/model";
import { ReadingLabSessionCard } from "@/domains/reading/ui/reading-lab-session-card";
import { ReadingLabSessionFlow } from "@/domains/reading/ui/reading-lab-session";

type TabId = 'today' | 'imports' | 'reading_lab' | 'archive' | 'bookmarks';

const TABS: { id: TabId; label: string; icon: typeof BookOpen }[] = [
    { id: 'today', label: 'For You', icon: BookOpen },
    { id: 'imports', label: 'My Imports', icon: FileText },
    { id: 'reading_lab', label: 'Reading Lab', icon: FlaskConical },
    { id: 'archive', label: 'Archive', icon: Archive },
    { id: 'bookmarks', label: 'Bookmarks', icon: Bookmark },
];

export default function FeedPage() {
    const { user } = useAuth();
    const { refreshUnreadCount } = useReadingNavigation();
    const { learningProfileId, profile } = useLanguage();
    const { open: openL2Coach } = useL2Coach();

    const [activeTab, setActiveTab] = useState<TabId>('today');
    const [readings, setReadings] = useState<Reading[]>([]);
    const [selectedReading, setSelectedReading] = useState<Reading | null>(null);
    const [selectedReadingLabSession, setSelectedReadingLabSession] = useState<ReadingLabSession | null>(null);
    const [learningActivityId, setLearningActivityId] = useState<Id<"masteryMissions"> | null>(null);
    const [targetReadingId, setTargetReadingId] = useState<string | null>(null);
    const [addReadingOpen, setAddReadingOpen] = useState(false);
    const activityOpened = useRef(false);
    const openLearningActivity = useMutation(api.domains.learning_plan.interface.openActivity);

    useEffect(() => {
        setReadings([]);
        setSelectedReading(null);
        setSelectedReadingLabSession(null);
        setLearningActivityId(null);
        setTargetReadingId(null);
        setAddReadingOpen(false);
    }, [learningProfileId]);

    const filter: 'all' | 'unread' | 'imports' | 'bookmarked' | 'archived' =
        activeTab === 'today' ? 'unread' :
            activeTab === 'imports' ? 'imports' :
            activeTab === 'archive' ? 'archived' :
                activeTab === 'bookmarks' ? 'bookmarked' :
                    'all';
    const readingDocs = useQuery(
        api.domains.reading.interface.list,
        user && learningProfileId && activeTab !== 'reading_lab' ? { learningProfileId, filter } : "skip",
    );
    const readingLabSessions = usePaginatedQuery(
        api.domains.reading.lab_interface.listReadySessions,
        user && learningProfileId && activeTab === 'reading_lab' ? { learningProfileId } : "skip",
        { initialNumItems: 20 },
    );
    const isReadingLabTab = activeTab === 'reading_lab';
    const isLoading = isReadingLabTab
        ? readingLabSessions.status === "LoadingFirstPage"
        : readingDocs === undefined;
    const isEmpty = isReadingLabTab ? readingLabSessions.results.length === 0 : readings.length === 0;

    const coachExperience = useMemo<OmnipresentCoachExperience>(() => {
        if (selectedReadingLabSession) {
            return {
                scopeKey: `reading-lab:${selectedReadingLabSession._id}`,
                contextLabel: "Reading Lab",
                placeholder: "Ask about this reading…",
                expression: "thinking",
                surface: {
                    kind: "reading_lab",
                    readingLabSessionId: selectedReadingLabSession._id,
                },
                prompts: [
                    { label: "Main idea", message: "What is the main idea of this Reading Lab text?", quickAction: "main_idea" },
                    { label: "Useful vocabulary", message: "Which vocabulary in this text is most useful for me?", quickAction: "vocabulary" },
                    { label: "Explain the grammar", message: "Explain the most useful grammar pattern in this text.", quickAction: "grammar" },
                ],
            };
        }

        if (isReadingLabTab) {
            return {
                scopeKey: "reading-lab-list",
                contextLabel: "Reading Lab",
                placeholder: "Ask about your Reading Lab texts…",
                expression: "neutral",
                surface: {
                    kind: "reading_lab_list",
                    readingLabSessionIds: readingLabSessions.results.slice(0, 5).map((session) => session._id),
                },
                prompts: [
                    { label: "What should I read?", message: "Which of these Reading Lab texts should I read or revisit now, and why?", quickAction: "reading_recommend" },
                    { label: "Pick the shortest", message: "Which visible Reading Lab text is the quickest useful one to finish?", quickAction: "reading_shortest" },
                ],
            };
        }

        if (selectedReading) {
            return {
                scopeKey: `reading:${selectedReading.id}`,
                contextLabel: "Reading",
                placeholder: "Ask about this reading…",
                expression: "thinking",
                surface: {
                    kind: "reading",
                    readingId: selectedReading.id as Id<"digestItems">,
                },
                prompts: [
                    { label: "Main idea", message: "What is the main idea of this Reading?", quickAction: "main_idea" },
                    { label: "Useful vocabulary", message: "Which vocabulary in this Reading is most useful for me?", quickAction: "vocabulary" },
                    { label: "Explain the grammar", message: "Explain the most useful grammar pattern in this Reading.", quickAction: "grammar" },
                ],
            };
        }

        return {
            scopeKey: `reading-list:${activeTab}`,
            contextLabel: "Readings",
            placeholder: "Ask about your readings…",
            expression: "neutral",
            surface: {
                kind: "reading_list",
                filter,
                readingIds: readings.slice(0, 5).map((reading) => reading.id as Id<"digestItems">),
            },
            prompts: [
                { label: "What should I read?", message: "Which of these Readings should I read now, and why?", quickAction: "reading_recommend" },
                { label: "Pick the shortest", message: "Which visible Reading is the quickest useful one to finish?", quickAction: "reading_shortest" },
            ],
        };
    }, [activeTab, filter, isReadingLabTab, readingLabSessions.results, readings, selectedReadingLabSession, selectedReading]);

    useL2Surface(coachExperience);

    useEffect(() => {
        if (!readingDocs) return;
        const nextReadings = readingDocs.map(readingFromDoc);
        setReadings(nextReadings);
    }, [readingDocs]);

    useEffect(() => {
        if (!targetReadingId) return;
        const target = readings.find((reading) => reading.id === targetReadingId);
        if (target) setSelectedReading(target);
    }, [readings, targetReadingId]);

    useEffect(() => {
        if (typeof window === "undefined") return;
        const readingId = new URLSearchParams(window.location.search).get("reading");
        if (!readingId) return;
        setActiveTab('imports');
        setTargetReadingId(readingId);
    }, []);

    useEffect(() => {
        if (!user || !learningProfileId || activityOpened.current || typeof window === "undefined") return;
        const activityId = new URLSearchParams(window.location.search).get("activity") as Id<"masteryMissions"> | null;
        if (!activityId) return;
        activityOpened.current = true;
        void openLearningActivity({ learningProfileId, activityId }).then((launch) => {
            if (launch.kind !== "reading") throw new Error("This activity does not open a reading");
            setLearningActivityId(activityId);
            setTargetReadingId(String(launch.readingId));
        }).catch((error) => {
            console.error("Could not open reading activity", error);
        });
    }, [learningProfileId, openLearningActivity, user]);

    // Handle reading click (open reader)
    const handleReadingClick = (reading: Reading) => {
        setSelectedReading(reading);
    };

    // Close reader and refresh data
    const handleCloseReader = () => {
        setSelectedReading(null);
    };

    return (
        <>
            <div className="relative isolate flex h-[100dvh] flex-col overflow-hidden bg-[linear-gradient(to_bottom,var(--primary-surface),var(--background)_34rem)]">
                <LanguageGlyphBackground />
                {/* Header */}
                <div className={`flex-none z-40 ${APP_HEADER}`}>
                    <div className={`${PAGE_CONTAINER} py-4`}>
                        <div className="mb-4 flex items-start justify-between gap-4">
                            <div>
                                <h1 className="text-2xl font-bold tracking-tight">{READING_CONFIG.featureName}</h1>
                                <p className="text-xs font-medium text-muted-foreground"><AdaptiveText id="feed.subtitle" /></p>
                            </div>
                            <div className="flex items-center gap-2">
                            <LanguageProfileSwitcher />
                            {FEATURES.READING_IMPORT_ENABLED && (
                                <Button size="sm" className="hidden sm:inline-flex" onClick={() => setAddReadingOpen(true)}>
                                    <Plus /> Add reading
                                </Button>
                            )}
                            </div>
                        </div>

                        {/* Tabs */}
                        <div className="flex gap-2 overflow-x-auto pb-1">
                            {TABS.map((tab) => {
                                const isActive = activeTab === tab.id;
                                const Icon = tab.icon;

                                return (
                                    <button
                                        key={tab.id}
                                        onClick={() => setActiveTab(tab.id)}
                                        aria-pressed={isActive}
                                        className={cn(
                                            "flex min-h-10 shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-[color,background-color,border-color] duration-[var(--duration-fast)] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                                            isActive
                                                ? "bg-primary text-primary-foreground"
                                                : "border border-border/60 bg-background/80 text-muted-foreground hover:bg-muted hover:text-foreground"
                                        )}
                                    >
                                        <Icon className="w-4 h-4" />
                                        {tab.label}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>

                {/* Content */}
                <div className="relative z-10 flex-1 overflow-y-auto pb-32">
                    <div className={`${PAGE_CONTAINER} py-6`}>
                        {/* Loading state */}
                        {isLoading ? (
                            <div className="flex items-center justify-center py-20">
                                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                            </div>
                        ) : isEmpty ? (
                            /* Empty state */
                            <motion.div
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                className="flex flex-col items-center justify-center py-20 text-center"
                            >
                                <div className="mb-6 flex size-20 items-center justify-center rounded-2xl border border-border/60 bg-card shadow-sm">
                                    <BookOpen className="w-10 h-10 text-muted-foreground" />
                                </div>
                                <h2 className="text-xl font-semibold mb-2">
                                    <AdaptiveText id={
                                        activeTab === 'today' ? 'feed.emptyTodayTitle' :
                                        activeTab === 'imports' ? 'feed.emptyImportsTitle' :
                                        activeTab === 'reading_lab' ? 'feed.emptyReadingLabTitle' :
                                        activeTab === 'archive' ? 'feed.emptyArchiveTitle' :
                                        'feed.emptyBookmarksTitle'
                                    } />
                                </h2>
                                <p className="text-muted-foreground mb-6 max-w-sm">
                                    <AdaptiveText id={
                                        activeTab === 'today' ? 'feed.emptyTodayBody' :
                                        activeTab === 'imports' ? 'feed.emptyImportsBody' :
                                        activeTab === 'reading_lab' ? 'feed.emptyReadingLabBody' :
                                        activeTab === 'archive' ? 'feed.emptyArchiveBody' :
                                        'feed.emptyBookmarksBody'
                                    } />
                                </p>
                            </motion.div>
                        ) : (
                            /* Content list */
                            <div className="flex flex-col gap-3">
                                <AnimatePresence initial={false}>
                                    {isReadingLabTab
                                        ? readingLabSessions.results.map((session) => (
                                            <ReadingLabSessionCard
                                                key={session._id}
                                                session={session}
                                                onClick={() => setSelectedReadingLabSession(session)}
                                            />
                                        ))
                                        : readings.map((reading) => (
                                            <ReadingCard
                                                key={reading.id}
                                                reading={reading}
                                                onClick={() => handleReadingClick(reading)}
                                                onUnreadStateChange={refreshUnreadCount}
                                                showRestoreAction={activeTab === 'archive'}
                                            />
                                        ))}
                                </AnimatePresence>
                                {isReadingLabTab && (readingLabSessions.status === "CanLoadMore" || readingLabSessions.status === "LoadingMore") && (
                                    <div className="flex justify-center pt-2">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            className="rounded-full"
                                            disabled={readingLabSessions.status === "LoadingMore"}
                                            onClick={() => readingLabSessions.loadMore(20)}
                                        >
                                            {readingLabSessions.status === "LoadingMore" && <Loader2 className="animate-spin" />}
                                            Load more
                                        </Button>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>


            </div>

            {FEATURES.READING_IMPORT_ENABLED && (
                <>
                    <Button
                        size="icon"
                        className="fixed right-4 bottom-[calc(7rem+env(safe-area-inset-bottom))] z-40 h-14 w-14 rounded-full shadow-lg sm:hidden"
                        aria-label="Add reading"
                        onClick={() => setAddReadingOpen(true)}
                    >
                        <Plus className="size-6" />
                    </Button>
                    <ImportReadingDialog
                        open={addReadingOpen}
                        onOpenChange={setAddReadingOpen}
                        trigger={null}
                        onImported={(readingId) => {
                            setActiveTab('imports');
                            setTargetReadingId(readingId);
                            void refreshUnreadCount();
                        }}
                    />
                </>
            )}

            {/* Content Reader Modal */}
            <AnimatePresence>
                {selectedReading && (
                    <ReadingReader
                        reading={selectedReading}
                        learningActivityId={learningActivityId ?? undefined}
                        onClose={handleCloseReader}
                        onUnreadStateChange={refreshUnreadCount}
                        onDiscuss={FEATURES.CONVERSATION_FOCUS_ENABLED && FEATURES.OMNIPRESENT_COACH_AI_ENABLED ? (source, selection) => {
                            const reading = selectedReading;
                            if (!reading) return;
                            const surface: CoachSurfaceRef = {
                                kind: "reading",
                                readingId: reading.id as Id<"digestItems">,
                                ...(selection ? { selectedText: selection.text, contextSentence: selection.context } : {}),
                            };
                            if (source === "reading_selection") {
                                openL2Coach({
                                    surface,
                                    message: "Explain what this selected passage means in this Reading.",
                                    quickAction: "reading_selection_explain",
                                });
                                return;
                            }
                            if (source === "reading_complete") {
                                openL2Coach({
                                    surface,
                                    message: "Help me reflect on the main idea of this Reading.",
                                    quickAction: "reading_reflect",
                                });
                                return;
                            }
                            openL2Coach({ surface });
                        } : undefined}
                    />
                )}
            </AnimatePresence>

            <AnimatePresence>
                {selectedReadingLabSession && (
                    <ReadingLabScreen
                        key={selectedReadingLabSession._id}
                        label={selectedReadingLabSession.title ?? "Reading Lab"}
                        onClose={() => setSelectedReadingLabSession(null)}
                    >
                        <div className={`${PAGE_CONTAINER} py-4 sm:py-6`}>
                            <ReadingLabSessionFlow
                                generalConversationId={selectedReadingLabSession.sessionId}
                                profile={profile}
                                initialSession={selectedReadingLabSession}
                                onExit={() => setSelectedReadingLabSession(null)}
                                onAskAI={({ text, context }) => {
                                    const surface: CoachSurfaceRef = {
                                        kind: "reading_lab",
                                        readingLabSessionId: selectedReadingLabSession._id,
                                        selectedText: text,
                                        contextSentence: context,
                                    };
                                    openL2Coach({
                                        surface,
                                        contextLabel: "Reading Lab",
                                        placeholder: "Ask about this passage…",
                                        message: "Explain what this selected passage means in this Reading Lab text.",
                                        quickAction: "reading_selection_explain",
                                    });
                                }}
                            />
                        </div>
                    </ReadingLabScreen>
                )}
            </AnimatePresence>
        </>
    );
}

function ReadingLabScreen({ label, onClose, children }: { label: string; onClose: () => void; children: React.ReactNode }) {
    useHistoryDismiss(true, onClose);
    return (
        <ScreenOverlay label={label} className="overflow-y-auto">
            {children}
        </ScreenOverlay>
    );
}
