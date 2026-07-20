export type LearningTargetStrategy = "systems" | "communication";

export type LearningTarget = {
  id: string;
  categoryId: string;
  label: string;
  outcome: string;
  strategy: LearningTargetStrategy;
};
