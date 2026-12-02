import { TabScreen } from '@/components/tab-screen';
import { CoachingWorkspace } from '@/domains/coaching/coaching-workspace';

export { CoachingError as ErrorBoundary } from '@/domains/coaching/coaching-workspace';

export default function HomeTab() {
  return <TabScreen><CoachingWorkspace /></TabScreen>;
}
