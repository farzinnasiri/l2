"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { BookOpen, Archive, Bookmark, Plus, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/components/auth-context";
import { useContent } from "@/components/content-context";
import { DigestCard } from "@/components/digest/digest-card";
import { StaleContentPrompt } from "@/components/digest/stale-content-prompt";
import { ContentReader } from "@/components/digest/content-reader";
import { ContentItem } from "@/types/content";
import { FEED_CONFIG } from "@/constants/feed";
import { Button } from "@/components/ui/button";
import { getDigestItems, generateAndSaveDailyContent, getContentItem } from "@/lib/content-service";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { UserProfile } from "@/types/user";
import { toast } from "sonner";

type TabId = 'today' | 'archive' | 'bookmarks';

const TABS: { id: TabId; label: string; icon: typeof BookOpen }[] = [
    { id: 'today', label: 'Today', icon: BookOpen },
    { id: 'archive', label: 'Archive', icon: Archive },
    { id: 'bookmarks', label: 'Bookmarks', icon: Bookmark },
];

export default function FeedPage() {
    const { user } = useAuth();
    const { refreshItems, refreshUnreadCount, hasStale, canGenerate, generationBlockReason } = useContent();

    const [activeTab, setActiveTab] = useState<TabId>('today');
    const [items, setItems] = useState<ContentItem[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isGenerating, setIsGenerating] = useState(false);
    const [selectedItem, setSelectedItem] = useState<ContentItem | null>(null);

    // Fetch items based on active tab
    useEffect(() => {
        const fetchItems = async () => {
            if (!user?.uid) return;

            setIsLoading(true);
            try {
                let filter: 'all' | 'unread' | 'bookmarked' | 'archived';
                switch (activeTab) {
                    case 'today':
                        filter = 'unread';
                        break;
                    case 'archive':
                        filter = 'archived';
                        break;
                    case 'bookmarks':
                        filter = 'bookmarked';
                        break;
                    default:
                        filter = 'all';
                }

                const data = await getDigestItems(user.uid, filter);
                setItems(data);
            } catch (error) {
                console.error("Failed to fetch items:", error);
            } finally {
                setIsLoading(false);
            }
        };

        fetchItems();
    }, [user?.uid, activeTab]);

    // Refresh on mount
    useEffect(() => {
        refreshItems();
    }, [refreshItems]);

    // Generate content handler
    const handleGenerate = async (force: boolean = false) => {
        if (!user?.uid) return;

        setIsGenerating(true);
        try {
            // Fetch user profile
            const userDoc = await getDoc(doc(db, "users", user.uid));
            if (!userDoc.exists()) {
                toast.error("Profile not found. Complete onboarding first.");
                return;
            }

            const profile = userDoc.data() as UserProfile;
            const result = await generateAndSaveDailyContent(user.uid, profile, force);

            if (result.success) {
                toast.success(`Generated ${result.itemIds.length} new content items!`);
                // Refresh the list
                const data = await getDigestItems(user.uid, 'unread');
                setItems(data);
                refreshUnreadCount();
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
        if (selectedItem && user?.uid) {
            // Refetch the item to get updated data
            const updated = await getContentItem(user.uid, selectedItem.id);
            if (updated) {
                setItems(prev => prev.map(i => i.id === updated.id ? updated : i));
            }
        }
        setSelectedItem(null);
        refreshUnreadCount();
    };

    // Refresh list after actions
    const handleItemUpdate = async () => {
        if (!user?.uid) return;

        const filter = activeTab === 'today' ? 'unread' : activeTab === 'archive' ? 'archived' : 'bookmarked';
        const data = await getDigestItems(user.uid, filter);
        setItems(data);
        refreshUnreadCount();
    };

    return (
        <>
            <div className="min-h-screen bg-background pb-32">
                {/* Header */}
                <div className="sticky top-0 z-40 bg-background/80 backdrop-blur-lg border-b border-border/50">
                    <div className="max-w-2xl mx-auto px-4 py-4">
                        <div className="flex items-center justify-between mb-4">
                            <h1 className="text-2xl font-bold">{FEED_CONFIG.featureName}</h1>

                            {/* Generate button in header */}
                            {activeTab === 'today' && (
                                <Button
                                    onClick={() => handleGenerate(true)}
                                    disabled={isGenerating}
                                    size="sm"
                                    variant="outline"
                                    className="rounded-full"
                                >
                                    {isGenerating ? (
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                    ) : (
                                        <>
                                            <Plus className="w-4 h-4 mr-1" />
                                            Generate
                                        </>
                                    )}
                                </Button>
                            )}
                        </div>

                        {/* Tabs */}
                        <div className="flex gap-2">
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
                <div className="max-w-2xl mx-auto px-4 py-6">
                    {/* Stale content prompt */}
                    {activeTab === 'today' && hasStale && (
                        <StaleContentPrompt
                            onContinue={() => { }}
                            onGenerateNew={() => handleGenerate(true)}
                            isGenerating={isGenerating}
                        />
                    )}

                    {/* Loading state */}
                    {isLoading ? (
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
                            <AnimatePresence mode="popLayout">
                                {items.map((item) => (
                                    <DigestCard
                                        key={item.id}
                                        item={item}
                                        onClick={() => handleItemClick(item)}
                                        onUpdate={handleItemUpdate}
                                    />
                                ))}
                            </AnimatePresence>
                        </motion.div>
                    )}
                </div>

                {/* Generate FAB (when content exists) */}
                {activeTab === 'today' && !isLoading && items.length > 0 && canGenerate && (
                    <motion.div
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        className="fixed bottom-24 right-6"
                    >
                        <Button
                            onClick={() => handleGenerate()}
                            disabled={isGenerating}
                            size="icon"
                            className="w-14 h-14 rounded-full shadow-lg"
                        >
                            {isGenerating ? (
                                <Loader2 className="w-6 h-6 animate-spin" />
                            ) : (
                                <Plus className="w-6 h-6" />
                            )}
                        </Button>
                    </motion.div>
                )}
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

