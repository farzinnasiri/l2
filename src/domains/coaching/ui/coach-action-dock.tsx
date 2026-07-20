"use client";

import { AnimatePresence, motion } from "framer-motion";
import { X, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type CoachActionDockItem<T extends string> = {
  id: T;
  label: string;
  icon?: LucideIcon;
};

export function CoachActionDock<T extends string>({
  open,
  disabled,
  actions,
  closedIcon: ClosedIcon,
  openLabel,
  closedLabel,
  onToggle,
  onAction,
}: {
  open: boolean;
  disabled: boolean;
  actions: readonly CoachActionDockItem<T>[];
  closedIcon: LucideIcon;
  openLabel: string;
  closedLabel: string;
  onToggle: () => void;
  onAction: (action: T) => void;
}) {
  return (
    <motion.div layout className="mb-2 flex justify-start overflow-visible pl-1" transition={{ type: "spring", stiffness: 420, damping: 36 }}>
      <motion.div
        layout
        className="flex max-w-full items-center gap-1.5 overflow-x-auto overflow-y-visible py-1 pr-4 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        transition={{ type: "spring", stiffness: 420, damping: 36 }}
      >
        <motion.button
          layout
          type="button"
          onClick={onToggle}
          disabled={disabled}
          aria-label={open ? openLabel : closedLabel}
          className={cn(
            "grid size-8 shrink-0 place-items-center rounded-full border shadow-sm backdrop-blur-xl transition-colors will-change-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
            open ? "border-primary bg-primary text-primary-foreground" : "border-border/70 bg-background/90 text-primary hover:bg-primary-soft",
            disabled && "cursor-not-allowed opacity-50",
          )}
        >
          {open ? <X className="size-4" strokeWidth={2} /> : <ClosedIcon className="size-4" strokeWidth={2} />}
        </motion.button>

        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              key="coach-quick-actions"
              layout
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -6 }}
              transition={{ type: "spring", stiffness: 420, damping: 38 }}
              className="origin-left overflow-visible"
            >
              <div className="flex items-center gap-1.5">
                {actions.map((action, index) => {
                  const Icon = action.icon;
                  return (
                    <motion.button
                      key={action.id}
                      layout
                      type="button"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 3 }}
                      transition={{ type: "spring", stiffness: 500, damping: 34, delay: index * 0.025 }}
                      onClick={() => onAction(action.id)}
                      disabled={disabled}
                      className={cn(
                        "inline-flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-border/70 bg-background/90 px-2.5 text-[11px] font-semibold text-muted-foreground shadow-sm backdrop-blur-xl transition-colors",
                        "hover:border-primary/30 hover:bg-primary-soft hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 active:scale-[0.98]",
                        disabled && "cursor-not-allowed opacity-50",
                      )}
                    >
                      {Icon && <Icon className="size-3.5" strokeWidth={2} />}
                      {action.label}
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
}
