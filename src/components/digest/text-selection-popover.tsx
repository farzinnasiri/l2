"use client";

import React, { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Bookmark, X, Loader2, Check, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { getTermMeaning } from "@/app/actions";
import { useLanguage, LANGUAGES } from "@/components/language-context";
import { useAuth } from "@/components/auth-context";
import { db } from "@/lib/firebase";
import { collection, addDoc, serverTimestamp, query, where, limit, getDocs, updateDoc, doc, arrayUnion } from "firebase/firestore";
import { toast } from "sonner";
import { ContextAwareMeaning } from "@/lib/gemini";

interface TextSelectionPopoverProps {
    selectedText: string;
    contextSentence: string;
    position: { x: number; y: number };
    onClose: () => void;
    onTermSaved?: () => void;
}

export function TextSelectionPopover({
    selectedText,
    contextSentence,
    onClose,
    onTermSaved
}: TextSelectionPopoverProps) {
    const { user } = useAuth();
    const { language, getCollectionName } = useLanguage();

    // Two-step flow: start collapsed (trigger button), expand to bottom sheet
    const [isExpanded, setIsExpanded] = useState(false);
    // Closing state to allow exit animation to complete
    const [isClosing, setIsClosing] = useState(false);

    const [meaning, setMeaning] = useState<ContextAwareMeaning | null>(null);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Handle close with animation
    const handleClose = useCallback(() => {
        setIsClosing(true);
        // Wait for exit animation to complete before actually closing
        setTimeout(() => {
            onClose();
        }, 300);
    }, [onClose]);

    // Fetch meaning only when expanded
    useEffect(() => {
        if (!isExpanded) return;

        const fetchMeaning = async () => {
            try {
                setLoading(true);
                setError(null);
                const result = await getTermMeaning(
                    selectedText,
                    contextSentence,
                    LANGUAGES[language].label
                );
                setMeaning(result);
            } catch (err) {
                console.error("Failed to get meaning:", err);
                setError("Failed to get meaning");
            } finally {
                setLoading(false);
            }
        };

        fetchMeaning();
    }, [isExpanded, selectedText, contextSentence, language]);

    // Handle save to library
    const handleSave = useCallback(async () => {
        if (!user?.uid || !meaning) return;

        setSaving(true);
        try {
            const newMeaning = {
                translation: meaning.translation,
                grammaticalContext: meaning.grammaticalContext,
                contextPhrase: contextSentence,
                contextTranslation: meaning.contextTranslation
            };

            const termsRef = collection(db, "users", user.uid, getCollectionName());

            // Check if term already exists (check both exact and lowercase)
            const variants = [selectedText, selectedText.toLowerCase()];
            const uniqueVariants = Array.from(new Set(variants));

            const existingQuery = query(
                termsRef,
                where("term", "in", uniqueVariants),
                limit(1)
            );
            const existingDocs = await getDocs(existingQuery);

            if (!existingDocs.empty) {
                // Term exists - update it by adding new meaning
                const existingDoc = existingDocs.docs[0];
                const existingData = existingDoc.data();

                // Check if this exact meaning already exists (avoid duplicates)
                const existingMeanings = existingData.meanings || [];
                const isDuplicate = existingMeanings.some(
                    (m: { contextPhrase?: string }) => m.contextPhrase === contextSentence
                );

                if (isDuplicate) {
                    toast.info("This context already saved for this term");
                } else {
                    // Add new meaning to existing term
                    await updateDoc(doc(db, "users", user.uid, getCollectionName(), existingDoc.id), {
                        meanings: arrayUnion(newMeaning),
                        updatedAt: serverTimestamp()
                    });
                    toast.success("New meaning added to existing term!");
                }
            } else {
                // Term doesn't exist - create new
                await addDoc(termsRef, {
                    uid: user.uid,
                    term: selectedText,
                    meanings: [newMeaning],
                    notes: "",
                    status: 0,
                    reviewCount: 0,
                    lastReviewedAt: null,
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp(),
                });
                toast.success("Term saved to library!");
            }

            setSaved(true);
            onTermSaved?.();

            // Close after brief delay to show success
            setTimeout(() => {
                onClose();
            }, 800);
        } catch (err) {
            console.error("Failed to save term:", err);
            toast.error("Failed to save term");
        } finally {
            setSaving(false);
        }
    }, [user?.uid, meaning, selectedText, contextSentence, getCollectionName, onClose, onTermSaved]);

    // Handle escape key
    useEffect(() => {
        const handleEscape = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                onClose();
            }
        };
        window.addEventListener("keydown", handleEscape);
        return () => window.removeEventListener("keydown", handleEscape);
    }, [onClose]);

    // Handle expand action
    const handleExpand = () => {
        setIsExpanded(true);
    };

    // Use portal to render at document root (escape parent stacking context)
    if (typeof document === "undefined") return null;

    return createPortal(
        <>
            <AnimatePresence mode="wait">
                {!isExpanded ? (
                    /* Collapsed: Explain trigger button - centered floating pill */
                    <motion.button
                        key="trigger"
                        initial={{ opacity: 0, scale: 0.9, y: 10 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9, y: 10 }}
                        transition={{ type: "spring", stiffness: 500, damping: 30 }}
                        onClick={handleExpand}
                        className={cn(
                            "fixed bottom-[25%] left-1/2 -translate-x-1/2 z-[200]",
                            "flex items-center gap-2 px-5 py-3",
                            "rounded-full border border-border/50",
                            "bg-card/95 backdrop-blur-xl shadow-2xl",
                            "text-sm font-medium",
                            "hover:bg-muted/80 transition-colors",
                            "active:scale-95"
                        )}
                    >
                        <Search className="w-4 h-4 text-primary" />
                        <span>Explain</span>
                    </motion.button>
                ) : (
                    /* Expanded: Bottom Sheet */
                    <>
                        {/* Backdrop */}
                        <motion.div
                            key="backdrop"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: isClosing ? 0 : 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.2 }}
                            className="fixed inset-0 z-[200] bg-black/30"
                            onClick={handleClose}
                        />

                        {/* Bottom Sheet with drag-to-dismiss */}
                        <motion.div
                            key="sheet"
                            initial={{ y: "100%" }}
                            animate={{ y: isClosing ? "100%" : 0 }}
                            exit={{ y: "100%" }}
                            transition={{ type: "spring", stiffness: 400, damping: 35 }}
                            drag="y"
                            dragConstraints={{ top: 0, bottom: 0 }}
                            dragElastic={{ top: 0, bottom: 0.5 }}
                            onDragEnd={(_, info) => {
                                // Close if dragged down more than 80px or with velocity
                                if (info.offset.y > 80 || info.velocity.y > 300) {
                                    handleClose();
                                }
                            }}
                            className={cn(
                                "fixed bottom-0 inset-x-0 z-[210]",
                                "bg-card backdrop-blur-xl",
                                "border-t border-border/50",
                                "rounded-t-3xl shadow-2xl",
                                // Safe area for iPhone home bar
                                "pb-[env(safe-area-inset-bottom)]",
                                // Desktop: centered with max-width
                                "md:inset-x-auto md:left-1/2 md:-translate-x-1/2 md:max-w-md md:rounded-t-2xl",
                                // Touch action for drag
                                "touch-none"
                            )}
                        >
                            {/* Handle bar (drag affordance) */}
                            <div className="flex justify-center pt-3 pb-1 cursor-grab active:cursor-grabbing">
                                <div className="w-10 h-1 rounded-full bg-muted-foreground/30" />
                            </div>

                            {/* Header */}
                            <div className="flex items-center justify-between px-5 py-3 border-b border-border/30">
                                <div className="flex items-center gap-2 min-w-0">
                                    <Search className="w-4 h-4 text-primary shrink-0" />
                                    <span className="font-semibold text-base truncate">
                                        {selectedText}
                                    </span>
                                </div>
                                <button
                                    onClick={handleClose}
                                    className="p-2 -mr-1 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            {/* Content */}
                            <div className="px-5 py-4 max-h-[40vh] overflow-y-auto">
                                {loading && (
                                    <div className="flex items-center justify-center py-8">
                                        <Loader2 className="w-6 h-6 animate-spin text-primary" />
                                    </div>
                                )}

                                {error && (
                                    <div className="text-center py-6">
                                        <p className="text-sm text-destructive">{error}</p>
                                        <button
                                            onClick={onClose}
                                            className="mt-3 text-sm text-muted-foreground hover:text-foreground"
                                        >
                                            Close
                                        </button>
                                    </div>
                                )}

                                {meaning && !loading && (
                                    <div className="space-y-4">
                                        {/* Translation */}
                                        <div>
                                            <p className="text-xl font-semibold">{meaning.translation}</p>
                                            <p className="text-sm text-muted-foreground mt-1">
                                                {meaning.grammaticalContext}
                                            </p>
                                        </div>

                                        {/* Context */}
                                        <div className="p-4 rounded-2xl bg-muted/40">
                                            <p className="text-sm text-muted-foreground italic line-clamp-3">
                                                &ldquo;{contextSentence}&rdquo;
                                            </p>
                                            <p className="text-xs text-muted-foreground/70 mt-2">
                                                → {meaning.contextTranslation}
                                            </p>
                                        </div>

                                        {/* Save button */}
                                        <button
                                            onClick={handleSave}
                                            disabled={saving || saved || !user}
                                            className={cn(
                                                "w-full py-3.5 px-5 rounded-2xl",
                                                "flex items-center justify-center gap-2.5",
                                                "text-base font-medium transition-all",
                                                saved
                                                    ? "bg-green-500/10 text-green-600 dark:text-green-400"
                                                    : "bg-primary text-primary-foreground hover:bg-primary/90",
                                                (saving || !user) && "opacity-50 cursor-not-allowed"
                                            )}
                                        >
                                            {saving ? (
                                                <>
                                                    <Loader2 className="w-5 h-5 animate-spin" />
                                                    Saving...
                                                </>
                                            ) : saved ? (
                                                <>
                                                    <Check className="w-5 h-5" />
                                                    Saved!
                                                </>
                                            ) : (
                                                <>
                                                    <Bookmark className="w-5 h-5" />
                                                    Save to Library
                                                </>
                                            )}
                                        </button>
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    </>
                )}
            </AnimatePresence>
        </>,
        document.body
    );
}
