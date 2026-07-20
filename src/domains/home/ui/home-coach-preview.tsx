"use client";

import { useMemo } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { buildHomeBrief } from "@/domains/home/model";
import { LearningActivities, type LearningPlanOverview } from "@/domains/learning-plan/ui/learning-activities";
import { useL2ExpressionSequence } from "@/platform/sensory/l2-face/use-l2-expression-sequence";
import { useCoachAccess } from "@/domains/coach-access/ui/coach-access-provider";
import { CoachAvailabilityCompanion } from "@/domains/coach-access/ui/availability-companion";
import { LANGUAGES, useLanguage } from "@/domains/learning-profile/ui/language-context";

type BriefData = {
  battery: number;
  todayActivity: {
    reviewedTerms: number;
    capturedTerms: number;
    completedPieces: number;
  };
  daysSinceActivity: number | null;
  termCount: number;
  activeVocabulary: number;
  completedPieces: number;
  unreadDelivered: number;
};

export function HomeCoachPreview({ firstName, data, learningPlan }: {
  firstName: string | null;
  data: BriefData;
  learningPlan: LearningPlanOverview;
}) {
  const { availability } = useCoachAccess();
  const { language } = useLanguage();
  const brief = useMemo(() => {
    const now = new Date();
    return buildHomeBrief({
      firstName,
      ...data,
      languageLabel: LANGUAGES[language].label,
      localDateKey: now.toLocaleDateString("en-CA"),
      localDay: now.getDay(),
      localHour: now.getHours(),
    });
  }, [data, firstName, language]);
  const settleExpression = availability?.state === "limited" ? "sleepy" : brief.expression;
  const expression = useL2ExpressionSequence({
    target: "home-coach",
    initialEvent: "home_arrival",
    settleExpression,
  });
  const reduceMotion = useReducedMotion();

  return (
    <motion.section
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className="relative border-b border-border/70 px-1 pb-6 pt-2 sm:px-3 sm:pb-8"
    >
      <div className="relative z-10 grid grid-cols-[minmax(0,1fr)_7rem] items-start gap-4 sm:grid-cols-[minmax(0,1fr)_9rem] sm:gap-8">
        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { transform: "translateY(12px)", opacity: 0 }}
          animate={{ transform: "translateY(0px)", opacity: 1 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="max-w-md"
        >
          <h2 className="text-[clamp(1.55rem,5vw,2.35rem)] font-bold leading-[1.02] tracking-[-0.04em]">
            {brief.headline}
          </h2>
        </motion.div>

        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { transform: "translateY(8px) scale(0.96) rotate(-2deg)", opacity: 0 }}
          animate={{ transform: "translateY(0px) scale(1) rotate(0deg)", opacity: 1 }}
          transition={{ duration: 0.32, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col items-center pt-2"
        >
          <CoachAvailabilityCompanion
            availability={availability}
            expression={expression}
            size="companion"
            placement="home"
          />
        </motion.div>
      </div>
      <motion.div
        initial={reduceMotion ? { opacity: 0 } : { transform: "translateY(8px)", opacity: 0 }}
        animate={{ transform: "translateY(0px)", opacity: 1 }}
        transition={{ duration: 0.26, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 mt-2 w-full"
      >
        <LearningActivities overview={learningPlan} coachAvailable={availability?.state === "available" || availability?.accessMode === "unrestricted"} nextCoachAt={availability?.nextAppointment?.startAt ?? null} />
      </motion.div>
    </motion.section>
  );
}
