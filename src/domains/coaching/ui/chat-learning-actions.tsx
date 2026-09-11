"use client";

import { useState } from "react";
import Link from "next/link";
import { Dumbbell, Headphones, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { QuickCaptureLauncher } from "@/domains/vocabulary/ui/quick-capture-launcher";
import { OutsideL2Activity } from "@/domains/learning-plan/ui/outside-l2-activity";
import { LANGUAGES, useLanguage } from "@/domains/learning-profile/ui/language-context";
import { localDateContext } from "@/platform/local-date";
import type { DashboardData } from "@/domains/coaching/ui/chat-home-data";
import styles from "./chat-welcome.module.css";

export function ChatLearningActions({ data }: { data: DashboardData | null | undefined }) {
  const { learningProfileId, language } = useLanguage();
  const [dateContext] = useState(localDateContext);
  return <nav className={styles.learningActions} aria-label="Learning tools">
    <QuickCaptureLauncher trigger={<Button variant="ghost" className={styles.learningAction}><Plus className="size-4" />Capture</Button>} />
    {data && learningProfileId ? <OutsideL2Activity summary={data.learningPlan.outsideL2} context={{ learningProfileId, ...dateContext, languageLabel: LANGUAGES[language].label }} trigger={<Button variant="ghost" className={styles.learningAction}><Headphones className="size-4" />Add time</Button>} /> : <Button variant="ghost" className={styles.learningAction} disabled><Headphones className="size-4" />Add time</Button>}
    <Button variant="ghost" className={styles.learningAction} asChild><Link href="/practice"><Dumbbell className="size-4" />Practice words</Link></Button>
  </nav>;
}
