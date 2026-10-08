"use client";

import { useRef, useState, type CSSProperties } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { AnimatePresence, motion } from "framer-motion";
import { TriggerMorph } from "@/components/ui/trigger-morph";
import { BatteryCharging, X } from "lucide-react";
import { Dialog, DialogPortal, DialogTitle } from "@/components/ui/dialog";
import type { DashboardData } from "@/domains/coaching/ui/chat-home-data";
import { Heatmap } from "@/domains/learning-plan/ui/learning-progress-details";
import { selectConsistencyMessage } from "@/domains/coaching/chat-home-model";
import { LanguageBatteryBar } from "@/domains/learning-plan/ui/language-battery";
import { AdaptiveText } from "@/domains/learning-profile/ui/adaptive-text";
import { cn } from "@/lib/utils";
import styles from "./chat-consistency-island.module.css";

function batteryColor(value: number) {
  if (value < 65) return "#e88900";
  if (value < 85) return "#24a36a";
  return "var(--primary)";
}

export function ChatConsistencyIsland({ data, triggerClassName, menuLabel }: { data: DashboardData | null | undefined; triggerClassName?: string; menuLabel?: string }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const battery = Math.round(data?.learningPlan.languageBattery ?? 0);
  const activeDays = data?.learningPlan.heatmap.slice(-7).filter(value => value > 0).length ?? 0;
  const message = data ? selectConsistencyMessage({
    activeDaysThisWeek: activeDays,
    battery,
    daysSinceActivity: data.daysSinceActivity,
  }) : null;
  const tone = { "--battery-color": data ? batteryColor(battery) : "var(--muted-foreground)" } as CSSProperties;

  return <Dialog open={open} onOpenChange={setOpen}>
    <button
      ref={trigger}
      className={cn(styles.trigger, menuLabel && styles.menuTrigger, triggerClassName)}
      style={tone}
      onClick={() => setOpen(true)}
      aria-expanded={open}
      aria-label={data ? `Language battery ${battery} percent. Open consistency history.` : "Loading language battery"}
    >
      <span className={styles.triggerSurface} />
      <span className={styles.triggerContent}>
        <span className={styles.battery} aria-hidden="true"><span style={{ width: `${battery}%` }} /><i /></span>
        {(menuLabel || data) && <span>{menuLabel ? `${menuLabel}${data ? ` · ${battery}%` : ""}` : `${battery}%`}</span>}
      </span>
    </button>

    <AnimatePresence>{open && <DialogPortal forceMount>
      <DialogPrimitive.Overlay asChild forceMount>
        <motion.div className={styles.overlay} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
      </DialogPrimitive.Overlay>
      <DialogPrimitive.Content asChild forceMount aria-describedby={undefined} onCloseAutoFocus={event => { event.preventDefault(); trigger.current?.focus(); }}>
        <TriggerMorph anchor={trigger} responsiveSheet className={styles.panel} style={tone}>
          <div className={styles.panelContent}>
            <div className={styles.heading}>
              <div className={styles.title}>
                <BatteryCharging className="size-5" />
                <div><DialogTitle><AdaptiveText id="consistency.title" /></DialogTitle><p>{message ?? "Loading your consistency…"}</p></div>
              </div>
              {data && <div className={styles.value}><strong>{battery}%</strong><span><AdaptiveText id="consistency.battery" /></span></div>}
              <DialogPrimitive.Close className={styles.close} aria-label="Close consistency history"><X size={18} /></DialogPrimitive.Close>
            </div>
            {data && <div className={styles.body}>
              <LanguageBatteryBar value={battery} className="h-1.5" />
              <div className={styles.heatmap}><Heatmap data={data.learningPlan.heatmap} /></div>
              <p className={styles.caption}><AdaptiveText id="consistency.historyCaption" /></p>
            </div>}
          </div>
        </TriggerMorph>
      </DialogPrimitive.Content>
    </DialogPortal>}</AnimatePresence>
  </Dialog>;
}
