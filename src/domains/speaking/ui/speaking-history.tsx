"use client";

import { motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CaptionBlock } from "@/domains/speaking/model";

export function SpeakingHistory({
  status,
  blocks,
  conclusion,
  onExit,
}: {
  status: string;
  blocks: CaptionBlock[];
  conclusion?: string;
  onExit: () => void;
}) {
  return (
    <motion.main
      data-speaking-experience="history"
      className="fixed inset-0 z-[90] overflow-hidden bg-background px-5 pb-[calc(8rem+env(safe-area-inset-bottom))] pt-28 sm:pt-36"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <section className="mx-auto flex h-full min-h-0 w-full max-w-2xl flex-col">
        <header className="flex shrink-0 items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold">Speaking transcript</h1>
            <p className="mt-1 text-sm text-muted-foreground">{status}</p>
          </div>
          <Button aria-label="Back to Chat" variant="outline" className="min-h-10 shrink-0 rounded-full" onClick={onExit}>
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span aria-hidden="true" className="hidden sm:inline">Back to Chat</span>
            <span aria-hidden="true" className="sm:hidden">Back</span>
          </Button>
        </header>

        <div
          data-speaking-history-scroll
          className="mt-6 min-h-0 max-h-[min(62dvh,38rem)] overflow-y-auto overscroll-contain pr-2 [scrollbar-gutter:stable] [-webkit-overflow-scrolling:touch]"
        >
          <div className="space-y-4 pb-10">
            {blocks.map((block) => (
              <div key={block.id} className="grid grid-cols-[2.5rem_1fr] gap-3 text-sm leading-6 sm:text-base">
                <span className="font-semibold text-muted-foreground">
                  {block.speaker === "l2" ? "L2" : "You"}
                </span>
                <span className="whitespace-pre-wrap">{block.text}</span>
              </div>
            ))}
            {conclusion && <section className="border-t pt-4">
              <h2 className="text-sm font-semibold">Conversation recap</h2>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{conclusion}</p>
            </section>}
          </div>
        </div>
      </section>
    </motion.main>
  );
}
