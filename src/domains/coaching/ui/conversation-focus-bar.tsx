"use client";

import { BookOpen, MessageCircle, X } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import type { ConversationFocusPreview } from "@/domains/coaching/model-focus";
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";

export function ConversationFocusBar({ focus, onChange, onRemove, onOpenReading, busy }: {
  focus: ConversationFocusPreview;
  onChange: () => void;
  onRemove: () => void;
  onOpenReading?: () => void;
  busy?: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const labels = focus.kind === "terms" ? focus.terms.map((term) => term.term) : [];
  const title = focus.kind === "terms"
    ? labels.length === 1
      ? labels[0]
      : `${labels.slice(0, 2).join(" · ")}${labels.length > 2 ? ` +${labels.length - 2}` : ""}`
    : focus.hasPassage
      ? `Passage from ${focus.title}`
      : focus.title;

  return (
    <motion.div
      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduceMotion ? 0.1 : 0.18, ease: MOTION_EASE_OUT }}
      className="mb-2 flex items-center gap-2 px-1"
    >
      <button
        type="button"
        onClick={focus.kind === "reading" ? onOpenReading : onChange}
        disabled={busy}
        className="inline-flex h-9 min-w-0 max-w-full items-center gap-2 rounded-full border border-border bg-card px-3 text-sm font-medium shadow-[0_3px_10px_#1118270b] transition-[color,transform] duration-[var(--duration-press)] hover:text-primary active:scale-[0.98] disabled:opacity-50"
      >
        {focus.kind === "terms" ? <MessageCircle className="size-3.5 shrink-0 text-primary" /> : <BookOpen className="size-3.5 shrink-0 text-primary" />}
        <span className="truncate">{title}</span>
      </button>
      <button
        type="button"
        onClick={onRemove}
        disabled={busy}
        className="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
        aria-label="Remove from this talk"
      >
        <X className="size-4" />
      </button>
    </motion.div>
  );
}
