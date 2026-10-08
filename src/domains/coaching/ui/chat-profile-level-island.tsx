"use client";

import { useRef, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { AnimatePresence, motion } from "framer-motion";
import { TriggerMorph } from "@/components/ui/trigger-morph";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Dialog, DialogPortal, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import type { LearningPlanOverview } from "@/domains/coaching/ui/chat-home-data";
import { initials } from "@/domains/coaching/ui/chat-home-data";
import { proficiencyBand as proficiencyRange } from "@/domains/learning-profile/proficiency";
import styles from "./chat-profile-level-island.module.css";

export function ChatProfileLevelIsland({ imageUrl, name, email, level, triggerClassName }: {
  imageUrl?: string | null;
  name?: string | null;
  email?: string | null;
  level?: LearningPlanOverview["level"];
  triggerClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const current = level?.currentLevel ?? 1;

  return <Dialog open={open} onOpenChange={setOpen}>
    <button ref={trigger} type="button" className={cn(styles.trigger, triggerClassName)} onClick={() => setOpen(true)} aria-expanded={open} aria-label={`Your profile${level ? `. Current level ${proficiencyRange(current)}` : ""}`}>
      <Avatar className={styles.triggerAvatar}>
        <AvatarImage src={imageUrl ?? undefined} alt={name || "User avatar"} />
        <AvatarFallback>{initials(name, email)}</AvatarFallback>
      </Avatar>
    </button>
    <AnimatePresence>
      {open && <DialogPortal forceMount>
        <DialogPrimitive.Overlay asChild forceMount><motion.div className={styles.overlay} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} /></DialogPrimitive.Overlay>
        <DialogPrimitive.Content asChild forceMount aria-describedby={undefined} onCloseAutoFocus={event => { event.preventDefault(); trigger.current?.focus(); }}>
          <TriggerMorph
            anchor={trigger}
            narrow
            className={styles.panel}
            persistentContent={<>
              <DialogTitle className="sr-only">Your language progress</DialogTitle>
              <DialogPrimitive.Close className={styles.avatarClose} aria-label="Close profile progress">
                <Avatar className={styles.triggerAvatar}><AvatarImage src={imageUrl ?? undefined} alt="" /><AvatarFallback>{initials(name, email)}</AvatarFallback></Avatar>
              </DialogPrimitive.Close>
            </>}
          >
            <div className={styles.railSurface}>
              {level && <div className={styles.levelFlow} aria-label={`Language level ${proficiencyRange(current)}, ${level.readiness} percent toward the next level`}>
                <div className={styles.levelPoint} data-current><span>Current</span><strong>{proficiencyRange(current)}</strong></div>
                <div className={styles.progressStep}>
                  <div className={styles.progressTrack}><span style={{ height: `${level.readiness}%` }} /></div>
                  <strong>{level.readiness}%</strong>
                </div>
                <div className={styles.levelPoint}><span>{level.isMaxLevel ? "Highest" : "Next"}</span><strong>{proficiencyRange(level.nextLevel)}</strong></div>
              </div>}
            </div>
          </TriggerMorph>
        </DialogPrimitive.Content>
      </DialogPortal>}
    </AnimatePresence>
  </Dialog>;
}
