"use client";

import { firstName, type DashboardData } from "@/domains/coaching/ui/chat-home-data";
import { LevelJourneySummary } from "@/domains/learning-plan/ui/learning-progress-details";
import { LANGUAGES, useLanguage } from "@/domains/learning-profile/ui/language-context";
import {
  PlanWithL2,
  type PlanningCommitmentRequest,
} from "@/domains/learning-plan/ui/plan-with-l2";
import { EverydayJourneyCard } from "@/domains/vocabulary/ui/everyday-journey-card";
import { FEATURES } from "@/constants/features";
import styles from "./chat-welcome.module.css";
import { ScheduleReviewSurface } from "@/domains/coach-access/ui/schedule-review-experience";
import { useOnboarding } from "@/domains/learning-profile/ui/onboarding-provider";
import type { Id } from "../../../../convex/_generated/dataModel";
import { useAuth } from "@/domains/identity/ui/auth-context";

export function ChatLearningProgress({
  data,
  planningLaunchRequest,
  onPlanningLaunchHandled,
  onPlanStatusChange,
  commitmentRequest,
  onCommitmentRequestHandled,
  showScheduleReview = true,
  onScheduleReviewChange,
  onScheduleReviewContainer,
}: {
  data: DashboardData | null | undefined;
  planningLaunchRequest?: Id<"learningProfiles">;
  onPlanningLaunchHandled?: () => void;
  onPlanStatusChange?: (
    learningProfileId: Id<"learningProfiles">,
    hasAgreedPlan: boolean | undefined,
  ) => void;
  commitmentRequest?: PlanningCommitmentRequest | null;
  onCommitmentRequestHandled?: () => void;
  showScheduleReview?: boolean;
  onScheduleReviewChange?: (recommended: boolean) => void;
  onScheduleReviewContainer?: (container: HTMLDivElement | null) => void;
}) {
  const { language, learningProfileId } = useLanguage();
  const { user } = useAuth();
  const { learner } = useOnboarding();
  if (!data) return <p className="p-8 text-sm text-muted-foreground">{data === undefined ? "Loading your progress…" : "Progress is unavailable right now."}</p>;
  const { learningPlan, everydayJourney } = data;
  const learnerName = firstName(learner?.displayName) ?? firstName(user?.displayName);

  return <section className={styles.learningProgress} aria-label="Your learning progress">
    {onScheduleReviewContainer && <div ref={onScheduleReviewContainer} />}
    {showScheduleReview && (
      <ScheduleReviewSurface
        learningProfileId={learningProfileId}
        learnerName={learnerName}
        enabled={Boolean(user)}
        onRecommendationChange={onScheduleReviewChange}
      />
    )}
    {FEATURES.COORDINATED_LEARNING_PLAN_ENABLED && learningProfileId && <div className={styles.progressPlan}>
      <PlanWithL2
        key={learningProfileId}
        learningProfileId={learningProfileId}
        language={language}
        languageLabel={LANGUAGES[language].label}
        launchRequest={planningLaunchRequest}
        onLaunchHandled={onPlanningLaunchHandled}
        onPlanStatusChange={onPlanStatusChange}
        commitmentRequest={commitmentRequest}
        onCommitmentRequestHandled={onCommitmentRequestHandled}
      />
    </div>}
    <div className={styles.progressFoundations}>
      <LevelJourneySummary level={learningPlan.level} />
      {FEATURES.EVERYDAY_1000_ENABLED && learningProfileId && <EverydayJourneyCard learningProfileId={learningProfileId} journey={everydayJourney} embedded />}
    </div>
  </section>;
}
