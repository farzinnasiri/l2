"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { Key, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";

export function ConversationDockSurface({
  children,
  ariaLabel,
  className,
  active = true,
}: {
  children: ReactNode;
  ariaLabel?: string;
  className?: string;
  active?: boolean;
}) {
  return (
    <div
      role={active ? "group" : undefined}
      aria-label={active ? ariaLabel : undefined}
      className={cn(
        active && "relative rounded-[30px] border border-primary/20 bg-background/95 shadow-[0_14px_42px_-30px_rgba(0,0,0,0.65)] backdrop-blur-2xl",
        active && "transition-[border-color,box-shadow] duration-[var(--duration-ui)] ease-[var(--ease-out-quint)] focus-within:border-primary/30",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function ConversationDockPanel({
  open,
  children,
  className,
  contentKey,
  rootClassName,
}: {
  open: boolean;
  children: ReactNode;
  className?: string;
  contentKey?: Key;
  rootClassName?: string;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <div
      aria-hidden={!open}
      inert={!open}
      className={cn(
        "grid transition-[grid-template-rows] ease-[var(--ease-out-quint)]",
        reduceMotion ? "duration-0" : open ? "duration-[280ms]" : "duration-200",
        open ? "grid-rows-[1fr]" : "pointer-events-none grid-rows-[0fr]",
        rootClassName,
      )}
    >
      <div className="min-h-0 overflow-hidden">
        <AnimatePresence initial={false} mode="wait">
          {open && (
            <motion.div
              key={contentKey}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: "translateY(5px)", filter: "blur(2px)" }}
              animate={{ opacity: 1, transform: "translateY(0px)", filter: "blur(0px)" }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: "translateY(-3px)", filter: "blur(1px)" }}
              transition={{ duration: reduceMotion ? 0.08 : 0.18, ease: MOTION_EASE_OUT }}
            >
              <ConversationDockViewport className={className}>
                {children}
              </ConversationDockViewport>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export function ConversationDockViewport({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      data-conversation-dock-viewport
      className={cn(
        "max-h-[min(42dvh,22rem)] overflow-y-auto overscroll-contain px-3 pb-3 pt-3 [scrollbar-gutter:stable] sm:px-4",
        className,
      )}
    >
      {children}
    </div>
  );
}
