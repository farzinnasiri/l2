import { CoachingWorkspace } from '@/domains/coaching/coaching-workspace';

export { CoachingError as ErrorBoundary } from '@/domains/coaching/coaching-workspace';

export default function ChatRoute() {
  return <CoachingWorkspace />;
}
