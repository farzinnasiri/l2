"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { BookOpen, Archive, Bookmark, Plus, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/components/auth-context";
import { useContent } from "@/components/content-context";
import { useLanguage } from "@/components/language-context";
import { DigestCard } from "@/components/digest/digest-card";
import { StaleContentPrompt } from "@/components/digest/stale-content-prompt";
import { ContentReader } from "@/components/digest/content-reader";
import { ContentItem } from "@/types/content";
import { FEED_CONFIG } from "@/constants/feed";
import { Button } from "@/components/ui/button";
import { generateFeedContentAction } from "@/app/feed/actions";
import { toast } from "sonner";
import { useOnboarding } from "@/components/onboarding-provider";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { contentItemFromDoc } from "@/lib/convex-mappers";

type TabId = 'today' | 'archive' | 'bookmarks';

const TABS: { id: TabId; label: string; icon: typeof BookOpen }[] = [
    { id: 'today', label: 'Today', icon: BookOpen },
    { id: 'archive', label: 'Archive', icon: Archive },
    { id: 'bookmarks', label: 'Bookmarks', icon: Bookmark },
];

export default function FeedPage() {
    const { user } = useAuth();
    const { refreshItems, hasStale, canGenerate, generationBlockReason, acknowledgeStale } = useContent();
    const { getCollectionName } = useLanguage();
    const { profile } = useOnboarding();

    const [activeTab, setActiveTab] = useState<TabId>('today');
    const [items, setItems] = useState<ContentItem[]>([]);
    const [isGenerating, setIsGenerating] = useState(false);
    const [selectedItem, setSelectedItem] = useState<ContentItem | null>(null);

    const filter: 'all' | 'unread' | 'bookmarked' | 'archived' =
        activeTab === 'today' ? 'unread' :
            activeTab === 'archive' ? 'archived' :
                activeTab === 'bookmarks' ? 'bookmarked' :
                    'all';
    const digestDocs = useQuery(api.digest.list, user ? { filter } : "skip");
    const saveGenerated = useMutation(api.digest.saveGenerated);
    const incrementLog = useMutation(api.digest.incrementLog);

    useEffect(() => {
        if (!digestDocs) return;
        setItems(digestDocs.map(contentItemFromDoc));
        refreshItems();
    }, [digestDocs, refreshItems]);

    // Refresh on mount
    useEffect(() => {
        refreshItems();
    }, [refreshItems]);

    // Generate content handler - streaming version
    const handleGenerate = async (force: boolean = false) => {
        if (!user?.uid) return;

        // Check policy first - show warning toast if blocked
        if (!force && !canGenerate && generationBlockReason) {
            toast.warning(generationBlockReason);
            return;
        }
        if (!profile) {
            toast.error("Profile not found. Complete onboarding first.");
            return;
        }

        setIsGenerating(true);
        try {
            const result = await generateFeedContentAction(
                user.uid,
                profile,
                getCollectionName(),
                force,
            );

            const savedItems = await Promise.all(
                result.items.map(async (input) => {
                    const saved = await saveGenerated(input);
                    return saved ? contentItemFromDoc(saved) : null;
                })
            );
            const newItems = savedItems.filter((item): item is ContentItem => item !== null);
            if (newItems.length > 0) {
                setItems(prev => [...newItems, ...prev]);
            }
            if (result.generatedForDate && newItems.length > 0) {
                await incrementLog({ date: result.generatedForDate, generatedBy: newItems.length });
            }

            if (result.success) {
                toast.success(`Generated ${newItems.length} new content items!`);
                refreshItems();  // Updates hasStale, canGenerate, and unreadCount
            } else {
                toast.error(result.error || "Failed to generate content");
            }
        } catch (error) {
            console.error("Generation error:", error);
            toast.error("Failed to generate content");
        } finally {
            setIsGenerating(false);
        }
    };

    // Handle item click (open reader)
    const handleItemClick = (item: ContentItem) => {
        setSelectedItem(item);
    };

    // Close reader and refresh data
    const handleCloseReader = async () => {
        setSelectedItem(null);
        refreshItems();  // Updates canGenerate, generationBlockReason, and unreadCount
    };

    // Refresh list after actions
    const handleItemUpdate = async () => {
        refreshItems();  // Updates canGenerate, generationBlockReason, and unreadCount
    };

    return (
        <>
            <div className="h-[100dvh] bg-background flex flex-col overflow-hidden">
                {/* Header */}
                <div className="flex-none z-40 bg-background/80 backdrop-blur-lg border-b border-border/50">
                    <div className="max-w-2xl mx-auto px-4 py-4">
                        <h1 className="text-2xl font-bold mb-4">{FEED_CONFIG.featureName}</h1>

                        {/* Tabs */}
                        <div className="flex justify-center gap-2">
                            {TABS.map((tab) => {
                                const isActive = activeTab === tab.id;
                                const Icon = tab.icon;

                                return (
                                    <button
                                        key={tab.id}
                                        onClick={() => setActiveTab(tab.id)}
                                        className={cn(
                                            "flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all",
                                            isActive
                                                ? "bg-primary text-primary-foreground"
                                                : "bg-muted hover:bg-muted/80 text-muted-foreground"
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
                <div className="flex-1 overflow-y-auto pb-32">
                    <div className="max-w-2xl mx-auto px-4 py-6">
                        {/* Stale content prompt - only show if user CAN generate */}
                        {activeTab === 'today' && hasStale && canGenerate && (
                            <StaleContentPrompt
                                onDismiss={acknowledgeStale}
                                onGenerateNew={() => handleGenerate(true)}
                                isGenerating={isGenerating}
                            />
                        )}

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
                                <div className="w-20 h-20 rounded-full bg-muted/50 flex items-center justify-center mb-6">
                                    <BookOpen className="w-10 h-10 text-muted-foreground" />
                                </div>
                                <h2 className="text-xl font-semibold mb-2">
                                    {activeTab === 'today' ? 'No content yet' :
                                        activeTab === 'archive' ? 'No archived content' :
                                            'No bookmarks'}
                                </h2>
                                <p className="text-muted-foreground mb-6 max-w-sm">
                                    {activeTab === 'today'
                                        ? 'Generate fresh content tailored to your learning goals.'
                                        : activeTab === 'archive'
                                            ? 'Completed content will appear here.'
                                            : 'Bookmark content you want to revisit later.'}
                                </p>

                                {activeTab === 'today' && canGenerate && (
                                    <Button
                                        onClick={() => handleGenerate()}
                                        disabled={isGenerating}
                                        size="lg"
                                        className="rounded-full"
                                    >
                                        {isGenerating ? (
                                            <>
                                                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                                Generating...
                                            </>
                                        ) : (
                                            <>
                                                <Plus className="w-4 h-4 mr-2" />
                                                Generate Content
                                            </>
                                        )}
                                    </Button>
                                )}

                                {activeTab === 'today' && !canGenerate && generationBlockReason && (
                                    <p className="text-sm text-muted-foreground italic">
                                        {generationBlockReason}
                                    </p>
                                )}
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
                                            onUpdate={handleItemUpdate}
                                        />
                                    ))}
                                </AnimatePresence>

                                {/* Generate button at end of list */}
                                {activeTab === 'today' && (
                                    <motion.div
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.2 }}
                                        className="mt-6 flex flex-col items-center gap-2"
                                    >
                                        <Button
                                            onClick={() => handleGenerate()}
                                            disabled={isGenerating}
                                            size="lg"
                                            variant="outline"
                                            className="w-full max-w-md"
                                        >
                                            {isGenerating ? (
                                                <>
                                                    <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                                                    Generating Fresh Content...
                                                </>
                                            ) : (
                                                <>
                                                    <Plus className="w-5 h-5 mr-2" />
                                                    Generate Fresh Content
                                                </>
                                            )}
                                        </Button>
                                    </motion.div>
                                )}
                            </motion.div>
                        )}
                    </div>
                </div>


            </div>

            {/* Content Reader Modal */}
            <AnimatePresence>
                {selectedItem && (
                    <ContentReader
                        item={selectedItem}
                        onClose={handleCloseReader}
                        onUpdate={handleItemUpdate}
                    />
                )}
            </AnimatePresence>
        </>
    );
}
