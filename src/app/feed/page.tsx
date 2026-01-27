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
import { getDigestItems, generateContentStreaming, getContentItem } from "@/lib/content-service";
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
    const { refreshItems, refreshUnreadCount, hasStale, canGenerate, generationBlockReason, acknowledgeStale } = useContent();
    const { getCollectionName } = useLanguage();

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
        refreshItems(); // Keep canGenerate/hasStale in sync on tab switch
    }, [user?.uid, activeTab, refreshItems]);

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

        setIsGenerating(true);
        try {
            // Fetch user profile
            const userDoc = await getDoc(doc(db, "users", user.uid));
            if (!userDoc.exists()) {
                toast.error("Profile not found. Complete onboarding first.");
                return;
            }

            const profile = userDoc.data() as UserProfile;

            // Use streaming generation - items appear one by one
            const result = await generateContentStreaming(
                user.uid,
                profile,
                (newItem) => {
                    // Add each item to the list as it arrives
                    setItems(prev => [newItem, ...prev]);
                },
                getCollectionName(), // Collection name for vocabulary seeding
                force
            );

            if (result.success) {
                toast.success(`Generated ${result.totalGenerated} new content items!`);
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
        if (selectedItem && user?.uid) {
            // Refetch the item to get updated data
            const updated = await getContentItem(user.uid, selectedItem.id);
            if (updated) {
                setItems(prev => prev.map(i => i.id === updated.id ? updated : i));
            }
        }
        setSelectedItem(null);
        refreshItems();  // Updates canGenerate, generationBlockReason, and unreadCount
    };

    // Refresh list after actions
    const handleItemUpdate = async () => {
        if (!user?.uid) return;

        const filter = activeTab === 'today' ? 'unread' : activeTab === 'archive' ? 'archived' : 'bookmarked';
        const data = await getDigestItems(user.uid, filter);
        setItems(data);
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

