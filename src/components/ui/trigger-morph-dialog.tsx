"use client";

import type { ReactElement, ReactNode, RefObject } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { AnimatePresence, motion } from "framer-motion";
import { Dialog, DialogPortal, DialogTrigger } from "@/components/ui/dialog";
import { TriggerMorph } from "@/components/ui/trigger-morph";
import { cn } from "@/lib/utils";

export function TriggerMorphDialog({
  open,
  onOpenChange,
  anchor,
  trigger,
  children,
  className,
  align = "center",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  anchor: RefObject<HTMLElement | null>;
  trigger: ReactElement;
  children: ReactNode;
  className?: string;
  align?: "start" | "center" | "end";
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <AnimatePresence>
        {open && (
          <DialogPortal forceMount>
            <DialogPrimitive.Overlay asChild forceMount>
              <motion.div
                className="fixed inset-0 z-[160] bg-black/[0.13] sm:z-[110]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
              />
            </DialogPrimitive.Overlay>
            <DialogPrimitive.Content
              asChild
              forceMount
              aria-describedby={undefined}
              onCloseAutoFocus={(event) => {
                event.preventDefault();
                anchor.current?.focus();
              }}
            >
              <TriggerMorph
                anchor={anchor}
                anchorPosition={align}
                responsiveSheet
                className={cn(
                  "fixed bottom-0 left-0 z-[161] max-h-[92dvh] w-full overflow-hidden rounded-b-none rounded-t-3xl border-x-0 border-b-0 bg-card text-popover-foreground shadow-xl outline-none [&>div]:flex [&>div]:max-h-[92dvh] [&>div]:flex-col sm:bottom-auto sm:left-auto sm:z-[111] sm:max-h-[calc(100dvh-2.5rem)] sm:w-[min(24rem,calc(100vw-2rem))] sm:rounded-3xl sm:border sm:[&>div]:max-h-[calc(100dvh-2.5rem)]",
                  className,
                )}
              >
                <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-muted-foreground/25 sm:hidden" aria-hidden="true" />
                {children}
              </TriggerMorph>
            </DialogPrimitive.Content>
          </DialogPortal>
        )}
      </AnimatePresence>
    </Dialog>
  );
}
