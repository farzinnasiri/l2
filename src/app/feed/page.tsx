"use client";

import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { BookOpen, Archive, Bookmark, FileText, Loader2, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/domains/identity/ui/auth-context";
import { useContent } from "@/components/content-context";
import { DigestCard } from "@/components/digest/digest-card";
import { ContentReader } from "@/components/digest/content-reader";
import { ContentItem } from "@/types/content";
import { FEED_CONFIG } from "@/constants/feed";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import { contentItemFromDoc } from "@/lib/convex-mappers";
import { APP_HEADER, PAGE_CONTAINER } from "@/constants/ui";
import { AddReadingDialog } from "@/components/digest/add-reading-dialog";
import { FEATURES } from "@/constants/features";
import { Button } from "@/components/ui/button";
import { useStartFocusedChat } from "@/hooks/use-start-focused-chat";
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
    const { refreshUnreadCount } = useContent();
    const { learningProfileId } = useLanguage();
    const { startFocusedChat } = useStartFocusedChat();

    const [activeTab, setActiveTab] = useState<TabId>('today');
    const [items, setItems] = useState<ContentItem[]>([]);
    const [selectedItem, setSelectedItem] = useState<ContentItem | null>(null);
    const [learningActivityId, setLearningActivityId] = useState<Id<"masteryMissions"> | null>(null);
    const [targetDigestId, setTargetDigestId] = useState<string | null>(null);
    const [addReadingOpen, setAddReadingOpen] = useState(false);
    const activityOpened = useRef(false);
    const openLearningActivity = useMutation(api.mastery.openMission);

    useEffect(() => {
        setItems([]);
        setSelectedItem(null);
        setLearningActivityId(null);
        setTargetDigestId(null);
        setAddReadingOpen(false);
    }, [learningProfileId]);

    const filter: 'all' | 'unread' | 'imports' | 'bookmarked' | 'archived' =
        activeTab === 'today' ? 'unread' :
            activeTab === 'imports' ? 'imports' :
            activeTab === 'archive' ? 'archived' :
                activeTab === 'bookmarks' ? 'bookmarked' :
                    'all';
    const digestDocs = useQuery(
        api.digest.list,
        user && learningProfileId ? { learningProfileId, filter } : "skip",
    );

    useEffect(() => {
        if (!digestDocs) return;
        const nextItems = digestDocs.map(contentItemFromDoc);
        setItems(nextItems);
    }, [digestDocs]);

    useEffect(() => {
        if (!targetDigestId) return;
        const target = items.find((item) => item.id === targetDigestId);
        if (target) setSelectedItem(target);
    }, [items, targetDigestId]);

    useEffect(() => {
        if (typeof window === "undefined") return;
        const readingId = new URLSearchParams(window.location.search).get("reading");
        if (!readingId) return;
        setActiveTab('imports');
        setTargetDigestId(readingId);
    }, []);

    useEffect(() => {
        if (!user || !learningProfileId || activityOpened.current || typeof window === "undefined") return;
        const activityId = new URLSearchParams(window.location.search).get("mission") as Id<"masteryMissions"> | null;
        if (!activityId) return;
        activityOpened.current = true;
        void openLearningActivity({ learningProfileId, missionId: activityId }).then((launch) => {
            if (launch.kind !== "digest") throw new Error("This Activity does not open the Digest");
            setLearningActivityId(activityId);
            setTargetDigestId(String(launch.digestItemId));
        }).catch((error) => {
            console.error("Could not open Digest Activity", error);
        });
    }, [learningProfileId, openLearningActivity, user]);

    // Handle item click (open reader)
    const handleItemClick = (item: ContentItem) => {
        setSelectedItem(item);
    };

    // Close reader and refresh data
    const handleCloseReader = () => {
        setSelectedItem(null);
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
                                <h1 className="text-2xl font-bold tracking-tight">{FEED_CONFIG.featureName}</h1>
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
                        {digestDocs === undefined ? (
                            <div className="flex items-center justify-center py-20">
                                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                            </div>
                        ) : items.length === 0 ? (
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
                                    {activeTab === 'today' ? 'No content yet' :
                                        activeTab === 'imports' ? 'No imported readings' :
                                        activeTab === 'archive' ? 'No archived content' :
                                            'No bookmarks'}
                                </h2>
                                <p className="text-muted-foreground mb-6 max-w-sm">
                                    {activeTab === 'today'
                                        ? 'New reading assignments will appear here when they are available.'
                                        : activeTab === 'imports'
                                            ? 'Add photos, paste text, or choose a PDF to create your first reading.'
                                        : activeTab === 'archive'
                                            ? 'Completed content will appear here.'
                                            : 'Bookmark content you want to revisit later.'}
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
                                    {items.map((item) => (
                                        <DigestCard
                                            key={item.id}
                                            item={item}
                                            onClick={() => handleItemClick(item)}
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
                    <AddReadingDialog
                        open={addReadingOpen}
                        onOpenChange={setAddReadingOpen}
                        trigger={null}
                        onImported={(readingId) => {
                            setActiveTab('imports');
                            setTargetDigestId(readingId);
                            void refreshUnreadCount();
                        }}
                    />
                </>
            )}

            {/* Content Reader Modal */}
            <AnimatePresence>
                {selectedItem && (
                    <ContentReader
                        item={selectedItem}
                        learningActivityId={learningActivityId ?? undefined}
                        onClose={handleCloseReader}
                        onUnreadStateChange={refreshUnreadCount}
                        onDiscuss={FEATURES.CONVERSATION_FOCUS_ENABLED ? async (source, selection) => {
                            const item = selectedItem;
                            if (!item) return;
                            const started = await startFocusedChat({
                                kind: "reading",
                                source,
                                readingId: item.id as Id<"digestItems">,
                                ...(selection ? { selectedText: selection.text, contextSentence: selection.context } : {}),
                            });
                            if (started) setSelectedItem(null);
                        } : undefined}
                    />
                )}
            </AnimatePresence>
        </>
    );
}
