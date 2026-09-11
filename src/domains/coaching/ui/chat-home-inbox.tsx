"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Inbox, Newspaper, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AdaptiveText } from "@/domains/learning-profile/ui/adaptive-text";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import { cn } from "@/lib/utils";
import { TriggerMorphDialog } from "@/components/ui/trigger-morph-dialog";
import { DialogTitle } from "@/components/ui/dialog";
import type { DashboardData } from "@/domains/coaching/ui/chat-home-data";

export function HeaderInbox({
    data,
    triggerClassName,
}: {
    data: DashboardData;
    triggerClassName?: string;
}) {
    const { playSound } = useSoundEffects();
    const [open, setOpen] = useState(false);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const countLabel = data.unreadDelivered > 99 ? "99+" : String(data.unreadDelivered);
    const inboxItems = data.inboxItems;
    const trigger = (
        <Button
            ref={triggerRef}
            type="button"
            variant="ghost"
            size="icon"
            className={cn("relative size-10 rounded-full sm:size-12", triggerClassName)}
            aria-label={data.unreadDelivered > 0 ? `Inbox, ${data.unreadDelivered} unread` : "Inbox"}
        >
            <Inbox className="size-5" />
            {data.unreadDelivered > 0 && (
                <span className="absolute right-0.5 top-0.5 grid min-w-4.5 -translate-y-0.5 translate-x-0.5 place-items-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-4 text-destructive-foreground ring-2 ring-background">
                    {countLabel}
                </span>
            )}
        </Button>
    );

    return (
        <TriggerMorphDialog open={open} onOpenChange={setOpen} anchor={triggerRef} trigger={trigger} align="end" className="p-2 sm:w-[min(24rem,calc(100vw-2rem))]">
            <div className="flex items-center justify-between px-2 py-2">
                <DialogTitle className="text-sm font-semibold"><AdaptiveText id="home.inboxTitle" /></DialogTitle>
                <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">{data.unreadDelivered} unread</span>
                    <Button type="button" variant="ghost" size="icon" className="size-8 rounded-full" onClick={() => setOpen(false)}><X className="size-4" /><span className="sr-only">Close inbox</span></Button>
                </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto border-t border-border/60 pt-1">
                {inboxItems.length > 0 ? inboxItems.map((item) => (
                    <Link key={item.id} href="/feed" onClick={() => { setOpen(false); playSound("navigation.forward"); }} className="flex w-full gap-3 rounded-xl px-2 py-3 outline-none transition-colors hover:bg-accent focus-visible:bg-accent">
                        <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-primary/10 text-primary"><Newspaper className="size-4" /></span>
                        <span className="min-w-0"><span className="block truncate text-sm font-semibold">{item.title}</span><span className="mt-0.5 block line-clamp-2 text-xs leading-4 text-muted-foreground">{item.preview}</span></span>
                    </Link>
                )) : <div className="px-2 py-6 text-center text-sm text-muted-foreground"><AdaptiveText id="home.inboxCaughtUp" /></div>}
            </div>
            <div className="border-t border-border/60 pt-1">
                <Link href="/feed" onClick={() => { setOpen(false); playSound("navigation.forward"); }} className="flex w-full items-center justify-between rounded-xl px-2 py-2 text-sm font-medium hover:bg-accent">View all<ArrowRight className="size-4" /></Link>
            </div>
        </TriggerMorphDialog>
    );
}
