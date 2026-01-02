"use client";

import React, { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { BookPlus, X, Loader2, Check, Sparkles } from "lucide-react";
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
    position,
    onClose,
    onTermSaved
}: TextSelectionPopoverProps) {
    const { user } = useAuth();
    const { language, getCollectionName } = useLanguage();

    // Two-step flow: start collapsed, expand on tap
    const [isExpanded, setIsExpanded] = useState(false);

    const [meaning, setMeaning] = useState<ContextAwareMeaning | null>(null);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState(false);
    const [error, setError] = useState<string | null>(null);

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

    // Calculate position for the collapsed pill (small, near selection)
    const getPillPosition = () => {
        const pillWidth = 140;
        const padding = 12;

        let x = position.x - pillWidth / 2;
        let y = position.y - 48; // Above selection

        // Keep within horizontal bounds
        if (x < padding) x = padding;
        if (x + pillWidth > window.innerWidth - padding) {
            x = window.innerWidth - pillWidth - padding;
        }

        // If not enough space above, show below
        if (y < padding) {
            y = position.y + 24;
        }

        return { x, y };
    };

    // Calculate position for expanded popover
    const getExpandedPosition = () => {
        const popoverWidth = 320;
        const popoverHeight = 200;
        const padding = 16;

        let x = position.x - popoverWidth / 2;
        let y = position.y - popoverHeight - 12; // Above selection

        // Keep within horizontal bounds
        if (x < padding) x = padding;
        if (x + popoverWidth > window.innerWidth - padding) {
            x = window.innerWidth - popoverWidth - padding;
        }

        // If not enough space above, show below
        if (y < padding) {
            y = position.y + 24;
        }

        return { x, y };
    };

    const pillPosition = getPillPosition();
    const expandedPosition = getExpandedPosition();

    // Handle expand action
    const handleExpand = () => {
        setIsExpanded(true);
    };

    return (
        <>
            {/* Backdrop - only for expanded state */}
            {isExpanded && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 z-[100]"
                    onClick={onClose}
                />
            )}

            <AnimatePresence mode="wait">
                {!isExpanded ? (
                    /* Collapsed Pill - non-blocking */
                    <motion.button
                        key="pill"
                        initial={{ opacity: 0, scale: 0.8, y: 5 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.8, y: 5 }}
                        transition={{ type: "spring", stiffness: 500, damping: 30 }}
                        onClick={handleExpand}
                        style={{
                            position: "fixed",
                            left: pillPosition.x,
                            top: pillPosition.y,
                            zIndex: 101,
                        }}
                        className={cn(
                            "flex items-center gap-2 px-4 py-2.5",
                            "rounded-full border border-border/50",
                            "bg-card/95 backdrop-blur-xl shadow-xl",
                            "text-sm font-medium",
                            "hover:bg-muted/80 transition-colors",
                            "active:scale-95"
                        )}
                    >
                        <BookPlus className="w-4 h-4 text-primary" />
                        <span>Add Term</span>
                    </motion.button>
                ) : (
                    /* Expanded Popover - full translation UI */
                    <motion.div
                        key="expanded"
                        initial={{ opacity: 0, scale: 0.9, y: 10 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9, y: 10 }}
                        transition={{ type: "spring", stiffness: 400, damping: 25 }}
                        style={{
                            position: "fixed",
                            left: expandedPosition.x,
                            top: expandedPosition.y,
                            zIndex: 101,
                        }}
                        className={cn(
                            "w-80 max-w-[calc(100vw-32px)]",
                            "rounded-2xl border border-border/50",
                            "bg-card/95 backdrop-blur-xl shadow-2xl",
                            "overflow-hidden"
                        )}
                    >
                        {/* Header */}
                        <div className="flex items-center justify-between px-4 py-3 border-b border-border/50 bg-muted/30">
                            <div className="flex items-center gap-2">
                                <Sparkles className="w-4 h-4 text-primary" />
                                <span className="font-semibold text-sm truncate max-w-[200px]">
                                    {selectedText}
                                </span>
                            </div>
                            <button
                                onClick={onClose}
                                className="p-1.5 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        {/* Content */}
                        <div className="p-4">
                            {loading && (
                                <div className="flex items-center justify-center py-6">
                                    <Loader2 className="w-6 h-6 animate-spin text-primary" />
                                </div>
                            )}

                            {error && (
                                <div className="text-center py-4">
                                    <p className="text-sm text-destructive">{error}</p>
                                    <button
                                        onClick={onClose}
                                        className="mt-2 text-sm text-muted-foreground hover:text-foreground"
                                    >
                                        Close
                                    </button>
                                </div>
                            )}

                            {meaning && !loading && (
                                <div className="space-y-3">
                                    {/* Translation */}
                                    <div>
                                        <p className="text-lg font-medium">{meaning.translation}</p>
                                        <p className="text-xs text-muted-foreground mt-0.5">
                                            {meaning.grammaticalContext}
                                        </p>
                                    </div>

                                    {/* Context */}
                                    <div className="p-3 rounded-xl bg-muted/50">
                                        <p className="text-sm text-muted-foreground italic line-clamp-2">
                                            &ldquo;{contextSentence}&rdquo;
                                        </p>
                                        <p className="text-xs text-muted-foreground/70 mt-1.5">
                                            → {meaning.contextTranslation}
                                        </p>
                                    </div>

                                    {/* Save button */}
                                    <button
                                        onClick={handleSave}
                                        disabled={saving || saved || !user}
                                        className={cn(
                                            "w-full py-2.5 px-4 rounded-xl",
                                            "flex items-center justify-center gap-2",
                                            "text-sm font-medium transition-all",
                                            saved
                                                ? "bg-green-500/10 text-green-600 dark:text-green-400"
                                                : "bg-primary text-primary-foreground hover:bg-primary/90",
                                            (saving || !user) && "opacity-50 cursor-not-allowed"
                                        )}
                                    >
                                        {saving ? (
                                            <>
                                                <Loader2 className="w-4 h-4 animate-spin" />
                                                Saving...
                                            </>
                                        ) : saved ? (
                                            <>
                                                <Check className="w-4 h-4" />
                                                Saved!
                                            </>
                                        ) : (
                                            <>
                                                <BookPlus className="w-4 h-4" />
                                                Save to Library
                                            </>
                                        )}
                                    </button>
                                </div>
                            )}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </>
    );
}
