import { CoachingWorkspace } from '@/domains/coaching/coaching-workspace';

export { CoachingError as ErrorBoundary } from '@/domains/coaching/coaching-workspace';

/** On iPhone, Chat is its own screen: a conversation, or a new one when no session is named. */
export default function ChatRoute() {
  return <CoachingWorkspace />;
}
