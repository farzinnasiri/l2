"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Plus, Type } from "lucide-react";
import { AddTermModal } from "@/components/add-term-modal";
import { AddReadingDialog } from "@/components/digest/add-reading-dialog";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { useSoundEffects } from "@/components/sound-effects-provider";

export function QuickCaptureLauncher({ uid }: { uid: string }) {
    const router = useRouter();
    const { playSound } = useSoundEffects();
    const [chooserOpen, setChooserOpen] = useState(false);
    const [termOpen, setTermOpen] = useState(false);
    const [readingOpen, setReadingOpen] = useState(false);

    const choose = (kind: "term" | "reading") => {
        playSound("ui.tap");
        setChooserOpen(false);
        if (kind === "term") setTermOpen(true);
        else setReadingOpen(true);
    };

    return (
        <>
            <Dialog open={chooserOpen} onOpenChange={setChooserOpen}>
                <DialogTrigger asChild>
                    <Button
                        size="icon"
                        className="h-14 w-14 rounded-full shadow-lg"
                        aria-label="Capture a term or reading"
                        onClick={() => playSound("ui.tap")}
                    >
                        <Plus className="h-6 w-6" />
                    </Button>
                </DialogTrigger>
                <DialogContent className="top-auto bottom-0 left-0 w-full max-w-none translate-x-0 translate-y-0 rounded-b-none rounded-t-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:p-6">
                    <DialogHeader className="pr-8 text-left">
                        <DialogTitle>What do you want to capture?</DialogTitle>
                        <DialogDescription>Add something you want to learn or read.</DialogDescription>
                    </DialogHeader>
                    <div className="grid grid-cols-2 gap-3 pt-2">
                        <button
                            type="button"
                            onClick={() => choose("term")}
                            className="flex min-h-32 flex-col items-center justify-center gap-3 rounded-2xl border border-border/70 bg-card px-4 py-5 text-center transition-colors hover:bg-muted active:scale-[0.98]"
                        >
                            <span className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                                <Type className="size-6" />
                            </span>
                            <span>
                                <span className="block font-semibold">Capture term</span>
                                <span className="mt-1 block text-xs text-muted-foreground">A word or phrase</span>
                            </span>
                        </button>
                        <button
                            type="button"
                            onClick={() => choose("reading")}
                            className="flex min-h-32 flex-col items-center justify-center gap-3 rounded-2xl border border-border/70 bg-card px-4 py-5 text-center transition-colors hover:bg-muted active:scale-[0.98]"
                        >
                            <span className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                                <BookOpen className="size-6" />
                            </span>
                            <span>
                                <span className="block font-semibold">Add reading</span>
                                <span className="mt-1 block text-xs text-muted-foreground">Photos, text, or PDF</span>
                            </span>
                        </button>
                    </div>
                </DialogContent>
            </Dialog>

            <AddTermModal
                uid={uid}
                open={termOpen}
                onOpenChange={setTermOpen}
                trigger={null}
            />
            <AddReadingDialog
                open={readingOpen}
                onOpenChange={setReadingOpen}
                trigger={null}
                onImported={(readingId) => router.push(`/feed?reading=${readingId}`)}
            />
        </>
    );
}
