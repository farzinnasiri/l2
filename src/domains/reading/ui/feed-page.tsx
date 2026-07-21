"use client";

import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { BookOpen, Archive, Bookmark, FileText, Loader2, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/domains/identity/ui/auth-context";
import { useReadingNavigation } from "@/domains/reading/ui/reading-context";
import { ReadingCard } from "@/domains/reading/ui/reading-card";
import { ReadingReader } from "@/domains/reading/ui/reader";
import type { Reading } from "@/domains/reading/model";
import { READING_CONFIG } from "@/domains/reading/config";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import { readingFromDoc } from "@/domains/reading/client/projections";
import { APP_HEADER, PAGE_CONTAINER } from "@/constants/ui";
import { ImportReadingDialog } from "@/domains/reading/ui/import-reading-dialog";
import { FEATURES } from "@/constants/features";
import { Button } from "@/components/ui/button";
import { useStartFocusedConversation } from "@/domains/coaching/client/use-start-focused-conversation";
import { useLanguage } from "@/domains/learning-profile/ui/language-context";
import { LanguageProfileSwitcher } from "@/domains/learning-profile/ui/language-profile-switcher";
import { LanguageGlyphBackground } from "@/components/language-glyph-background";

type TabId = 'today' | 'imports' | 'archive' | 'bookmarks';

const TABS: { id: TabId; label: string; icon: typeof BookOpen }[] = [
    { id: 'today', label: 'Today', icon: BookOpen },
    { id: 'imports', label: 'My Reads', icon: FileText },
    { id: 'archive', label: 'Archive', icon: Archive },
    { id: 'bookmarks', label: 'Bookmarks', icon: Bookmark },
];

export default function FeedPage() {
    const { user } = useAuth();
    const { refreshUnreadCount } = useReadingNavigation();
    const { learningProfileId } = useLanguage();
    const { startFocusedConversation } = useStartFocusedConversation();

    const [activeTab, setActiveTab] = useState<TabId>('today');
    const [readings, setReadings] = useState<Reading[]>([]);
    const [selectedReading, setSelectedReading] = useState<Reading | null>(null);
    const [learningActivityId, setLearningActivityId] = useState<Id<"masteryMissions"> | null>(null);
    const [targetReadingId, setTargetReadingId] = useState<string | null>(null);
    const [addReadingOpen, setAddReadingOpen] = useState(false);
    const activityOpened = useRef(false);
    const openLearningActivity = useMutation(api.domains.learning_plan.interface.openActivity);

    useEffect(() => {
        setReadings([]);
        setSelectedReading(null);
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
        user && learningProfileId ? { learningProfileId, filter } : "skip",
    );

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
                                <p className="text-xs font-medium text-muted-foreground">Your daily and imported readings</p>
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
                                        className={cn(
                                            "flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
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
                        {readingDocs === undefined ? (
                            <div className="flex items-center justify-center py-20">
                                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                            </div>
                        ) : readings.length === 0 ? (
                            /* Empty state */
                            <motion.div
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="flex flex-col items-center justify-center py-20 text-center"
                            >
                                <div className="mb-6 flex size-20 items-center justify-center rounded-2xl border border-border/60 bg-card shadow-sm">
                                    <BookOpen className="w-10 h-10 text-muted-foreground" />
                                </div>
                                <h2 className="text-xl font-semibold mb-2">
                                    {activeTab === 'today' ? 'No readings yet' :
                                        activeTab === 'imports' ? 'No imported readings' :
                                        activeTab === 'archive' ? 'No archived readings' :
                                            'No bookmarks'}
                                </h2>
                                <p className="text-muted-foreground mb-6 max-w-sm">
                                    {activeTab === 'today'
                                        ? 'New reading assignments will appear here when they are available.'
                                        : activeTab === 'imports'
                                            ? 'Add photos, paste text, or choose a PDF to create your first reading.'
                                        : activeTab === 'archive'
                                            ? 'Completed content will appear here.'
                                            : 'Bookmark readings you want to revisit later.'}
                                </p>
                            </motion.div>
                        ) : (
                            /* Content list */
                            <motion.div
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                className="space-y-4"
                            >
                                <AnimatePresence>
                                    {readings.map((reading) => (
                                        <ReadingCard
                                            key={reading.id}
                                            reading={reading}
                                            onClick={() => handleReadingClick(reading)}
                                            onUnreadStateChange={refreshUnreadCount}
                                        />
                                    ))}
                                </AnimatePresence>
                            </motion.div>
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
                        onDiscuss={FEATURES.CONVERSATION_FOCUS_ENABLED ? async (source, selection) => {
                            const reading = selectedReading;
                            if (!reading) return;
                            const started = await startFocusedConversation({
                                kind: "reading",
                                source,
                                readingId: reading.id as Id<"digestItems">,
                                ...(selection ? { selectedText: selection.text, contextSentence: selection.context } : {}),
                            });
                            if (started) setSelectedReading(null);
                        } : undefined}
                    />
                )}
            </AnimatePresence>
        </>
    );
}
