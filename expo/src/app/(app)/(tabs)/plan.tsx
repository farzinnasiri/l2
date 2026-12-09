import { TabScreen } from '@/components/tab-screen';
import { LearningPlanScreen } from '@/domains/learning-plan/learning-plan-screen';

export { LearningPlanErrorBoundary as ErrorBoundary } from '@/domains/learning-plan/learning-plan-screen';

export default function PlanRoute() {
  return <TabScreen top><LearningPlanScreen /></TabScreen>;
}
