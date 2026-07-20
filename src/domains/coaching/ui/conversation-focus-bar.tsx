"use client";

import { BookOpen, MessageCircle, Pencil, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion, useReducedMotion } from "framer-motion";
import type { ConversationFocusPreview } from "@/domains/coaching/model-focus";

export function ConversationFocusBar({ focus, onChange, onRemove, onOpenReading, busy }: {
  focus: ConversationFocusPreview;
  onChange: () => void;
  onRemove: () => void;
  onOpenReading?: () => void;
  busy?: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const labels = focus.kind === "terms" ? focus.terms.map((term) => term.term) : [];
  return (
    <motion.div initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduceMotion ? 0.1 : 0.18, ease: [0.22, 1, 0.36, 1] }} className="mb-2 flex min-h-11 items-center gap-2 border-b border-border/60 px-2 py-2">
      <div className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
        {focus.kind === "terms" ? <MessageCircle className="size-4" /> : <BookOpen className="size-4" />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Talking about</p>
        {focus.kind === "terms" ? (
          <p className="truncate text-sm font-medium">
            {labels.slice(0, 3).join(" · ")}{labels.length > 3 ? ` +${labels.length - 3}` : ""}
          </p>
        ) : (
          <button type="button" className="max-w-full truncate text-left text-sm font-medium transition-[color,transform] duration-[var(--duration-press)] hover:text-primary active:scale-[0.97]" onClick={onOpenReading}>
            {focus.hasPassage ? `Passage from ${focus.title}` : focus.title}
          </button>
        )}
      </div>
      <Button type="button" variant="ghost" size="icon" className="size-8 rounded-full" onClick={onChange} disabled={busy}>
        <Pencil className="size-3.5" /><span className="sr-only">Change conversation focus</span>
      </Button>
      <Button type="button" variant="ghost" size="icon" className="size-8 rounded-full" onClick={onRemove} disabled={busy}>
        <X className="size-4" /><span className="sr-only">Remove conversation focus</span>
      </Button>
    </motion.div>
  );
}
