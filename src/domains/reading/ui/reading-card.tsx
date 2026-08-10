"use client";

import React from "react";
import { motion } from "framer-motion";
import { ArchiveRestore, Bookmark, BookmarkCheck, Check, Clock, ExternalLink, Pencil, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Reading } from "@/domains/reading/model";
import { useAuth } from "@/domains/identity/ui/auth-context";
import { useMutation } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { Id } from "../../../../convex/_generated/dataModel";
import { ICON_BUTTON, SURFACE_CARD } from "@/constants/ui";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { useSoundEffects } from "@/platform/sensory/sound-effects";

interface ReadingCardProps {
    reading: Reading;
    onClick: () => void;
    onUnreadStateChange: () => Promise<void>;
    showRestoreAction?: boolean;
}

export function ReadingCard({ reading, onClick, onUnreadStateChange, showRestoreAction = false }: ReadingCardProps) {
    const { playSound } = useSoundEffects();
    const { user } = useAuth();
    const [isDeleting, setIsDeleting] = React.useState(false);
    const [isRestoring, setIsRestoring] = React.useState(false);
    const [isEditingTitle, setIsEditingTitle] = React.useState(false);
    const [isSavingTitle, setIsSavingTitle] = React.useState(false);
    const [draftTitle, setDraftTitle] = React.useState(reading.title);
    const toggleBookmark = useMutation(api.domains.reading.interface.toggleBookmark);
    const softDelete = useMutation(api.domains.reading.interface.softDelete);
    const restoreFromArchive = useMutation(api.domains.reading.interface.restoreFromArchive);
    const updateTitle = useMutation(api.domains.reading.interface.updateTitle);

    React.useEffect(() => setDraftTitle(reading.title), [reading.title]);
    const mediumLabel = reading.medium?.startsWith("story_")
        ? `story ${reading.medium.replace("story_", "")}`
        : reading.origin === "imported"
            ? reading.importKind === "images" ? "photos" : reading.importKind ?? "imported"
        : reading.medium?.replace(/_/g, " ");

    // Format read time
    const readTimeMinutes = Math.max(1, Math.ceil(reading.estimatedReadTime / 60));

    // Determine status styling
    const isNew = reading.status === 'unread' && reading.readProgress === 0;
    const isInProgress = reading.status === 'in_progress' || (reading.status === 'unread' && reading.readProgress > 0);
    const isComplete = reading.status === 'complete';

    const handleBookmark = async (e: React.MouseEvent) => {
        e.stopPropagation();
        if (!user?.uid) return;

        await toggleBookmark({ id: reading.id as Id<"digestItems"> });
        playSound("interaction.toggle");
    };

    const handleDelete = async (e: React.MouseEvent) => {
        e.stopPropagation();
        if (!user?.uid) return;

        setIsDeleting(true);
        await softDelete({ id: reading.id as Id<"digestItems"> });
        await onUnreadStateChange();
        playSound("notification.success");
    };

    const handleRestore = async (e: React.MouseEvent) => {
        e.stopPropagation();
        if (!user?.uid || isRestoring) return;

        setIsRestoring(true);
        try {
            await restoreFromArchive({ id: reading.id as Id<"digestItems"> });
            await onUnreadStateChange();
            playSound("interaction.confirm");
        } catch {
            setIsRestoring(false);
            playSound("notification.error");
            toast.error("Couldn’t restore this reading.");
        }
    };

    const handleOpenKeyDown = (e: React.KeyboardEvent) => {
        if (isEditingTitle) return;
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            playSound("navigation.forward");
            onClick();
        }
    };

    const cancelTitleEdit = (e?: React.SyntheticEvent) => {
        e?.stopPropagation();
        setDraftTitle(reading.title);
        setIsEditingTitle(false);
    };

    const saveTitle = async (e?: React.SyntheticEvent) => {
        e?.stopPropagation();
        const title = draftTitle.trim();
        if (!title || title === reading.title || isSavingTitle) {
            if (title === reading.title) setIsEditingTitle(false);
            return;
        }
        setIsSavingTitle(true);
        try {
            await updateTitle({ id: reading.id as Id<"digestItems">, title });
            setIsEditingTitle(false);
            playSound("interaction.confirm");
        } catch {
            playSound("notification.error");
            toast.error("Couldn’t rename this reading.");
        } finally {
            setIsSavingTitle(false);
        }
    };

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, x: -100 }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.99 }}
            onClick={() => {
                playSound("navigation.forward");
                onClick();
            }}
            onKeyDown={handleOpenKeyDown}
            role="button"
            tabIndex={0}
            aria-label={`Open ${reading.title}`}
            className={cn(
                SURFACE_CARD,
                "relative cursor-pointer p-4 transition-all hover:border-border hover:bg-card/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                isDeleting && "opacity-50 pointer-events-none"
            )}
        >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 mb-3">
                <div className="flex-1 min-w-0">
                    {isEditingTitle ? (
                        <div className="flex items-center gap-1.5" onClick={(event) => event.stopPropagation()}>
                            <Input
                                autoFocus
                                value={draftTitle}
                                maxLength={160}
                                onChange={(event) => setDraftTitle(event.target.value)}
                                onKeyDown={(event) => {
                                    if (event.key === "Enter") void saveTitle(event);
                                    if (event.key === "Escape") cancelTitleEdit(event);
                                }}
                                className="h-9 text-base font-semibold"
                                aria-label="Reading title"
                            />
                            <button type="button" className={ICON_BUTTON} onClick={(event) => void saveTitle(event)} aria-label="Save title" disabled={isSavingTitle}>
                                <Check className="size-4" />
                            </button>
                            <button type="button" className={ICON_BUTTON} onClick={cancelTitleEdit} aria-label="Cancel title editing">
                                <X className="size-4" />
                            </button>
                        </div>
                    ) : (
                        <div className="flex min-w-0 items-center gap-1.5">
                            <h3 className="truncate text-lg font-semibold">{reading.title}</h3>
                            <button
                                type="button"
                                className="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                                onClick={(event) => {
                                    event.stopPropagation();
                                    setIsEditingTitle(true);
                                }}
                                aria-label={`Rename ${reading.title}`}
                            >
                                <Pencil className="size-3.5" />
                            </button>
                        </div>
                    )}
                    {/* Hook - English primer explaining the social move */}
                    {reading.hook && (
                        <p className="text-sm text-muted-foreground/80 mt-1 line-clamp-2">
                            💡 {reading.hook}
                        </p>
                    )}
                    <div className="flex items-center flex-wrap gap-x-2 gap-y-1.5 text-sm text-muted-foreground mt-1.5">
                        {/* Medium badge */}
                        {reading.medium && (
                            <>
                                <span className="px-1.5 py-0.5 text-[10px] font-medium rounded bg-muted text-muted-foreground uppercase tracking-tight whitespace-nowrap">
                                    {mediumLabel}
                                </span>
                                <span className="text-muted-foreground/50">•</span>
                            </>
                        )}
                        <span className="flex items-center gap-1.5 whitespace-nowrap">
                            <Clock className="w-3.5 h-3.5" />
                            <span>{readTimeMinutes} min</span>
                        </span>
                        {reading.sources && reading.sources.length > 0 && (
                            <>
                                <span className="text-muted-foreground/50">•</span>
                                <span className="flex items-center gap-1.5 whitespace-nowrap">
                                    <ExternalLink className="h-3.5 w-3.5" />
                                    <span>{reading.sources[0].publisher || "source"}</span>
                                </span>
                            </>
                        )}
                    </div>
                </div>

                {/* Bookmark button */}
                <button
                    onClick={handleBookmark}
                    aria-label={reading.isBookmarked ? `Remove ${reading.title} from bookmarks` : `Bookmark ${reading.title}`}
                    className={cn(
                        ICON_BUTTON,
                        reading.isBookmarked
                            ? "text-amber-500 bg-amber-500/10"
                            : "text-muted-foreground hover:text-foreground hover:bg-muted"
                    )}
                >
                    {reading.isBookmarked ? (
                        <BookmarkCheck className="w-5 h-5" />
                    ) : (
                        <Bookmark className="w-5 h-5" />
                    )}
                </button>
            </div>

            {/* Progress bar */}
            <div className="relative h-1.5 rounded-full bg-muted overflow-hidden">
                <motion.div
                    className={cn(
                        "absolute inset-y-0 left-0 rounded-full",
                        isComplete ? "bg-green-500" : "bg-primary"
                    )}
                    initial={{ width: 0 }}
                    animate={{ width: `${reading.readProgress}%` }}
                    transition={{ duration: 0.3 }}
                />
            </div>

            {/* Status indicator */}
            <div className="flex items-center justify-between mt-3">
                <div className="flex items-center gap-2">
                    {isNew && (
                        <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-primary/10 text-primary">
                            NEW
                        </span>
                    )}
                    {isInProgress && (
                        <span className="text-xs text-muted-foreground">
                            {reading.readProgress}% complete
                        </span>
                    )}
                    {isComplete && (
                        <span className="text-xs text-green-600 dark:text-green-400 font-medium">
                            ✓ Completed
                        </span>
                    )}
                </div>

                <div className="flex items-center gap-1">
                    {showRestoreAction && (
                        <button
                            onClick={handleRestore}
                            disabled={isRestoring}
                            aria-label={`Restore ${reading.title} and reset reading progress`}
                            className={`${ICON_BUTTON} text-muted-foreground hover:bg-primary/10 hover:text-primary disabled:opacity-50`}
                        >
                            <ArchiveRestore className="w-4 h-4" />
                        </button>
                    )}
                    <button
                        onClick={handleDelete}
                        aria-label={`Delete ${reading.title}`}
                        className={`${ICON_BUTTON} text-muted-foreground hover:bg-red-500/10 hover:text-red-500`}
                    >
                        <Trash2 className="w-4 h-4" />
                    </button>
                </div>
            </div>
        </motion.div>
    );
}
