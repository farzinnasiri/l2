"use client";

import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { buttonVariants } from "@/components/ui/button";
import type { Term } from "@/domains/vocabulary/model";

interface DeleteAlertDialogProps {
    open: boolean;
    setOpen: (open: boolean) => void;
    onConfirm: () => void;
    title?: string;
    description?: string;
    confirmLabel?: string;
}

/**
 * Ordinary Terms are hard-deleted, so deletion is confirmed rather than
 * offered as an undo. Everyday 1000 Terms are archived to keep Journey
 * progress, and the copy says so.
 */
export function termDeletionCopy(term: Pick<Term, "term" | "catalogTrack"> | null) {
    if (term?.catalogTrack === "everyday_1000") {
        return {
            title: `Remove “${term.term}”?`,
            description: "It leaves your Library. Your Everyday 1000 Journey progress is kept.",
            confirmLabel: "Remove",
        };
    }
    return {
        title: term ? `Delete “${term.term}”?` : "Delete this Term?",
        description: "Its meanings, notes and review history are deleted. This can’t be undone.",
        confirmLabel: "Delete",
    };
}

export function DeleteAlertDialog({
    open,
    setOpen,
    onConfirm,
    title = "Delete this Term?",
    description = "Its meanings, notes and review history are deleted. This can’t be undone.",
    confirmLabel = "Delete",
}: DeleteAlertDialogProps) {
    return (
        <AlertDialog open={open} onOpenChange={setOpen}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>{title}</AlertDialogTitle>
                    <AlertDialogDescription>{description}</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                        onClick={() => onConfirm()}
                        className={buttonVariants({ variant: "destructive" })}
                    >
                        {confirmLabel}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
