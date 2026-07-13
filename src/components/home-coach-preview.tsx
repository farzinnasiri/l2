"use client";

import { useMemo } from "react";
import { L2Face } from "@/components/l2-face/l2-face";
import { buildHomeBrief } from "@/lib/home-brief";
import { MasteryMissions, type MasteryOverview } from "@/components/mastery-missions";
import { useL2ExpressionSequence } from "@/components/l2-face/use-l2-expression-sequence";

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

export function HomeCoachPreview({ firstName, data, mastery }: {
  firstName: string | null;
  data: BriefData;
  mastery: MasteryOverview;
}) {
  const brief = useMemo(() => buildHomeBrief({
    firstName,
    ...data,
    localHour: new Date().getHours(),
  }), [data, firstName]);
  const expression = useL2ExpressionSequence({
    target: "home-coach",
    initialEvent: "home_arrival",
    settleExpression: brief.expression,
  });

  return (
    <section className="relative overflow-hidden border-b border-border/70 px-1 pb-6 pt-2 sm:px-3 sm:pb-8">
      <div className="relative z-10 grid grid-cols-[minmax(0,1fr)_7rem] items-start gap-4 sm:grid-cols-[minmax(0,1fr)_9rem] sm:gap-8">
        <div className="max-w-md">
          <h2 className="text-[clamp(1.55rem,5vw,2.35rem)] font-bold leading-[1.02] tracking-[-0.04em]">
            {brief.headline}
          </h2>
        </div>

        <div className="flex flex-col items-center pt-2">
          <L2Face
            expression={expression}
            size="companion"
          />
        </div>
      </div>
      <div className="relative z-10 mt-2 w-full">
        <MasteryMissions overview={mastery} />
      </div>
    </section>
  );
}
