"use client";

import { firstName, type DashboardData } from "@/domains/coaching/ui/chat-home-data";
import { LevelJourneySummary } from "@/domains/learning-plan/ui/learning-progress-details";
import { useLanguage } from "@/domains/learning-profile/ui/language-context";
import { EverydayJourneyCard } from "@/domains/vocabulary/ui/everyday-journey-card";
import { FEATURES } from "@/constants/features";
import styles from "./chat-welcome.module.css";
import { ScheduleReviewSurface } from "@/domains/coach-access/ui/schedule-review-experience";
import { useOnboarding } from "@/domains/learning-profile/ui/onboarding-provider";
import { useAuth } from "@/domains/identity/ui/auth-context";

export function ChatLearningProgress({
  data,
  showScheduleReview = true,
  onScheduleReviewChange,
  onScheduleReviewContainer,
}: {
  data: DashboardData | null | undefined;
  showScheduleReview?: boolean;
  onScheduleReviewChange?: (recommended: boolean) => void;
  onScheduleReviewContainer?: (container: HTMLDivElement | null) => void;
}) {
  const { learningProfileId } = useLanguage();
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
    <div className={styles.progressFoundations}>
      <LevelJourneySummary level={learningPlan.level} />
      {FEATURES.EVERYDAY_1000_ENABLED && learningProfileId && <EverydayJourneyCard learningProfileId={learningProfileId} journey={everydayJourney} embedded />}
    </div>
  </section>;
}
